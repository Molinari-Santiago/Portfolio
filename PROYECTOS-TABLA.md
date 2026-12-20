# Tarjetas en una tabla separada

El 20 de diciembre de 2026 se creó `public.projects` en el Supabase existente `elbrgstkxvmkntqocuwz`. Contiene 45 filas, copiadas exactamente de las tarjetas originales, con los mismos IDs de texto, orden y metadatos. No se crearon otra base ni usuarios. El contenido y su `updated_at` original no cambiaron durante la separación.

En Supabase, abrir **Table Editor → public → projects**. Los nombres están en `name`; el resto del contenido se encuentra en columnas individuales. La edición desde el panel admin se mantiene y las ediciones directas en la tabla también se reflejan en el portfolio.

La web lee la vista `portfolio_public`, que combina las filas de `projects` con el perfil en una sola consulta consistente. La vista respeta RLS. Los RPC v3 existentes siguen funcionando mediante sincronización transaccional con la copia compatible en `portfolio.content.projects`; no hay dos copias que deban editarse manualmente. Las funciones de sincronización no usan `SECURITY DEFINER`.

Verificación: copia exacta de las 45 tarjetas, lectura pública de tabla y vista mediante la API real, build, lint y 12 pruebas de frontend aprobadas. Las pruebas SQL verificaron acceso de visitante/usuario normal/admin, edición desde RPC y desde tabla, creación y reintento sin duplicados, borrado, demo nula, metadatos, protección de IDs y enlaces, conflictos de versión y conservación de tarjetas al guardar el perfil. Todas esas escrituras de prueba se revirtieron y no dejaron datos persistentes.

La migración se generó con la CLI oficial y se aplicó mediante SQL, sin registrar una ejecución en el historial de la CLI. El archivo versionado es `supabase/migrations/20261220175724_separate_projects.sql`. No se debe volver a ejecutar sobre esta base.
