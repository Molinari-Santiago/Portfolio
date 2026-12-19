# Verificación del portfolio — 18 de diciembre de 2026

La copia recuperada está verificada parcialmente. **No es el editor v3 ni está lista para aprobar su publicación como tal.** No se realizó push, merge ni despliegue.

## Recuperación y conservación

- Repositorio: https://github.com/Molinari-Santiago/Portfolio
- Base descargada: `f2c3f43ee7868943978c96c006cc393be825ccb5` de `main`.
- Copia nueva: `C:/Users/Moli/Documents/ChatGPT/portfolio/portfolio-editor-verificacion`.
- Rama local: `codex/portfolio-editor-verificacion`.
- Las copias del Escritorio y los archivos de Descargas no se modificaron. Se confirmó la ventana de VS Code con la carpeta separada.
- No apareció `portfolio-editor-v3.bundle` en Descargas, Escritorio, Documentos ni en los adjuntos devueltos por el historial conectado. El navegador disponible no tiene sesión de ChatGPT para recuperar esa descarga.
- Se encontró `C:/Users/Moli/Downloads/actualizar-portfolio.patch`, SHA256 `D09363DB0CE3524FFCC79F2E2670B520075C1E7F4DC5FEC023B2276D9D73D00C`. Sus cambios están incorporados en GitHub, salvo versiones posteriores de `src/Admin.tsx` y `src/admin.css`. La comprobación inversa del resto pasó; no se reaplicó un patch antiguo sobre cambios posteriores.
- `portfolio-vercel-supabase.zip` contiene una aplicación Next.js distinta del repositorio Vite. No se mezclaron.

## Compilación e interfaz

Windows, Node 24.14.1 y npm 11.11.0. Dependencias instaladas desde el lockfile con `npm ci --ignore-scripts`.

| Comprobación | Resultado |
| --- | --- |
| `npm run build` | PASS: TypeScript y Vite 8.3.0, salida `dist` |
| `npm run lint` | Exit 0, sin errores; una advertencia `react(set-state-in-effect)` en `src/Admin.tsx:50` |
| Lectura pública de Supabase | PASS: perfil real y 45 proyectos en local y producción |
| Mostrar más | PASS: 45 tarjetas, «Mostrando 45 de 45 resultados» |
| Buscar «Noctua» | PASS: una tarjeta |
| Categoría «React Native» | PASS: dos tarjetas |
| Limpiar filtros | PASS: restablece la lista |
| Día/noche | PASS: cambia y conserva la preferencia al recargar |
| `/admin` sin sesión | PASS: muestra login y oculta el editor |
| Credenciales inválidas | PASS de interfaz: «Correo o contraseña incorrectos.» tras un único intento con dirección del dominio reservado `.invalid`; no se crearon cuentas |
| Consola local | Sin mensajes de error o advertencia capturados durante las comprobaciones |
| Login válido, logout y recarga con sesión admin | PENDIENTE: requiere que el propietario inicie sesión; no se recuperaron ni solicitaron contraseñas |
| Guardado desde la interfaz y lectura desde otra sesión | PENDIENTE: falta una sesión admin real; los guardados SQL se verificaron por separado |

Vista previa mientras continúe el proceso: http://127.0.0.1:4173/

Para reiniciarla, compilar y ejecutar `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`. Evidencia: [captura de escritorio](verification/portfolio-desktop.png).

## Supabase existente

Se utilizó únicamente `elbrgstkxvmkntqocuwz`, estado `ACTIVE_HEALTHY`. No se creó otra base, usuarios de prueba ni datos de prueba persistentes. No se ejecutaron los SQL históricos de instalación.

- Registro `portfolio.id = main`: **45 proyectos**.
- Único administrador: `santiagomolinari07@gmail.com`, confirmado y con membresía existente.
- RLS habilitado en `portfolio` y `portfolio_admins`. Lectura pública de `main`, escritura por membresía y lectura de la propia membresía.
- Las seis funciones de edición/proyectos son `SECURITY INVOKER`; `anon` no puede ejecutarlas. Ya existen `save_portfolio_editor_v3` y `save_portfolio_project_v3`.
- El frontend recuperado usa RPC v2; no llama a los RPC v3. Su esquema elimina `presentation` y `theme`, y mantiene textos y contacto fijos. **Todavía no permite editar todo el contenido ni aplica al público los colores guardados por el administrador.**

Se ejecutó [permissions-rollback.sql](verification/permissions-rollback.sql) con roles SQL y claims simulados. Esto no son sesiones emitidas por Supabase Auth.

| Prueba de base | Resultado |
| --- | --- |
| Visitante | Lee 45 proyectos; no actualiza ni ejecuta RPC de edición |
| Usuario normal simulado | No actualiza ni borra; no se autoasigna admin; no edita mediante RPC v2/v3, incluso declarando email/admin en los claims |
| Admin simulado | Guarda contenido v3 conservando los proyectos; crea y edita proyectos; funcionan también los RPC v2 del frontend |
| Concurrencia y reintento | Rechaza una versión desactualizada y no duplica proyectos al reintentar |
| Reversión | `ROLLBACK` completo; `projects = 45`, `baseline_unchanged = true` |

Contenido original: MD5 `4a455c124940f7da1a8b033d11dafeb2`, fecha `2026-12-18T23:27:52.184987Z`. Se comprobó que ambos quedaron idénticos tras las pruebas.

Se verificó lectura tras escritura dentro de una transacción revertida. Falta probar el guardado confirmado desde un navegador con sesión real. El SQL incluye la identidad y el estado de esta revisión: revisarlos antes de repetirlo si cambia la base.

## Hallazgos antes de publicar

`npm audit` encontró tres dependencias afectadas. No se actualizaron versiones durante esta verificación.

| Paquete | Severidad informada | Referencia |
| --- | --- | --- |
| Vite 8.3.0 | Crítica | https://github.com/advisories/GHSA-p4f5-76q4-ffq7 |
| Zod 4.6.5 | Alta | https://github.com/advisories/GHSA-mrhx-c7xc-m3w5 |
| source-map-js 1.2.1 | Alta | https://github.com/advisories/GHSA-68fv-2mgg-jv7q |

El asesor de Supabase completó seguridad, rendimiento y salud. Señaló ejecución de `public.rls_auto_enable()` con `SECURITY DEFINER` para roles públicos y protección de contraseñas filtradas deshabilitada. No se cambiaron permisos ni Auth. Referencias: [funciones privilegiadas](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable), [contraseñas filtradas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## GitHub, Vercel y push

- https://santi-moli-portfolio.vercel.app carga y muestra los datos reales.
- GitHub registra un check Vercel exitoso para `f2c3f43`, completado el 14 de diciembre de 2026: https://vercel.com/santiagomolinari07-2962/santi-moli-portfolio/9S4BAQxZUU21idXPfD6xYZWnWPYq . Acredita ese despliegue, no la configuración actual.
- La conexión Vercel actual muestra el equipo `santiagomolinari07-2962`, pero lista cero proyectos. El proyecto `santi-moli-portfolio` y su dominio devuelven 404 en la API conectada. Quedan pendientes acceso al proyecto, rama de producción, variables y ajustes efectivos.
- La configuración local contempla `/login`, `/admin` y `/cuenta`. Este proyecto usa Vite y salida `dist`.
- La rama de verificación agrega documentación y pruebas. Código de aplicación y lockfile siguen iguales a `origin/main`. **No hay una implementación v3 recuperada lista para subir.**

Próximos pasos: recuperar bundle o patch **v3**, compararlo con esta base; revisar los cambios y resolver avisos; repetir build/lint; completar login y guardado con el propietario; restablecer acceso de Vercel y confirmar configuración.

El futuro push debe ir a una rama de revisión. Puede generar un preview por la integración Git: confirmar primero la rama de producción. No ejecutar merge, promoción ni despliegue de producción sin autorización específica.
