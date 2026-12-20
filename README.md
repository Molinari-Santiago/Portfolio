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

Las tarjetas están en **`public.projects`**, una fila por proyecto. En Supabase: Table Editor → esquema public → projects. Las columnas `name`, `category`, `description`, `learning`, `technologies`, `github_url` y `demo_url` contienen la información visible; `position` conserva el orden.

El perfil y los textos siguen en `public.portfolio`, fila `main`. La web y el editor leen `public.portfolio_public`, una vista con `security_invoker` que une perfil y filas de `projects` en una sola instantánea. Una copia compatible de las tarjetas en `content.projects` se sincroniza dentro de la misma transacción para los RPC y clientes anteriores; no se debe mantener a mano por separado.

En `/admin` se editan perfil, textos públicos, navegación, botones, contacto, habilidades, recorrido, logros, paletas de colores y tarjetas. Sólo una membresía válida de `portfolio_admins` permite guardar. El propietario existente es `santiagomolinari07@gmail.com`.

El editor usa `save_portfolio_editor_v3` y `save_portfolio_project_v3`, ya existentes en la base. Ambos reciben `updated_at` para detectar cambios concurrentes. El guardado de contenido excluye `projects`.

La tabla `projects` tiene RLS: lectura pública y escrituras limitadas a la membresía existente de administradores. Los triggers son `SECURITY INVOKER`, no otorgan privilegios adicionales y actualizan la versión del portfolio al editar una fila directamente. El SQL versionado está en `supabase/migrations/20261220175724_separate_projects.sql`, aplicado mediante SQL al proyecto existente; no volver a ejecutarlo sobre esa base. `verification/projects-table-rollback.sql` verifica permisos, guardados, sincronización, reintentos y conflictos en una transacción revertida.

La página relee la base al recuperar el foco y cada 30 segundos mientras está visible. El modo elegido por el visitante tiene prioridad cuando el administrador permite alternarlo.

## Publicación

La salida de Vite es `dist`. `vercel.json` resuelve las rutas `/login`, `/admin` y `/cuenta`.

No ejecutar los SQL históricos como instalación automática: las tablas y funciones ya existen. Consultar [PUBLICACION.md](PUBLICACION.md) para los resultados de verificación y los pendientes antes de publicar.

## Vista previa

Abrir `/preview` para revisar el sitio guardado en celular, tablet y escritorio. En el panel admin, abrir «Vista previa sin guardar» para ver los cambios de textos, colores y tarjetas antes de guardarlos. El borrador se mantiene en memoria y no cambia Supabase.
