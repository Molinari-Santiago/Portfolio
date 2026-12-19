import { useEffect, useState } from 'react';
import { defaultTheme, loadPortfolio } from './portfolio';
import type { Portfolio } from './portfolio';
import { applyTheme, configuredMode, initialMode, rememberMode } from './theme';
import PortfolioView from './PortfolioView';

export default function App() {
  const [theme, setTheme] = useState(initialMode);
  const [content, setContent] = useState<Portfolio | null>(null);
  const [updatedAt, setUpdatedAt] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);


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

  return <PortfolioView content={content} updatedAt={updatedAt} theme={theme} error={error} onRetry={retry}
    onToggleTheme={() => {
      const next = theme === 'dark' ? 'light' : 'dark';
      rememberMode(next); setTheme(next);
    }} />;
}
