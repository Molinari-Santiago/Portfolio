-- Verifica permisos y guardados dentro de una transaccion. Siempre termina en ROLLBACK.
-- Las identidades se simulan en SQL: esto NO prueba el login real de Supabase Auth.
begin;
set local statement_timeout = '15s';
set local lock_timeout = '3s';
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $test$
declare n integer;
begin
  select jsonb_array_length(content->'projects') into n from public.portfolio where id='main';
  if n <> 45 then raise exception 'FAIL: lectura publica de 45 proyectos'; end if;
  begin
    update public.portfolio set content=content where id='main';
    raise exception 'FAIL: anon pudo actualizar';
  exception when insufficient_privilege then null; end;
  begin
    perform public.save_portfolio_editor_v3('{}',now());
    raise exception 'FAIL: anon pudo ejecutar RPC';
  exception when insufficient_privilege then null; end;
end $test$;
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","email":"santiagomolinari07@gmail.com","user_metadata":{"admin":true,"role":"admin"}}';
do $test$
declare n integer;
begin
  if exists(select 1 from public.portfolio_admins) then raise exception 'FAIL: usuario ve membresias ajenas'; end if;
  update public.portfolio set content=content where id='main';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: usuario normal pudo actualizar'; end if;
  begin
    insert into public.portfolio_admins(user_id) values(auth.uid());
    raise exception 'FAIL: usuario pudo autoasignarse admin';
  exception when insufficient_privilege then null; end;
  begin
    perform public.save_portfolio_editor_v3('{}',now());
    raise exception 'FAIL: usuario normal pudo editar v3';
  exception when insufficient_privilege then null; end;
  begin
    perform public.save_portfolio_project_v3('{}',true,now());
    raise exception 'FAIL: usuario normal pudo publicar v3';
  exception when insufficient_privilege then null; end;
  begin
    perform public.update_portfolio_copy('Prueba','Prueba','Prueba','Prueba de permisos transaccional');
    raise exception 'FAIL: usuario normal pudo editar v2';
  exception when insufficient_privilege then null; end;
  begin
    delete from public.portfolio where id='main';
    raise exception 'FAIL: usuario normal pudo borrar';
  exception when insufficient_privilege then null; end;
end $test$;
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"6d88b7ee-d31e-465c-b435-fadff0bcf66b","role":"authenticated"}';
do $test$
declare
  original jsonb; patch jsonb; project jsonb; saved jsonb;
  original_version timestamptz; next_version timestamptz; project_version timestamptz;
begin
  if not exists(select 1 from public.portfolio_admins where user_id=auth.uid()) then raise exception 'FAIL: membresia admin'; end if;
  select content,updated_at into original,original_version from public.portfolio where id='main';
  if jsonb_array_length(original->'projects') <> 45 then raise exception 'FAIL: cantidad inicial'; end if;
  patch := (original - 'projects') || jsonb_build_object(
    'name','Verificacion transaccional sin persistencia',
    'presentation',jsonb_build_object('verification',true),
    'theme',jsonb_build_object('defaultMode','system','allowToggle',true,
      'light',jsonb_build_object('accent','#336633','text','#112211','background','#FFFFFF','surface','#EEEEEE'),
      'dark',jsonb_build_object('accent','#AABBCC','text','#FFFFFF','background','#112211','surface','#223322')));
  next_version := public.save_portfolio_editor_v3(patch,original_version);
  select content into saved from public.portfolio where id='main';
  if saved->>'name' <> patch->>'name' or saved->'projects' <> original->'projects' then raise exception 'FAIL: guardado de contenido o conservacion de proyectos'; end if;
  begin
    perform public.save_portfolio_editor_v3(patch,original_version);
    raise exception 'FAIL: no detecto edicion concurrente';
  exception when serialization_failure then null; end;
  project := jsonb_build_object('id','00000000-0000-4000-8000-000000000045',
    'name','Verificacion transaccional','category','Verificacion',
    'description','Proyecto temporal dentro de una transaccion revertida.',
    'learning','','technologies',jsonb_build_array('TypeScript'),
    'githubUrl','https://github.com/Molinari-Santiago/Portfolio','demoUrl','https://santi-moli-portfolio.vercel.app');
  project_version := public.save_portfolio_project_v3(project,true,next_version);
  select content into saved from public.portfolio where id='main';
  if jsonb_array_length(saved->'projects') <> 46 or saved->'projects'->45 <> project then raise exception 'FAIL: creacion de proyecto'; end if;
  if (select jsonb_agg(p order by ord) from jsonb_array_elements(saved->'projects') with ordinality x(p,ord) where ord<=45) <> original->'projects' then raise exception 'FAIL: proyectos previos modificados'; end if;
  perform public.save_portfolio_project_v3(project,true,next_version);
  if (select jsonb_array_length(content->'projects') from public.portfolio where id='main') <> 46 then raise exception 'FAIL: duplicacion al reintentar'; end if;
  project := jsonb_set(project,'{name}','"Proyecto temporal editado"');
  project_version := public.save_portfolio_project_v3(project,false,project_version);
  if (select content->'projects'->45->>'name' from public.portfolio where id='main') <> 'Proyecto temporal editado' then raise exception 'FAIL: editar proyecto'; end if;
  -- Verifica tambien los RPC que usa el frontend recuperado.
  perform public.update_portfolio_copy(original->>'name',original->>'role',original->>'location',original->>'about');
  perform public.update_portfolio_theme('#B8F23D','#F5F7F2','#0D1511');
  perform public.add_portfolio_project_v2('00000000-0000-4000-8000-000000000046','Verificacion v2','Verificacion','Proyecto de verificacion transaccional','Guardado de proyectos',array['React'],'https://github.com/Molinari-Santiago/Portfolio',null);
  if (select jsonb_array_length(content->'projects') from public.portfolio where id='main') <> 47 then raise exception 'FAIL: crear proyecto v2'; end if;
end $test$;
reset role;
rollback;
select jsonb_build_object('assertions','PASS: lectura publica, anon bloqueado, usuario normal bloqueado, autoasignacion bloqueada, admin guarda contenido y proyectos v2/v3, concurrencia e idempotencia',
  'rolled_back',true,'projects',jsonb_array_length(content->'projects'),
  'baseline_unchanged',md5(content::text)='4a455c124940f7da1a8b033d11dafeb2' and updated_at='2026-12-18T23:27:52.184987+00:00'::timestamptz)
from public.portfolio where id='main';
