import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from './supabase';
import './admin.css';

// Comprueba la sesión y la membresía real; nunca confía en un rol local.
export default function Admin() {
  const [access, setAccess] = useState<'loading' | 'guest' | 'admin' | 'denied' | 'error'>('loading');
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const requestId = useRef<string | null>(null);

  useEffect(() => {
    try {
      document.documentElement.dataset.theme = localStorage.getItem('portfolio-theme') || 'light';
    } catch { /* El tema funciona sin almacenamiento. */ }
    document.title = 'Administrar | Santi Moli';
    let active = true;
    let revision = 0;
    let checkedUser: string | null = null;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session && checkedUser === session.user.id) return;
      checkedUser = session?.user.id ?? null;
      const current = ++revision;
      setNotice('');
      setEmail(session?.user.email || '');
      if (!session) { setAccess('guest'); return; }
      setAccess('loading');
      // La consulta se ejecuta fuera del callback interno de autenticación.
      window.setTimeout(() => {
        if (!active || current !== revision) return;
        void supabase.from('portfolio_admins').select('user_id')
          .eq('user_id', session.user.id).maybeSingle().then(({ data, error }) => {
            if (!active || current !== revision) return;
            setAccess(error ? 'error' : data ? 'admin' : 'denied');
          });
      }, 0);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setNotice('');
    try {
      const credentials = {
        email: String(fields.get('email')).trim(),
        password: String(fields.get('password')),
      };
      if (register && credentials.password !== String(fields.get('confirmPassword'))) {
        setNotice('Las contraseñas no coinciden.'); return;
      }
      if (register) {
        const { data, error } = await supabase.auth.signUp({ ...credentials, options: { emailRedirectTo: window.location.origin + '/login' } });
        if (error) setNotice('No se pudo registrar. Revisá los datos o intentá más tarde.');
        else if (data.session) window.location.assign('/cuenta');
        else setNotice('Revisá tu correo para confirmar el registro. Si ya tenés cuenta, iniciá sesión.');
        return;
      }
      const { error } = await supabase.auth.signInWithPassword(credentials);
      if (error) setNotice('No se pudo iniciar sesión. Revisá el correo, la contraseña y la confirmación de la cuenta.');
      else window.location.assign('/cuenta');
    } catch { setNotice('No se pudo conectar. Intentá nuevamente.'); }
    finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true); setNotice('');
    try {
      const { error } = await supabase.auth.signOut();
      if (error) setNotice('No se pudo cerrar sesión. Intentá nuevamente.');
      else window.location.assign('/login');
    } catch { setNotice('No se pudo cerrar sesión. Revisá tu conexión.'); }
    finally { setBusy(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = (key: string) => String(fields.get(key) || '').trim();
    const technologies = [...new Set(value('technologies').split(',').map(t => t.trim()).filter(Boolean))];
    if (!technologies.length || technologies.length > 12 || technologies.some(t => t.length > 40)) {
      setNotice('Ingresá entre 1 y 12 tecnologías, de hasta 40 caracteres cada una.'); return;
    }
    if (!/^https:\/\/github[.]com\/[A-Za-z0-9_.%/-]+$/.test(value('githubUrl'))) {
      setNotice('Ingresá un enlace HTTPS a un repositorio de github.com.'); return;
    }
    if (value('demoUrl')) {
      try { const url = new URL(value('demoUrl')); if (url.protocol !== 'https:' || url.username || url.password) throw new Error(); }
      catch { setNotice('La demo debe ser un enlace HTTPS sin credenciales.'); return; }
    }
    setBusy(true); setNotice('');
    // Conserva el ID si se reintenta una solicitud cuya respuesta se perdió.
    requestId.current ??= crypto.randomUUID();
    try {
      const { error } = await supabase.rpc('add_portfolio_project_v2', {
        p_id: requestId.current, p_name: value('name'), p_category: value('category'),
        p_description: value('description'), p_learning: value('learning'),
        p_technologies: technologies, p_github_url: value('githubUrl'), p_demo_url: value('demoUrl') || null,
      });
      if (error) {
        setNotice(error.code === '42501' ? 'Tu cuenta no tiene permiso para guardar.' : 'No se pudo guardar. Revisá los datos y reintentá.');
      } else {
        form.reset(); requestId.current = null;
        setNotice('Tarjeta guardada. Ya está disponible en el portfolio público.');
      }
    } catch { setNotice('No se pudo confirmar el guardado. Reintentá sin modificar los campos.'); }
    finally { setBusy(false); }
  }

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <a className="brand" href="/">SM<span>.</span></a>
        <a href="/">Volver al portfolio</a>
      </header>
      <section className="admin-content">
        <span className="eyebrow">Administración del portfolio</span>
        <h1>{access === 'guest' ? (register ? 'Crear cuenta' : 'Iniciar sesión') : access === 'admin' ? 'Crear una tarjeta' : 'Mi cuenta'}</h1>
        {access === 'loading' && <p role="status">Comprobando tu acceso…</p>}
        {access === 'error' && <div role="alert"><p>No se pudieron comprobar tus permisos.</p><button onClick={() => window.location.reload()}>Reintentar</button></div>}
        {access === 'denied' && <p role="alert">Tu sesión está activa. Rol: usuario normal. Podés explorar los proyectos; la publicación está reservada al administrador.</p>}
        {email && <div className="admin-account"><span>{email}</span><button className="secondary" disabled={busy} onClick={logout}>Cerrar sesión</button></div>}
        {notice && <p className="admin-notice" role="status" aria-live="polite">{notice}</p>}
        {access === 'guest' && (
          <form onSubmit={login} className="admin-form">
            <label>Correo electrónico<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
            <label>Contraseña<input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 8 : undefined} required /></label>
            <>{register && <label>Repetir contraseña<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} /></label>}</>
            <button disabled={busy}>{busy ? 'Procesando…' : register ? 'Crear cuenta' : 'Iniciar sesión'}</button>
          <button type="button" className="secondary" disabled={busy} onClick={() => { setRegister(!register); setNotice(''); }}>{register ? 'Ya tengo cuenta' : 'Crear una cuenta'}</button>
          </form>
        )}
        {access === 'admin' && (
          <form onSubmit={save} className="admin-form">
            <p>Completá los datos del proyecto. Al guardar, la tarjeta se publica.</p>
            <fieldset disabled={busy}>
              <label>Título<input name="name" required minLength={2} maxLength={100} /></label>
              <label>Categoría<input name="category" required minLength={2} maxLength={60} placeholder="Por ejemplo: React Native" /></label>
              <label>Descripción<textarea name="description" required minLength={10} maxLength={1500} rows={4} /></label>
              <label>Qué aprendí<textarea name="learning" required minLength={5} maxLength={1500} rows={3} /></label>
              <label>Tecnologías, separadas por comas<input name="technologies" required maxLength={500} placeholder="React, TypeScript, Supabase" /></label>
              <label>Enlace a GitHub<input name="githubUrl" type="url" required maxLength={500} placeholder="https://github.com/usuario/repositorio" /></label>
              <label>Demo (opcional)<input name="demoUrl" type="url" maxLength={500} placeholder="https://mi-proyecto.vercel.app" /></label>
              <button type="submit">{busy ? 'Guardando…' : 'Guardar y publicar tarjeta'}</button>
            </fieldset>
          </form>
        )}
      </section>
    </main>
  );
}
