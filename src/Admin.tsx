import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from './supabase';
import { defaultTheme, loadPortfolio } from './portfolio';
import { applyTheme, initialMode, rememberMode } from './theme';
import Editor from './Editor';
import './admin.css';

type Access = 'loading' | 'guest' | 'admin' | 'denied' | 'error';
type Snapshot = Awaited<ReturnType<typeof loadPortfolio>>;

export default function Admin() {
  const [access, setAccess] = useState<Access>('loading');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState(initialMode);
  const [attempt, setAttempt] = useState(0);
  const submitting = useRef(false);

  useEffect(() => {
    applyTheme(snapshot?.content.theme ?? defaultTheme, mode);
  }, [mode, snapshot?.content.theme]);

  useEffect(() => {
    document.title = 'Administrar portfolio';
    let active = true;
    let generation = 0;
    let checkedUser: string | undefined;
    const controller = new AbortController();
    const initialTimeout = window.setTimeout(() => {
      if (active && checkedUser === undefined) {
        setAccess('error');
        setNotice('La sesión tardó demasiado en responder. Volvé a comprobar el acceso.');
      }
    }, 15000);
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      // La consulta de membresía se ejecuta fuera del callback de Auth.
      if (session?.user.id && checkedUser === session.user.id) return;
      checkedUser = session?.user.id ?? '';
      window.clearTimeout(initialTimeout);
      const request = ++generation;
      setEmail(session?.user.email ?? '');
      setNotice('');
      setSnapshot(null);
      if (!session) { setAccess('guest'); return; }
      setAccess('loading');
      window.setTimeout(() => {
        if (!active || request !== generation) return;
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
        void Promise.all([
          supabase.from('portfolio_admins').select('user_id')
            .eq('user_id', session.user.id).abortSignal(signal).maybeSingle(),
          loadPortfolio(signal),
        ]).then(([membership, data]) => {
          if (!active || request !== generation) return;
          if (membership.error) throw membership.error;
          if (membership.data) { setSnapshot(data); setAccess('admin'); }
          else setAccess('denied');
        }).catch(() => {
          if (!active || request !== generation) return;
          checkedUser = undefined;
          setAccess('error');
          setNotice('No se pudo comprobar el acceso o cargar el portfolio. Revisá la conexión y reintentá.');
        });
      }, 0);
    });
    return () => {
      active = false;
      generation += 1;
      controller.abort();
      window.clearTimeout(initialTimeout);
      subscription.unsubscribe();
    };
  }, [attempt]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const fields = new FormData(event.currentTarget);
    const credentials = {
      email: String(fields.get('email') ?? '').trim(),
      password: String(fields.get('password') ?? ''),
    };
    if (register && credentials.password !== String(fields.get('confirmPassword') ?? '')) {
      setNotice('Las contraseñas no coinciden.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setNotice('');
    try {
      if (register) {
        const { data, error } = await supabase.auth.signUp({
          ...credentials,
          options: { emailRedirectTo: `${window.location.origin}/login` },
        });
        if (error) setNotice('No se pudo crear la cuenta. Revisá los campos e intentá nuevamente.');
        else if (!data.session) setNotice('Revisá tu correo para confirmar la cuenta.');
      } else {
        const { error } = await supabase.auth.signInWithPassword(credentials);
        if (error) setNotice('Correo o contraseña incorrectos.');
        // El evento de Auth abre el panel sin depender de una redirección.
      }
    } catch { setNotice('No se pudo conectar con Supabase. Intentá nuevamente.'); }
    finally { submitting.current = false; setBusy(false); }
  }

  async function logout() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch { setNotice('No se pudo cerrar la sesión. Reintentá.'); }
    finally { submitting.current = false; setBusy(false); }
  }

  return <main className="admin-shell">
    <header className="admin-header">
      <a className="brand" href="/">SM.</a>
      <div className="admin-header-actions">
        <button type="button" className="theme-toggle" onClick={() => {
          const next = mode === 'dark' ? 'light' : 'dark';
          rememberMode(next); setMode(next);
        }}>{mode === 'dark' ? 'Modo día' : 'Modo noche'}</button>
        <a href="/preview" target="_blank" rel="noopener noreferrer">Vista previa ↗</a>
        <a href="/" target="_blank" rel="noopener noreferrer">Ver portfolio ↗</a>
      </div>
    </header>
    <section className="admin-content">
      <span className="eyebrow">Administración del portfolio</span>
      <h1>{access === 'admin' ? 'Panel de administración' : access === 'guest'
        ? register ? 'Crear cuenta' : 'Iniciar sesión' : 'Mi cuenta'}</h1>
      {email && <div className="admin-account"><span>{email}</span>
        <button className="secondary" disabled={busy} onClick={logout}>Cerrar sesión</button></div>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {access === 'loading' && <p role="status">Comprobando acceso…</p>}
      {access === 'denied' && <p role="alert">Tu cuenta no tiene permisos para modificar el portfolio.</p>}
      {access === 'error' && <button onClick={() => setAttempt((value) => value + 1)}>Volver a comprobar acceso</button>}
      {access === 'guest' && <form className="admin-form" onSubmit={login}>
        <fieldset disabled={busy}>
          <label>Correo electrónico<input name="email" type="email" autoComplete="username" required /></label>
          <label>Contraseña<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required /></label>
          {register && <label>Repetir contraseña<input name="confirmPassword" type="password" autoComplete="new-password" required /></label>}
          <button>{busy ? 'Conectando…' : register ? 'Crear cuenta' : 'Iniciar sesión'}</button>
          <button type="button" className="secondary" onClick={() => { setRegister(!register); setNotice(''); }}>
            {register ? 'Ya tengo cuenta' : 'Crear una cuenta'}
          </button>
        </fieldset>
      </form>}
      {access === 'admin' && snapshot && <Editor initial={snapshot} onSaved={setSnapshot} />}
    </section>
  </main>;
}
