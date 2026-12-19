import { useEffect, useMemo, useState } from 'react';
import { loadPortfolio, safeGithubUrl, safeDemoUrl, safeContactUrl, defaultTheme } from './portfolio';
import { defaultPresentation } from './presentation';
import type { Presentation } from './presentation';
import { applyTheme, configuredMode, initialMode, rememberMode } from './theme';
import type { Portfolio, Project } from './portfolio';

// Normaliza el texto para buscar sin distinguir mayúsculas ni tildes.
function normalize(value: string) {
  return value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// Cada tarjeta utiliza los datos reales de Supabase.
function ProjectCard({ project, labels }: { project: Project; labels: Presentation }) {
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

      <ul className="tags" aria-label={labels.technologies}>
        {project.technologies.map((technology) => (
          <li key={technology}>{technology}</li>
        ))}
      </ul>

      {project.learning && <details>
        <summary>{labels.learning}</summary>
        <p>{project.learning}</p>
      </details>}

      {demo && <a href={demo} target="_blank" rel="noopener noreferrer">{labels.demoButton} ↗</a>}
      {link ? (
        <a className="project-link" href={link}
          target="_blank" rel="noopener noreferrer"
          aria-label={`${labels.githubButton}: ${project.name}`}>
          {labels.githubButton} <span aria-hidden="true">↗</span>
        </a>
      ) : (
        <span className="project-link muted">{labels.unavailableLink}</span>
      )}
    </article>
  );
}

// Filtra los proyectos y permite mostrar más sin saturar la página.
function Projects({ projects, labels }: { projects: Project[]; labels: Presentation }) {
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
          <span className="eyebrow">{labels.projectsEyebrow}</span>
          <h2 id="projects-title">{labels.projectsTitle}<span>.</span></h2>
        </div>
        <span className="counter">{projects.length} {labels.projectsUnit}</span>
      </div>

      <div className="filters">
        <label>
          {labels.searchLabel}
          <input type="search" value={query}
            placeholder={labels.searchPlaceholder}
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(9);
            }} />
        </label>
        <label>
          {labels.categoryLabel}
          <select value={category} onChange={(event) => {
            setCategory(event.target.value);
            setLimit(9);
          }}>
            <option value="">{labels.allCategories}</option>
            {categories.map((item) =>
              <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <button className="secondary" onClick={clearFilters}>
          {labels.clearFilters}
        </button>
      </div>

      <p className="result-count" role="status">
        {labels.resultsTemplate.replaceAll('{shown}', String(Math.min(limit, filtered.length))).replaceAll('{total}', String(filtered.length))}
      </p>

      {filtered.length ? (
        <div className="project-grid">
          {filtered.slice(0, limit).map((project) =>
            <ProjectCard key={project.id} project={project} labels={labels} />)}
        </div>
      ) : (
        <div className="empty">
          <h3>{labels.emptyTitle}</h3>
          <p>{labels.emptyText}</p>
          <button onClick={clearFilters}>{labels.showAll}</button>
        </div>
      )}

      {limit < filtered.length && (
        <div className="load-more">
          <button onClick={() => setLimit((current) => current + 9)}>
            {labels.showMore}
          </button>
        </div>
      )}
    </section>
  );
}

export default function App() {
  const [theme, setTheme] = useState(initialMode);
  const [content, setContent] = useState<Portfolio | null>(null);
  const [updatedAt, setUpdatedAt] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const labels = content?.presentation ?? defaultPresentation;

  useEffect(() => {
    applyTheme(content?.theme ?? defaultTheme, theme);
  }, [theme, content?.theme]);

  // Relee al volver desde el panel y mientras la pestaña pública está visible.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setAttempt((value) => value + 1);
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(interval);
    };
  }, []);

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
        setError('');
        setTheme(configuredMode(result.content.theme));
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
      <a className="skip-link" href="#contenido">{labels.skip}</a>

      <header className="header">
        <a className="brand" href="#inicio" aria-label="Ir al inicio">
          {labels.brand}
        </a>
        <nav aria-label="Navegación principal">
          <a href="#proyectos">{labels.navProjects}</a>
          <a href="#habilidades">{labels.navSkills}</a>
          <a href="#recorrido">{labels.navExperience}</a>
          <a href="#contacto">{labels.navContact}</a>
        </nav>
        <a className="account-link" href="/cuenta">{labels.account} ↗</a>
        {(content?.theme.allowToggle ?? true) && <button className="theme-button"
          aria-label={theme === 'dark' ? labels.lightMode : labels.darkMode}
          onClick={() => {
            const next = theme === 'dark' ? 'light' : 'dark';
            rememberMode(next);
            setTheme(next);
          }}>
          {theme === 'dark' ? labels.lightMode : labels.darkMode}
        </button>}
      </header>

      <main id="contenido">
        {content && error && <p className="refresh-error" role="status">{error} <button onClick={retry}>{labels.retry}</button></p>}
        {!content ? (
          <section className="loading" aria-live="polite">
            <h1>{error ? labels.loadError : labels.loading}</h1>
            {error && (
              <>
                <p role="alert">{error}</p>
                <button onClick={retry}>{labels.retry}</button>
              </>
            )}
          </section>
        ) : (
          <>
            <section className="hero" id="inicio">
              <div>
                <span className="eyebrow">{content.location}</span>
                <h1>{content.name}<span>.</span>{labels.headline && <><br />{labels.headline}</>}</h1>
                <p className="role">{content.role}</p>
                <p className="intro">{content.about}</p>
                <div className="actions">
                  <a className="button" href="#proyectos">{labels.primaryButton} ↗</a>
                  <a className="button secondary" href="#recorrido">{labels.secondaryButton}</a>
                </div>
              </div>
              <aside className="hero-panel" aria-label="Resumen del portfolio">
                <span className="eyebrow">{labels.summaryTitle}</span>
                <span className="hero-number">{content.projects.length}</span>
                <p>{labels.summaryText}</p>
                <div className="hero-panel-bottom">
                  {labels.summaryTags.split(',').map((tag, index) => <span key={index}>{tag.trim()}</span>)}
                </div>
              </aside>
            </section>

            <Projects projects={content.projects} labels={labels} />

            <section id="habilidades">
              <span className="eyebrow">{labels.skillsEyebrow}</span>
              <h2>{labels.skillsTitle}<span>.</span></h2>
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
              <span className="eyebrow">{labels.experienceEyebrow}</span>
              <h2>{labels.experienceTitle}<span>.</span></h2>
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
              <span className="eyebrow">{labels.achievementsEyebrow}</span>
              <h2>{labels.achievementsTitle}<span>.</span></h2>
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
              <span className="eyebrow">{labels.contactEyebrow}</span>
              <h2>{labels.contactTitle}<span>.</span></h2>
              <p>{labels.contactText}</p>
              <a className="button"
                href={safeContactUrl(labels.contactUrl) ?? undefined}
                target="_blank" rel="noopener noreferrer">
                {labels.contactButton} ↗
              </a>
            </section>
          </>
        )}
      </main>

      <footer>
        <span>© {new Date().getFullYear()} {content?.name ?? 'Santi Moli'}</span>
        {updatedAt && (
          <span>{labels.updated}: {new Date(updatedAt).toLocaleDateString('es-AR', {
            day: '2-digit', month: '2-digit', year: 'numeric',
          })}</span>
        )}
        <a href="/cuenta">{labels.account}</a>
        <a href="#inicio">{labels.backToTop} ↑</a>
      </footer>
    </>
  );
}
