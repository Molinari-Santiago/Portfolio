import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from './supabase';
import type { Portfolio } from './portfolio';
import './admin.css';

type Access = 'loading' | 'guest' | 'admin' | 'denied' | 'error';

type CopyFields = Pick<
  Portfolio,
  'name' | 'role' | 'location' | 'about'
>;

type ThemeFields = {
  accent: string;
  text: string;
  background: string;
};

const defaultCopy: CopyFields = {
  name: '',
  role: '',
  location: '',
  about: '',
};

const defaultTheme: ThemeFields = {
  accent: '#B8F23D',
  text: '#F5F7F2',
  background: '#0D1511',
};

export default function Admin() {
  const [access, setAccess] = useState<Access>('loading');
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [copy, setCopy] = useState(defaultCopy);
  const [theme, setTheme] = useState(defaultTheme);
  const [darkMode, setDarkMode] = useState(true);

  const requestId = useRef<string | null>(null);

  useEffect(() => {
    const savedTheme =
      localStorage.getItem('portfolio-theme') ?? 'dark';

    document.documentElement.dataset.theme = savedTheme;
    setDarkMode(savedTheme === 'dark');
    document.title = 'Administrar | Santi Moli';

    let active = true;
    let checkedUser: string | null = null;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session && checkedUser === session.user.id) return;

      checkedUser = session?.user.id ?? null;
      setEmail(session?.user.email ?? '');
      setNotice('');

      if (!session) {
        setAccess('guest');
        return;
      }

      setAccess('loading');

      window.setTimeout(() => {
        if (!active) return;

        void supabase
          .from('portfolio_admins')
          .select('user_id')
          .eq('user_id', session.user.id)
          .maybeSingle()
          .then(({ data, error }) => {
            if (!active) return;

            if (error) setAccess('error');
            else if (data) setAccess('admin');
            else setAccess('denied');
          });
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (access !== 'admin') return;

    void supabase
      .from('portfolio')
      .select('content')
      .eq('id', 'main')
      .single()
      .then(({ data, error }) => {
        if (error || !data) {
          setNotice('No se pudieron cargar los datos del portfolio.');
          return;
        }

        const content = data.content as Partial<
          Portfolio & { theme: Partial<ThemeFields> }
        >;

        setCopy({
          name: content.name ?? '',
          role: content.role ?? '',
          location: content.location ?? '',
          about: content.about ?? '',
        });

        setTheme({
          accent: content.theme?.accent ?? defaultTheme.accent,
          text: content.theme?.text ?? defaultTheme.text,
          background:
            content.theme?.background ?? defaultTheme.background,
        });
      });
  }, [access]);

  function toggleTheme() {
    const nextTheme = darkMode ? 'light' : 'dark';

    document.documentElement.dataset.theme = nextTheme;
    localStorage.setItem('portfolio-theme', nextTheme);
    setDarkMode(nextTheme === 'dark');
  }

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const fields = new FormData(event.currentTarget);

    const credentials = {
      email: String(fields.get('email') ?? '').trim(),
      password: String(fields.get('password') ?? ''),
    };

    setBusy(true);
    setNotice('');

    try {
      if (
        register &&
        credentials.password !==
          String(fields.get('confirmPassword') ?? '')
      ) {
        setNotice('Las contraseñas no coinciden.');
        return;
      }

      if (register) {
        const { data, error } = await supabase.auth.signUp({
          ...credentials,
          options: {
            emailRedirectTo: `${window.location.origin}/login`,
          },
        });

        if (error) {
          setNotice('No se pudo crear la cuenta.');
        } else if (data.session) {
          window.location.assign('/cuenta');
        } else {
          setNotice('Revisá tu correo para confirmar la cuenta.');
        }

        return;
      }

      const { error } =
        await supabase.auth.signInWithPassword(credentials);

      if (error) {
        setNotice('Correo o contraseña incorrectos.');
      } else {
        window.location.assign('/cuenta');
      }
    } catch {
      setNotice('No se pudo conectar con Supabase.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);

    try {
      await supabase.auth.signOut();
      window.location.assign('/login');
    } finally {
      setBusy(false);
    }
  }

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = (key: string) =>
      String(fields.get(key) ?? '').trim();

    const technologies = value('technologies')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    if (!technologies.length) {
      setNotice('Ingresá al menos una tecnología.');
      return;
    }

    if (
      !/^https:\/\/github\.com\/[A-Za-z0-9_.%/-]+$/.test(
        value('githubUrl'),
      )
    ) {
      setNotice('Ingresá un enlace válido de GitHub.');
      return;
    }

    setBusy(true);
    setNotice('');
    requestId.current ??= crypto.randomUUID();

    try {
      const { error } = await supabase.rpc(
        'add_portfolio_project_v2',
        {
          p_id: requestId.current,
          p_name: value('name'),
          p_category: value('category'),
          p_description: value('description'),
          p_learning: value('learning'),
          p_technologies: technologies,
          p_github_url: value('githubUrl'),
          p_demo_url: value('demoUrl') || null,
        },
      );

      if (error) {
        setNotice('No se pudo guardar el proyecto.');
      } else {
        form.reset();
        requestId.current = null;
        setNotice('Tarjeta guardada correctamente.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveCopy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setNotice('');

    try {
      const { error } = await supabase.rpc(
        'update_portfolio_copy',
        {
          p_name: copy.name.trim(),
          p_role: copy.role.trim(),
          p_location: copy.location.trim(),
          p_about: copy.about.trim(),
        },
      );

      setNotice(
        error
          ? 'No se pudieron actualizar los textos.'
          : 'Textos actualizados correctamente.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveTheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setNotice('');

    try {
      const { error } = await supabase.rpc(
        'update_portfolio_theme',
        {
          p_accent: theme.accent,
          p_text: theme.text,
          p_background: theme.background,
        },
      );

      setNotice(
        error
          ? 'No se pudieron actualizar los colores.'
          : 'Colores actualizados correctamente.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <a className="brand" href="/">
          SM<span>.</span>
        </a>

        <div className="admin-header-actions">
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
          >
            {darkMode ? '☀️ Modo día' : '🌙 Modo noche'}
          </button>

          <a href="/">Volver al portfolio</a>
        </div>
      </header>

      <section className="admin-content">
        <span className="eyebrow">
          Administración del portfolio
        </span>

        <h1>
          {access === 'guest'
            ? register
              ? 'Crear cuenta'
              : 'Iniciar sesión'
            : access === 'admin'
              ? 'Panel de administración'
              : 'Mi cuenta'}
        </h1>

        {access === 'loading' && (
          <p role="status">Comprobando acceso…</p>
        )}

        {access === 'denied' && (
          <p role="alert">
            Tu cuenta es de usuario normal.
          </p>
        )}

        {email && (
          <div className="admin-account">
            <span>{email}</span>

            <button
              className="secondary"
              disabled={busy}
              onClick={logout}
            >
              Cerrar sesión
            </button>
          </div>
        )}

        {notice && (
          <p className="admin-notice" role="status">
            {notice}
          </p>
        )}

        {access === 'guest' && (
          <form onSubmit={login} className="admin-form">
            <label>
              Correo electrónico
              <input name="email" type="email" required />
            </label>

            <label>
              Contraseña
              <input name="password" type="password" required />
            </label>

            {register && (
              <label>
                Repetir contraseña
                <input
                  name="confirmPassword"
                  type="password"
                  required
                />
              </label>
            )}

            <button disabled={busy}>
              {register ? 'Crear cuenta' : 'Iniciar sesión'}
            </button>

            <button
              type="button"
              className="secondary"
              onClick={() => setRegister(!register)}
            >
              {register
                ? 'Ya tengo cuenta'
                : 'Crear una cuenta'}
            </button>
          </form>
        )}

        {access === 'admin' && (
          <>
            <form
              onSubmit={saveProject}
              className="admin-form"
            >
              <p>Crear una nueva tarjeta de proyecto.</p>

              <fieldset disabled={busy}>
                <label>
                  Título
                  <input name="name" required />
                </label>

                <label>
                  Categoría
                  <input name="category" required />
                </label>

                <label>
                  Descripción
                  <textarea name="description" rows={4} required />
                </label>

                <label>
                  Qué aprendí
                  <textarea name="learning" rows={3} required />
                </label>

                <label>
                  Tecnologías
                  <input
                    name="technologies"
                    placeholder="React, TypeScript, Supabase"
                    required
                  />
                </label>

                <label>
                  Enlace a GitHub
                  <input name="githubUrl" type="url" required />
                </label>

                <label>
                  Demo opcional
                  <input name="demoUrl" type="url" />
                </label>

                <button type="submit">
                  Guardar y publicar tarjeta
                </button>
              </fieldset>
            </form>

            <section className="admin-section">
              <span className="eyebrow">Contenido visible</span>
              <h2>Editar textos del portfolio</h2>

              <form onSubmit={saveCopy} className="admin-form">
                <fieldset disabled={busy}>
                  {(
                    [
                      ['name', 'Nombre'],
                      ['role', 'Rol'],
                      ['location', 'Ubicación'],
                    ] as const
                  ).map(([field, label]) => (
                    <label key={field}>
                      {label}
                      <input
                        value={copy[field]}
                        onChange={(event) =>
                          setCopy({
                            ...copy,
                            [field]: event.target.value,
                          })
                        }
                        required
                      />
                    </label>
                  ))}

                  <label>
                    Presentación
                    <textarea
                      value={copy.about}
                      onChange={(event) =>
                        setCopy({
                          ...copy,
                          about: event.target.value,
                        })
                      }
                      rows={5}
                      required
                    />
                  </label>

                  <button type="submit">
                    Guardar textos
                  </button>
                </fieldset>
              </form>
            </section>

            <section className="admin-section">
              <span className="eyebrow">Identidad visual</span>
              <h2>Editar colores</h2>

              <form onSubmit={saveTheme} className="admin-form">
                <fieldset disabled={busy}>
                  <label>
                    Color de acento
                    <input
                      type="color"
                      value={theme.accent}
                      onChange={(event) =>
                        setTheme({
                          ...theme,
                          accent: event.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Color de textos
                    <input
                      type="color"
                      value={theme.text}
                      onChange={(event) =>
                        setTheme({
                          ...theme,
                          text: event.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Color de fondo
                    <input
                      type="color"
                      value={theme.background}
                      onChange={(event) =>
                        setTheme({
                          ...theme,
                          background: event.target.value,
                        })
                      }
                    />
                  </label>

                  <button type="submit">
                    Guardar colores
                  </button>
                </fieldset>
              </form>
            </section>
          </>
        )}
      </section>
    </main>
  );
}