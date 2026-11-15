import { useEffect, useMemo, useState } from 'react';
import { loadPortfolio, safeGithubUrl, safeDemoUrl } from './portfolio';
import type { Portfolio, Project } from './portfolio';

// Normaliza el texto para buscar sin distinguir mayúsculas ni tildes.
function normalize(value: string) {
  return value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// Recupera el tema elegido o utiliza la preferencia del dispositivo.
function initialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('portfolio-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // El sitio funciona aunque el almacenamiento esté bloqueado.
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark' : 'light';
}

// Cada tarjeta utiliza los datos reales de Supabase.
function ProjectCard({ project }: { project: Project }) {
  const link = safeGithubUrl(project.githubUrl);
  const demo = safeDemoUrl(project.demoUrl || "");

  return (
    <article className="project-card">
      <div className="card-top">
        <span className="eyebrow">{project.category}</span>
        <span className="code-mark" aria-hidden="true">{'</>'}</span>
      </div>
      <h3>{project.name}</h3>
      <p>{project.description}</p>

      <ul className="tags" aria-label="Tecnologías">
        {project.technologies.map((technology) => (
          <li key={technology}>{technology}</li>
        ))}
      </ul>

      {project.learning && <details>
        <summary>Qué aprendí</summary>
        <p>{project.learning}</p>
      </details>}

      {demo && <a href={demo} target="_blank" rel="noopener noreferrer">Ver demo ↗</a>}
      {link ? (
        <a className="project-link" href={link}
          target="_blank" rel="noopener noreferrer"
          aria-label={`Ver ${project.name} en GitHub, abre otra pestaña`}>
          Ver código en GitHub <span aria-hidden="true">↗</span>
        </a>
      ) : (
        <span className="project-link muted">Enlace no disponible</span>
      )}
    </article>
  );
}

// Filtra los proyectos y permite mostrar más sin saturar la página.
function Projects({ projects }: { projects: Project[] }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState(9);

  const categories = useMemo(
    () => [...new Set(projects.map((project) => project.category))]
      .sort((a, b) => a.localeCompare(b, 'es')),
    [projects],
  );

  const filtered = useMemo(() => projects.filter((project) => {
    const text = [
      project.name, project.description, project.category,
      ...project.technologies,
    ].join(' ');

    return (!category || project.category === category) &&
      normalize(text).includes(normalize(query.trim()));
  }), [projects, query, category]);

  function clearFilters() {
    setQuery('');
    setCategory('');
    setLimit(9);
  }

  return (
    <section id="proyectos" aria-labelledby="projects-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Del aprendizaje a la práctica</span>
          <h2 id="projects-title">Mis proyectos<span>.</span></h2>
        </div>
        <span className="counter">{projects.length} proyectos</span>
      </div>

      <div className="filters">
        <label>
          Buscar proyecto
          <input type="search" value={query}
            placeholder="Nombre, tecnología o tema..."
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(9);
            }} />
        </label>
        <label>
          Categoría
          <select value={category} onChange={(event) => {
            setCategory(event.target.value);
            setLimit(9);
          }}>
            <option value="">Todas las categorías</option>
            {categories.map((item) =>
              <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <button className="secondary" onClick={clearFilters}>
          Limpiar
        </button>
      </div>

      <p className="result-count" role="status">
        Mostrando {Math.min(limit, filtered.length)} de {filtered.length}
        {' '}resultados
      </p>

      {filtered.length ? (
        <div className="project-grid">
          {filtered.slice(0, limit).map((project) =>
            <ProjectCard key={project.id} project={project} />)}
        </div>
      ) : (
        <div className="empty">
          <h3>No encontré coincidencias</h3>
          <p>Probá otra búsqueda o elegí otra categoría.</p>
          <button onClick={clearFilters}>Mostrar todos</button>
        </div>
      )}

      {limit < filtered.length && (
        <div className="load-more">
          <button onClick={() => setLimit((current) => current + 9)}>
            Mostrar más proyectos
          </button>
        </div>
      )}
    </section>
  );
}

export default function App() {
  const [theme, setTheme] = useState(initialTheme);
  const [content, setContent] = useState<Portfolio | null>(null);
  const [updatedAt, setUpdatedAt] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  // Aplica el tema y recuerda la elección del visitante.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('portfolio-theme', theme);
    } catch {
      // No es necesario guardar el tema para poder utilizarlo.
    }
  }, [theme]);

  // Cancela la solicitud al desmontar el componente.
  useEffect(() => {
    const controller = new AbortController();
    let timedOut = false;

    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15000);

    loadPortfolio(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setContent(result.content);
        setUpdatedAt(result.updated_at);
        document.title = `${result.content.name} | Portfolio`;
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted && !timedOut) return;
        setError(timedOut
          ? 'La conexión tardó demasiado. Podés volver a intentar.'
          : failure instanceof Error
            ? failure.message : 'No se pudo cargar el portfolio.');
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  function retry() {
    setError('');
    setAttempt((current) => current + 1);
  }

  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>

      <header className="header">
        <a className="brand" href="#inicio" aria-label="Ir al inicio">
          SM<span>.</span>
        </a>
        <nav aria-label="Navegación principal">
          <a href="#proyectos">Proyectos</a>
          <a href="#habilidades">Habilidades</a>
          <a href="#recorrido">Recorrido</a>
          <a href="#contacto">Contacto</a>
        </nav>
        <a className="account-link" href="/cuenta">Mi cuenta ↗</a>
        <button className="theme-button"
          aria-label={`Activar modo ${theme === 'dark' ? 'día' : 'noche'}`}
          onClick={() => setTheme((current) =>
            current === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? 'Modo día' : 'Modo noche'}
        </button>
      </header>

      <main id="contenido">
        {!content ? (
          <section className="loading" aria-live="polite">
            <h1>{error ? 'No pudimos cargar el contenido' : 'Cargando portfolio…'}</h1>
            {error && (
              <>
                <p role="alert">{error}</p>
                <button onClick={retry}>Reintentar</button>
              </>
            )}
          </section>
        ) : (
          <>
            <section className="hero" id="inicio">
              <div>
                <span className="eyebrow">{content.location}</span>
                <h1>{content.name}<span>.</span><br />Código en práctica.</h1>
                <p className="role">{content.role}</p>
                <p className="intro">{content.about}</p>
                <div className="actions">
                  <a className="button" href="#proyectos">Explorar proyectos ↗</a>
                  <a className="button secondary" href="#recorrido">Mi recorrido</a>
                </div>
              </div>
              <aside className="hero-panel" aria-label="Resumen del portfolio">
                <span className="eyebrow">Archivo de proyectos / PDeISC</span>
                <span className="hero-number">{content.projects.length}</span>
                <p>proyectos para mostrar lo que voy aprendiendo.</p>
                <div className="hero-panel-bottom">
                  <span>Interfaces</span><span>Lógica</span><span>Datos</span>
                </div>
              </aside>
            </section>

            <Projects projects={content.projects} />

            <section id="habilidades">
              <span className="eyebrow">Mi caja de herramientas</span>
              <h2>Habilidades<span>.</span></h2>
              <div className="info-grid">
                {content.skills.map((group) => (
                  <article className="info-card" key={group.title}>
                    <h3>{group.title}</h3>
                    <ul className="tags">
                      {group.items.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </article>
                ))}
              </div>
            </section>



            <section id="recorrido">
              <span className="eyebrow">Experiencia y formación</span>
              <h2>Mi recorrido<span>.</span></h2>
              <div className="timeline">
                {content.experience.map((item) => (
                  <article key={item.title}>
                    <span className="eyebrow">{item.subtitle}</span>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </article>
                ))}
              </div>
            </section>

            <section id="logros">
              <span className="eyebrow">Lo que me llevo de cada desafío</span>
              <h2>Logros y aprendizajes<span>.</span></h2>
              <div className="info-grid">
                {content.achievements.map((item, index) => (
                  <article className="info-card" key={item.title}>
                    <span className="achievement-number">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </article>
                ))}
              </div>
            </section>

            <section className="contact" id="contacto">
              <span className="eyebrow">Sigamos conectados</span>
              <h2>Siempre hay algo<br />nuevo por construir<span>.</span></h2>
              <p>Podés encontrar mi código y seguir mis proyectos en GitHub.</p>
              <a className="button"
                href="https://github.com/Molinari-Santiago"
                target="_blank" rel="noopener noreferrer">
                Visitar mi perfil de GitHub ↗
              </a>
            </section>
          </>
        )}
      </main>

      <footer>
        <span>© {new Date().getFullYear()} {content?.name ?? 'Santi Moli'}</span>
        {updatedAt && (
          <span>Actualizado: {new Date(updatedAt).toLocaleDateString('es-AR', {
            day: '2-digit', month: '2-digit', year: 'numeric',
          })}</span>
        )}
        <a href="/cuenta">Mi cuenta</a>
        <a href="#inicio">Volver arriba ↑</a>
      </footer>
    </>
  );
}
