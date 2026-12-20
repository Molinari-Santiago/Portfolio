begin;
set local statement_timeout='30s';
set local lock_timeout='5s';
create temporary table projects_baseline as select content,updated_at from public.portfolio where id='main';
grant select on projects_baseline to anon,authenticated;

set local role anon;
do $test$
begin
  if (select count(*) from public.projects)<>45 then raise exception 'FAIL anon read'; end if;
  if (select jsonb_array_length(content->'projects') from public.portfolio_public)<>45 then raise exception 'FAIL public view'; end if;
  begin
    update public.projects set name='No autorizado' where id='noctua';
    raise exception 'FAIL anon update';
  exception when insufficient_privilege then null; end;
end $test$;
reset role;

set local role authenticated;
set local request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $test$
declare affected integer;
begin
  update public.projects set name='No autorizado' where id='noctua';
  get diagnostics affected=row_count;
  if affected<>0 then raise exception 'FAIL normal update'; end if;
  delete from public.projects where id='noctua';
  get diagnostics affected=row_count;
  if affected<>0 then raise exception 'FAIL normal delete'; end if;
  begin
    insert into public.projects(id,name,category,description,technologies,github_url)
      values('test-forbidden','Prueba denegada','Web','Esta tarjeta no debe persistir.',array['React'],'https://github.com/Molinari-Santiago/Portfolio');
    raise exception 'FAIL normal insert';
  exception when insufficient_privilege then null; end;
  begin
    perform public.save_portfolio_project_v3('{}'::jsonb,true,now());
    raise exception 'FAIL normal RPC';
  exception when insufficient_privilege then null; end;
  if (select content from public.portfolio where id='main') is distinct from (select content from projects_baseline) then
    raise exception 'FAIL unauthorized content changed';
  end if;
end $test$;

set local request.jwt.claims='{"sub":"6d88b7ee-d31e-465c-b435-fadff0bcf66b","role":"authenticated"}';
do $test$
declare v timestamptz; next_v timestamptz; draft jsonb; new_card jsonb; count_before integer;
begin
  select updated_at into v from public.portfolio where id='main';
  select public.portfolio_project_json(p) into draft from public.projects p where id='noctua';
  draft:=draft || '{"name":"Noctua verificación reversible"}'::jsonb;
  next_v:=public.save_portfolio_project_v3(draft,false,v);
  if (select name from public.projects where id='noctua')<>'Noctua verificación reversible' then raise exception 'FAIL RPC to table'; end if;
  if (select jsonb_array_length(content->'projects') from public.portfolio_public)<>45 then raise exception 'FAIL edit duplicated'; end if;
  begin
    perform public.save_portfolio_project_v3(draft,false,v);
    raise exception 'FAIL stale version';
  exception when serialization_failure then null; end;
  v:=next_v;
  update public.projects set name='Noctua edición directa',demo_url='https://example.com/demo',metadata='{"preserved":true}' where id='noctua';
  select updated_at into next_v from public.portfolio where id='main';
  if next_v<=v then raise exception 'FAIL table version'; end if;
  if not exists (select 1 from public.portfolio p,jsonb_array_elements(p.content->'projects') j
    where j->>'id'='noctua' and j->>'name'='Noctua edición directa' and j->>'demoUrl'='https://example.com/demo' and j->>'preserved'='true') then
    raise exception 'FAIL table to legacy';
  end if;
  if (select content from public.portfolio_public) is distinct from (select content from public.portfolio where id='main') then
    raise exception 'FAIL view consistency';
  end if;
  new_card:=jsonb_build_object('id','00000000-0000-4000-8000-000000000002','name','Tarjeta reversible','category','Web',
    'description','Prueba transaccional sin datos permanentes.','learning','','technologies',jsonb_build_array('React'),
    'githubUrl','https://github.com/Molinari-Santiago/Portfolio','demoUrl',null);
  next_v:=public.save_portfolio_project_v3(new_card,true,next_v);
  v:=public.save_portfolio_project_v3(new_card,true,next_v);
  if v is distinct from next_v or (select count(*) from public.projects)<>46 then raise exception 'FAIL create retry'; end if;
  if (select content from public.portfolio_public) is distinct from (select content from public.portfolio where id='main') then raise exception 'FAIL null demo roundtrip'; end if;
  delete from public.projects where id='00000000-0000-4000-8000-000000000002';
  if (select jsonb_array_length(content->'projects') from public.portfolio where id='main')<>45 then raise exception 'FAIL delete sync'; end if;
  select updated_at into v from public.portfolio where id='main';
  select jsonb_object_agg(key,value) into draft from jsonb_each((select content from public.portfolio where id='main'))
    where key=any(array['name','role','location','about','skills','experience','achievements','presentation','theme']);
  draft:=draft || jsonb_build_object('name','Perfil reversible');
  perform public.save_portfolio_editor_v3(draft,v);
  if (select count(*) from public.projects)<>45 or (select name from public.projects where id='noctua')<>'Noctua edición directa' then raise exception 'FAIL profile overwrote projects'; end if;
  begin
    update public.projects set id='renamed' where id='noctua';
    raise exception 'FAIL changed existing id';
  exception when invalid_parameter_value then null; end;
  begin
    update public.projects set github_url='javascript:bad' where id='noctua';
    raise exception 'FAIL unsafe URL';
  exception when check_violation then null; end;
end $test$;
reset role;
rollback;
select jsonb_build_object('checks','PASS','rolled_back',true,'projects',(select count(*) from public.projects),
  'consistent',(select content from public.portfolio_public)=(select content from public.portfolio where id='main')) as verification;
