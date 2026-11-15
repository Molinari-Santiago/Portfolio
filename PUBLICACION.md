# Publicación pendiente

Código preparado en la copia de trabajo; no publicado.

1. Restablecer conexión al proyecto Supabase existente elbrgstkxvmkntqocuwz. No crear otro.
2. Inspeccionar portfolio_admins, políticas RLS de portfolio y función add_portfolio_project. El archivo database/portfolio_admin.sql es histórico: no ejecutarlo sin verificar.
3. Aplicar database/portfolio_admin_v2.sql después de comprobar que no exista esa función. Mantiene los proyectos JSON existentes y agrega demoUrl opcional.
4. Habilitar registro por correo en Auth y configurar Site URL con https://santi-moli-portfolio.vercel.app y Redirect URLs con https://santi-moli-portfolio.vercel.app/login y http://localhost:5173/login.
5. Registrar y confirmar la cuenta del propietario; ejecutar database/assign_admin.sql y comprobar que inserte su UUID. Todos los demás usuarios de Auth sin membresía son normales. No se usa user_metadata para autorizar.
6. Verificar con sesiones reales: visitante y usuario normal no pueden escribir ni autoasignarse administrador; admin puede crear una tarjeta y otro navegador la ve. Verificar registro, correo de confirmación, login, logout y recarga de /admin.
7. npm run build y npm run lint. Publicar los cambios en GitHub y esperar el despliegue Vite existente en Vercel (salida dist).

Validado en esta copia: build y lint. No validado en esta sesión: RLS remoto, registro real, envío de correo, guardado remoto ni revisión visual. Supabase devolvió timeout.
