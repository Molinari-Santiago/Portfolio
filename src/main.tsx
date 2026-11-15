import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import './redesign.css';

// oxlint-disable-next-line react/only-export-components -- Este archivo es el punto de entrada.
const Admin = lazy(() => import('./Admin'));

// Monta la aplicación en el contenedor principal.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<main><p role="status">Cargando…</p></main>}>
      {['/login', '/admin', '/cuenta'].includes(window.location.pathname.replace(/\/$/, '')) ? <Admin /> : <App />}
    </Suspense>
  </StrictMode>,
);
