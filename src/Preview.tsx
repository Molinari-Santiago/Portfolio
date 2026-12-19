import { useEffect, useState } from 'react';
import { defaultTheme, loadPortfolio } from './portfolio';
import type { Mode, Portfolio } from './portfolio';
import { applyTheme, configuredMode, initialMode } from './theme';
import { parsePreviewMessage } from './preview-model';
import PortfolioView from './PortfolioView';
import LivePreview from './LivePreview';

export default function Preview() {
  const [embedded] = useState(() => window.parent !== window);
  const [content, setContent] = useState<Portfolio | null>(null);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = embedded ? 'Borrador del portfolio' : 'Vista previa del portfolio';
  }, [embedded]);

  useEffect(() => {
    applyTheme(content?.theme ?? defaultTheme, mode);
  }, [content?.theme, mode]);

  useEffect(() => {
    if (embedded) {
      const receive = (event: MessageEvent) => {
        if (event.origin !== window.location.origin || event.source !== window.parent) return;
        const message = parsePreviewMessage(event.data);
        if (!message) return;
        setContent(message.content); setMode(message.mode);
      };
      window.addEventListener('message', receive);
      window.parent.postMessage({ type: 'portfolio-preview-ready' }, window.location.origin);
      return () => window.removeEventListener('message', receive);
    }
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    void loadPortfolio(controller.signal).then((saved) => {
      if (controller.signal.aborted) return;
      setContent(saved.content); setMode(configuredMode(saved.content.theme));
    }).catch(() => {
      if (active) setError('No se pudo cargar el portfolio para la vista previa. Revisá la conexión y recargá la página.');
    }).finally(() => window.clearTimeout(timeout));
    return () => { active = false; controller.abort(); window.clearTimeout(timeout); };
  }, [embedded]);

  if (embedded) return content ? <PortfolioView content={content} theme={mode} preview
    onToggleTheme={() => setMode((current) => current === 'dark' ? 'light' : 'dark')} />
    : <main><p role="status">Preparando vista previa…</p></main>;

  return <main className="preview-page">
    <header className="preview-page-heading"><div><span className="eyebrow">Portfolio</span><h1>Vista previa</h1></div><a href="/">Volver al portfolio</a></header>
    <p>Revisá el diseño en distintos tamaños. Para previsualizar tus cambios sin guardarlos, abrí la vista previa dentro del panel administrador.</p>
    {content ? <LivePreview content={content} /> : <p role="status">{error || 'Cargando vista previa…'}</p>}
  </main>;
}
