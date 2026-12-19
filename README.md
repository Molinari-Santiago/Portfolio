# Portfolio con editor de contenido

React, TypeScript y Vite. Utiliza el proyecto Supabase existente `elbrgstkxvmkntqocuwz`.

## Desarrollo y comprobación

Con Node 24 o posterior:

```sh
npm ci --ignore-scripts
npm run dev
npm run build
npm run lint
npm test
```

Para revisar el build: `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`.

## Contenido y administración

La página pública lee `public.portfolio`, fila `main`. Las tarjetas están en `content.projects`; sus nombres, en `name`.

En `/admin` se editan perfil, textos públicos, navegación, botones, contacto, habilidades, recorrido, logros, paletas de colores y tarjetas. Sólo una membresía válida de `portfolio_admins` permite guardar. El propietario existente es `santiagomolinari07@gmail.com`.

El editor usa `save_portfolio_editor_v3` y `save_portfolio_project_v3`, ya existentes en la base. Ambos reciben `updated_at` para detectar cambios concurrentes. El guardado de contenido excluye `projects`.

La página relee la base al recuperar el foco y cada 30 segundos mientras está visible. El modo elegido por el visitante tiene prioridad cuando el administrador permite alternarlo.

## Publicación

La salida de Vite es `dist`. `vercel.json` resuelve las rutas `/login`, `/admin` y `/cuenta`.

No ejecutar los SQL históricos como instalación automática: las tablas y funciones ya existen. Consultar [PUBLICACION.md](PUBLICACION.md) para los resultados de verificación y los pendientes antes de publicar.

## Vista previa

Abrir `/preview` para revisar el sitio guardado en celular, tablet y escritorio. En el panel admin, abrir «Vista previa sin guardar» para ver los cambios de textos, colores y tarjetas antes de guardarlos. El borrador se mantiene en memoria y no cambia Supabase.
