# Corrección del editor y actualización del portfolio

Preparado localmente el 18 de diciembre de 2026. No se ejecutó push, merge ni despliegue. La web publicada todavía utiliza el frontend anterior.

## Qué fallaba

El lector validaba sólo los campos originales y descartaba `presentation` y `theme`. El frontend usaba textos fijos, incluida la frase «Código en práctica», y no aplicaba los colores guardados. Además, la página pública retenía la primera carga hasta una recarga manual.

No se completó todavía una sesión admin real en la vista previa; el fallo concreto informado por el usuario no se atribuye exclusivamente a una causa sin esa prueba. Se corrigieron las incompatibilidades confirmadas entre frontend y base.

## Cambios preparados

- Se reconstruyó el editor compatible con las funciones v3 existentes. No se recuperó el bundle original.
- Presentación, navegación, títulos, botones, contacto y mensajes públicos se leen de Supabase y se editan desde el panel.
- La frase debajo del nombre es opcional y está vacía inicialmente; desaparece el texto fijo.
- Se editan habilidades, recorrido y logros, incluyendo agregar, quitar y ordenar elementos.
- El editor permite crear y editar tarjetas existentes conservando sus IDs. Usa UUID al crear y mantiene el mismo ID en los reintentos.
- Las paletas de día y noche se aplican realmente al sitio; se respeta el modo inicial y la posibilidad de desactivar el selector.
- La lectura pública usa `cache: no-store`, se repite al regresar a la pestaña y cada 30 segundos mientras está visible.
- Los guardados usan la versión `updated_at`, verifican el contenido releyendo Supabase y conservan el formulario cuando hay errores o conflictos. Distinguen una escritura aceptada cuya lectura no se pudo confirmar.
- Se mantienen la base existente, sus permisos y las funciones `SECURITY INVOKER`; no hay bypass de administrador en el cliente.
- Se actualizaron Vite a 8.4.4, Zod a 4.6.7 y source-map-js a 1.3.0 desde sus rangos compatibles, corrigiendo los avisos de dependencias.

## Evidencia

| Comprobación | Resultado |
| --- | --- |
| `npm run build` | PASS, TypeScript + Vite 8.4.4 |
| `npm run lint` | PASS, sin errores ni advertencias |
| `npm test` | PASS, 12 pruebas |
| Auditoría de dependencias | 0 vulnerabilidades informadas |
| Navegador local | Nombre sin frase fija; 45 tarjetas al mostrar todas; búsqueda «Noctua» devuelve una; alternancia de tema funciona; sin mensajes de consola capturados |
| Acceso sin sesión | El panel solicita login y oculta el editor |
| Contrato exacto del frontend → RPC v3 | PASS en la base existente, dentro de una transacción revertida |
| Permisos de visitante/usuario normal/admin | PASS con roles SQL simulados; visitantes y usuarios normales no escriben ni se autoasignan admin |
| Concurrencia e idempotencia | PASS: versión desactualizada rechazada y reintento sin duplicar proyectos |
| Conservación | 45 proyectos y contenido original intactos después de las pruebas SQL |
| Login admin y guardado desde el navegador | PENDIENTE: el propietario aún no inició sesión en la vista previa disponible |
| Publicación en Vercel | PENDIENTE: requiere autorización y acceso al proyecto |

Las pruebas SQL usaron `BEGIN` / `ROLLBACK`. No se crearon bases ni usuarios y no quedaron datos de prueba persistentes. El MD5 del contenido siguió siendo `4a455c124940f7da1a8b033d11dafeb2`. La fecha existente al iniciar esta corrección era `2026-12-19 00:33:13.007802+00` y también se conservó.

`verification/editor.test.mjs` prueba compatibilidad con contenido anterior, conservación de presentación/tema/metadatos, exclusión de proyectos del parche de contenido, validación de enlaces, lectura sin caché, comparación JSONB y aplicación de paletas.

`verification/permissions-rollback.sql` prueba las políticas y RPC con identidades SQL simuladas. `verification/prepare-rpc-test.mjs` genera la prueba del payload del frontend a partir de una instantánea pública local en `verification/current-portfolio.local`. Las instantáneas y SQL generados `.local` no se incluyen en Git. Las pruebas SQL no equivalen a un login real ni a un guardado confirmado desde el navegador.

Captura: [portfolio corregido](verification/portfolio-editor-v3.png).

## Cómo revisar

1. `npm ci --ignore-scripts`
2. `npm run build`, `npm run lint` y `npm test`.
3. `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`.
4. Abrir http://127.0.0.1:4173/admin e iniciar sesión personalmente, sin compartir credenciales en el chat.
5. Revisar los formularios. Un guardado real modifica el contenido público de la base existente: las pruebas automatizadas de esta revisión no realizan esos guardados persistentes.

## Estado remoto

Repositorio: https://github.com/Molinari-Santiago/Portfolio . Rama local: `codex/portfolio-editor-verificacion`, basada en `f2c3f43`.

La web https://santi-moli-portfolio.vercel.app está activa. La conexión actual a Vercel sigue devolviendo 404 para `santi-moli-portfolio` en el equipo `team_Jyu4COpSQcTJVwYk0jTGqiGx`. Por lo tanto no se verificaron sus ajustes actuales, rama de producción ni variables. No se creó otro proyecto ni se cambió la cuenta.

Antes de publicar: completar la revisión admin real, restablecer el acceso de Vercel y confirmar el destino y la rama de producción. Subir primero a una rama de revisión puede generar un preview por la integración Git. No hacer merge ni publicar producción sin autorización específica.

Los avisos de Supabase sobre `rls_auto_enable()` y protección de contraseñas filtradas siguen documentados; no se alteraron políticas ni Auth en esta corrección. Referencias: [funciones privilegiadas](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [contraseñas filtradas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Responsive y vista previa

- Se corrigió el desbordamiento horizontal causado por el ancho mínimo de la página.
- Navegación móvil en Menú, botones de al menos 44 px, títulos escalables, tarjetas en una o dos columnas y formularios ajustados al ancho disponible.
- Pruebas de navegador a 320, 375, 768, 1024 y 1440 px: el ancho desplazable coincide con el disponible, sin desbordamiento horizontal.
- El panel incorpora «Vista previa sin guardar». Refleja los textos, colores y la tarjeta que se está editando; puede cambiarse entre celular (375 × 812), tablet (768 × 1024) y escritorio (1440 × 900).
- La ruta `/preview` permite revisar el contenido público actual sin iniciar sesión. El editor envía el borrador sólo a su propia vista previa, en memoria, sin guardarlo en Supabase ni en almacenamiento local.
- La vista previa reutiliza el mismo componente que el portfolio público. Los enlaces externos se desactivan y se valida el origen y el formato de los mensajes.
- Se comprobaron los tres tamaños dentro de la vista previa, el selector día/noche, los enlaces desactivados y la apertura/cierre del menú móvil. La consola no registró errores ni advertencias.
- Se agregaron tres pruebas para los borradores de tarjetas y el formato de los mensajes: total 12 pruebas aprobadas.
- Build y lint limpios. Las pruebas con borradores en el panel autenticado siguen pendientes de la sesión del propietario; no se añadió ningún acceso alternativo.

Evidencia: [vista previa responsive](verification/responsive-preview.png). La corrección es local; no hubo push, merge ni publicación en Vercel.
