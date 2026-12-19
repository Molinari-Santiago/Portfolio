import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from './supabase';
import { editorPatch, loadPortfolio, safeContactUrl, safeDemoUrl, safeGithubUrl, sameJson } from './portfolio';
import type { Portfolio, Project } from './portfolio';
import { presentationFields } from './presentation';
import type { PresentationKey } from './presentation';
import LivePreview from './LivePreview';
import { previewContent } from './preview-model';

type Snapshot = Awaited<ReturnType<typeof loadPortfolio>>;
type Field<T> = { key: keyof T; label: string; list?: boolean };

function ListEditor<T extends { title: string }>({ title, items, fields, empty, onChange }: {
  title: string; items: T[]; fields: Field<T>[]; empty: T; onChange: (items: T[]) => void;
}) {
  return <details className="editor-section"><summary>{title} ({items.length})</summary>
    {items.map((item, index) => <div className="editor-entry" key={index}>
      {fields.map(({ key, label, list }) => <label key={String(key)}>{label}
        <textarea rows={list ? 4 : 2} required={key === 'title'} maxLength={5000}
          value={Array.isArray(item[key]) ? (item[key] as string[]).join('\n') : String(item[key])}
          onChange={(event) => onChange(items.map((entry, position) => position === index
            ? { ...entry, [key]: list ? event.target.value.split('\n') : event.target.value } : entry))} />
      </label>)}
      <div className="editor-actions">
        <button type="button" className="secondary" disabled={index === 0} onClick={() => {
          const next = [...items]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next);
        }} aria-label={`Subir ${title} ${index + 1}`}>Subir</button>
        <button type="button" className="secondary" onClick={() => onChange(items.filter((_, position) => position !== index))}
          aria-label={`Quitar ${title} ${index + 1}`}>Quitar</button>
      </div>
    </div>)}
    <button type="button" className="secondary" onClick={() => onChange([...items, structuredClone(empty)])}>Agregar a {title.toLowerCase()}</button>
  </details>;
}

function newProject(): Project {
  return { id: crypto.randomUUID(), name: '', category: '', description: '', learning: '', technologies: [], githubUrl: '', demoUrl: null };
}

function failureMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  if (code === '40001') return 'Otra edición cambió el portfolio. Tus cambios siguen en el formulario; revisalos antes de recargar los datos.';
  if (code === '42501' || code === 'PGRST301') return 'La sesión no tiene permisos para guardar. Volvé a iniciar sesión con la cuenta administradora.';
  if (code === '22023' && error && typeof error === 'object' && 'message' in error) return String(error.message);
  return error instanceof Error ? error.message : 'No se pudo confirmar el guardado. Revisá tu conexión y volvé a cargar los datos antes de reintentar.';
}

export default function Editor({ initial, onSaved }: { initial: Snapshot; onSaved: (snapshot: Snapshot) => void }) {
  const [content, setContent] = useState<Portfolio>(initial.content);
  const [version, setVersion] = useState(initial.updated_at);
  const [dirty, setDirty] = useState(false);
  const [projectDirty, setProjectDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [selection, setSelection] = useState('');
  const [project, setProject] = useState(newProject);
  const [tags, setTags] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty || projectDirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty, projectDirty]);

  function change<K extends keyof Portfolio>(key: K, value: Portfolio[K]) {
    setContent((current) => ({ ...current, [key]: value }));
    setDirty(true);
    setNotice('');
  }

  async function readSaved() {
    return loadPortfolio(AbortSignal.timeout(15000));
  }

  async function reload() {
    if (inFlight.current) return;
    if ((dirty || projectDirty) && !window.confirm('¿Descartar los cambios sin guardar y cargar la versión de Supabase?')) return;
    inFlight.current = true; setBusy(true); setNotice('');
    try {
      const saved = await readSaved();
      setContent(saved.content); setVersion(saved.updated_at); setDirty(false);
      setProject(newProject()); setSelection(''); setTags(''); setProjectDirty(false);
      onSaved(saved);
      setNotice('Datos actualizados desde Supabase.');
    } catch (error) { setNotice(failureMessage(error)); }
    finally { inFlight.current = false; setBusy(false); }
  }

  async function saveContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    if (content.presentation.contactUrl && !safeContactUrl(content.presentation.contactUrl)) {
      setNotice('Ingresá una dirección HTTPS o mailto válida para el contacto.'); return;
    }
    inFlight.current = true; setBusy(true); setNotice('');
    let accepted = false;
    try {
      const patch = editorPatch({
        ...content, name: content.name.trim(), role: content.role.trim(),
        skills: content.skills.map((group) => ({ ...group, items: group.items.map((item) => item.trim()).filter(Boolean) })),
      });
      const { data, error } = await supabase.rpc('save_portfolio_editor_v3', {
        p_patch: patch, p_expected_updated_at: version,
      });
      if (error) throw error;
      if (typeof data !== 'string') throw new Error('Supabase no confirmó la versión guardada.');
      accepted = true;
      setVersion(data);
      const saved = await readSaved();
      if (!sameJson(editorPatch(saved.content), patch)) {
        throw new Error('El contenido leído no coincide con lo guardado. Puede haber otra edición; recargá para revisar la versión actual.');
      }
      setContent(saved.content); setVersion(saved.updated_at); setDirty(false);
      onSaved(saved);
      setNotice('Contenido guardado y leído nuevamente desde Supabase. La vista pública se actualiza al volver a su pestaña.');
    } catch (error) { setNotice(accepted ? `Supabase aceptó el guardado, pero no se pudo confirmar la lectura. ${failureMessage(error)}` : failureMessage(error)); }
    finally { inFlight.current = false; setBusy(false); }
  }

  function chooseProject(id: string) {
    if (projectDirty && !window.confirm('¿Descartar los cambios sin guardar de esta tarjeta?')) return;
    const next = content.projects.find((item) => item.id === id) ?? newProject();
    setSelection(id); setProject(structuredClone(next)); setTags(next.technologies.join(', ')); setProjectDirty(false); setNotice('');
  }

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    if (dirty) { setNotice('Guardá primero los cambios de contenido o recargá los datos antes de guardar una tarjeta.'); return; }
    const technologies = tags.split(',').map((tag) => tag.trim()).filter(Boolean);
    const draft = {
      ...project, name: project.name.trim(), category: project.category.trim(), description: project.description.trim(),
      learning: project.learning.trim(), technologies, githubUrl: project.githubUrl.trim(), demoUrl: project.demoUrl?.trim() || null,
    };
    const github = safeGithubUrl(draft.githubUrl);
    if (!github || !/^https:\/\/github[.]com\/[A-Za-z0-9_.%-]+\/[A-Za-z0-9_.%-]+(\/[A-Za-z0-9_.%/-]+)?$/.test(draft.githubUrl)) {
      setNotice('Ingresá un enlace HTTPS a un repositorio de GitHub, sin parámetros ni credenciales.'); return;
    }
    if (draft.demoUrl && !safeDemoUrl(draft.demoUrl)) { setNotice('Ingresá una dirección HTTPS válida para la demo.'); return; }
    if (technologies.length < 1 || technologies.length > 12 || technologies.some((tag) => tag.length > 40)) {
      setNotice('Ingresá entre 1 y 12 tecnologías, de hasta 40 caracteres cada una.'); return;
    }
    inFlight.current = true; setBusy(true); setNotice('');
    let accepted = false;
    try {
      const { data, error } = await supabase.rpc('save_portfolio_project_v3', {
        p_project: draft, p_create: !selection, p_expected_updated_at: version,
      });
      if (error) throw error;
      if (typeof data !== 'string') throw new Error('Supabase no confirmó la versión guardada.');
      accepted = true;
      setVersion(data);
      const saved = await readSaved();
      const persisted = saved.content.projects.find((item) => item.id === draft.id);
      const fields = ['id', 'name', 'category', 'description', 'learning', 'technologies', 'githubUrl', 'demoUrl'] as const;
      if (!persisted || fields.some((field) => !sameJson(persisted[field] ?? null, draft[field] ?? null))) {
        throw new Error('No se pudo confirmar la tarjeta guardada. Recargá los datos para revisar el resultado.');
      }
      setContent(saved.content); setVersion(saved.updated_at); setSelection(draft.id);
      setProject(persisted); setTags(persisted.technologies.join(', ')); setProjectDirty(false);
      onSaved(saved);
      setNotice('Tarjeta guardada y comprobada en Supabase.');
    } catch (error) { setNotice(accepted ? `Supabase aceptó la tarjeta, pero no se pudo confirmar la lectura. ${failureMessage(error)}` : failureMessage(error)); }
    finally { inFlight.current = false; setBusy(false); }
  }

  function updateProject<K extends keyof Project>(key: K, value: Project[K]) {
    setProject((current) => ({ ...current, [key]: value })); setProjectDirty(true); setNotice('');
  }

  return <div className="portfolio-editor">
    <div className="editor-status">
      <p>{content.projects.length} proyectos · {dirty || projectDirty ? 'Cambios sin guardar' : 'Datos cargados'}</p>
      <button type="button" className="secondary" disabled={busy} onClick={reload}>Recargar datos</button>
    </div>
    {notice && <p className="admin-notice" role="status">{notice}</p>}
    <details className="draft-preview" onToggle={(event) => setPreviewOpen(event.currentTarget.open)}>
      <summary>Vista previa sin guardar</summary>
      {previewOpen && <LivePreview content={previewContent(content, project, tags, selection, projectDirty)} />}
    </details>
    <form className="admin-form" onSubmit={saveContent}>
      <fieldset disabled={busy}>
        <h2>Contenido del portfolio</h2>
        <details className="editor-section" open><summary>Perfil y título principal</summary>
          {([['name', 'Nombre'], ['role', 'Rol'], ['location', 'Ubicación'], ['about', 'Presentación']] as const).map(([key, label]) =>
            <label key={key}>{label}<textarea rows={key === 'about' ? 5 : 2} value={content[key]} required={key === 'name' || key === 'role'}
              onChange={(event) => change(key, event.target.value)} /></label>)}
          <label>{presentationFields.headline[0]}<input value={content.presentation.headline} maxLength={500}
            onChange={(event) => change('presentation', { ...content.presentation, headline: event.target.value })} /></label>
        </details>
        <details className="editor-section"><summary>Navegación, títulos, botones y contacto</summary>
          {(Object.entries(presentationFields) as [PresentationKey, readonly [string, string]][])
            .filter(([key]) => key !== 'headline').map(([key, [label]]) => <label key={key}>{label}
              <textarea rows={2} maxLength={3000} value={content.presentation[key]}
                onChange={(event) => change('presentation', { ...content.presentation, [key]: event.target.value })} />
            </label>)}
        </details>
        <ListEditor title="Habilidades" items={content.skills} fields={[{ key: 'title', label: 'Grupo' }, { key: 'items', label: 'Una habilidad por línea', list: true }]}
          empty={{ title: '', items: [] }} onChange={(items) => change('skills', items)} />
        <ListEditor title="Recorrido" items={content.experience}
          fields={[{ key: 'title', label: 'Título' }, { key: 'subtitle', label: 'Subtítulo' }, { key: 'description', label: 'Descripción' }]}
          empty={{ title: '', subtitle: '', description: '' }} onChange={(items) => change('experience', items)} />
        <ListEditor title="Logros" items={content.achievements}
          fields={[{ key: 'title', label: 'Título' }, { key: 'description', label: 'Descripción' }]}
          empty={{ title: '', description: '' }} onChange={(items) => change('achievements', items)} />
        <details className="editor-section"><summary>Colores y modo día/noche</summary>
          <label>Modo inicial<select value={content.theme.defaultMode} onChange={(event) => change('theme', {
            ...content.theme, defaultMode: event.target.value as Portfolio['theme']['defaultMode'],
          })}><option value="system">Preferencia del dispositivo</option><option value="light">Día</option><option value="dark">Noche</option></select></label>
          <label className="checkbox-label"><input type="checkbox" checked={content.theme.allowToggle}
            onChange={(event) => change('theme', { ...content.theme, allowToggle: event.target.checked })} />Permitir cambiar entre día y noche</label>
          {(['light', 'dark'] as const).map((palette) => <div className="editor-palette" key={palette}><h3>{palette === 'light' ? 'Modo día' : 'Modo noche'}</h3>
            {([['accent', 'Acento'], ['text', 'Texto'], ['background', 'Fondo'], ['surface', 'Tarjetas']] as const).map(([key, label]) =>
              <label key={key}>{label}<input type="color" value={content.theme[palette][key]} onChange={(event) => change('theme', {
                ...content.theme, [palette]: { ...content.theme[palette], [key]: event.target.value },
              })} /></label>)}
          </div>)}
        </details>
        <button type="submit" disabled={!dirty}>{busy ? 'Guardando…' : 'Guardar contenido y colores'}</button>
      </fieldset>
    </form>
    <section className="admin-section">
      <h2>Tarjetas de proyectos</h2>
      <form className="admin-form" onSubmit={saveProject}><fieldset disabled={busy}>
        <label>Proyecto a editar<select value={selection} onChange={(event) => chooseProject(event.target.value)}>
          <option value="">Crear un proyecto nuevo</option>
          {content.projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        {([['name', 'Título', 2, 100], ['category', 'Categoría', 2, 60], ['description', 'Descripción', 10, 1500],
          ['learning', 'Qué aprendí (opcional)', 0, 1500], ['githubUrl', 'Enlace a GitHub', 1, 500], ['demoUrl', 'Demo opcional', 0, 500]] as const)
          .map(([key, label, min, max]) => <label key={key}>{label}
            <textarea rows={key === 'description' || key === 'learning' ? 4 : 2} required={min > 0}
              minLength={min} maxLength={max} value={project[key] ?? ''}
              onChange={(event) => updateProject(key, event.target.value)} />
          </label>)}
        <label>Tecnologías (separadas por comas)<input required value={tags} onChange={(event) => {
          setTags(event.target.value); setProjectDirty(true);
        }} /></label>
        <button type="submit" disabled={!projectDirty}>{selection ? 'Guardar tarjeta' : 'Crear tarjeta'}</button>
      </fieldset></form>
    </section>
  </div>;
}

