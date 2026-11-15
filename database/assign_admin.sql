-- Ejecutar después de que el propietario confirme su correo.
insert into public.portfolio_admins(user_id)
select id from auth.users where lower(email) = 'santiagomolinari07@gmail.com' and email_confirmed_at is not null
on conflict(user_id) do nothing;
