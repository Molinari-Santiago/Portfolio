import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import './redesign.css';
import './responsive.css';

// oxlint-disable-next-line react/only-export-components -- Este archivo es el punto de entrada.
const Admin = lazy(() => import('./Admin'));
// oxlint-disable-next-line react/only-export-components -- Vista previa con carga diferida.
const Preview = lazy(() => import('./Preview'));
const path = window.location.pathname.replace(/\/$/, '');

// Monta la aplicación en el contenedor principal.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<main><p role="status">Cargando…</p></main>}>
      {path === '/preview' ? <Preview /> : ['/login', '/admin', '/cuenta'].includes(path) ? <Admin /> : <App />}
    </Suspense>
  </StrictMode>,
);
