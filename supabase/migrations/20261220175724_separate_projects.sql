begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
lock table public.portfolio in share row exclusive mode;

create table public.projects (
  id text primary key check (length(id) between 1 and 140),
  portfolio_id text not null default 'main' references public.portfolio(id) on delete cascade check (portfolio_id = 'main'),
  position integer not null default 0 check (position >= 0),
  name text not null check (length(trim(name)) between 2 and 100),
  category text not null check (length(trim(category)) between 2 and 60),
  description text not null check (length(trim(description)) between 10 and 1500),
  learning text not null default '' check (length(learning) <= 1500),
  technologies text[] not null check (cardinality(technologies) between 1 and 12 and array_position(technologies,null) is null),
  github_url text not null check (length(github_url) <= 500 and github_url ~ '^https://github[.]com/[A-Za-z0-9_.%-]+/[A-Za-z0-9_.%-]+(/[A-Za-z0-9_.%/-]+)?$'),
  demo_url text check (length(demo_url) <= 500 and demo_url ~ '^https://[^/@[:space:]]+([/?#][^[:space:]]*)?$'),
  demo_url_present boolean not null default false,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create index projects_portfolio_order_idx on public.projects(portfolio_id,position,id);
comment on table public.projects is 'Una fila por tarjeta del portfolio. Las escrituras se limitan a los administradores existentes.';
comment on column public.projects.position is 'Orden de presentación; se conserva el orden original.';
comment on column public.projects.metadata is 'Metadatos adicionales conservados durante la separación del JSON original.';
comment on column public.projects.demo_url_present is 'Compatibilidad: distingue un campo demo ausente de un null explícito.';

alter table public.projects enable row level security;
revoke all on public.projects from public, anon, authenticated;
grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;
create policy projects_public_read on public.projects for select to anon,authenticated using (portfolio_id='main');
create policy projects_admin_insert on public.projects for insert to authenticated
  with check (portfolio_id='main' and exists (select 1 from public.portfolio_admins where user_id=(select auth.uid())));
create policy projects_admin_update on public.projects for update to authenticated
  using (portfolio_id='main' and exists (select 1 from public.portfolio_admins where user_id=(select auth.uid())))
  with check (portfolio_id='main' and exists (select 1 from public.portfolio_admins where user_id=(select auth.uid())));
create policy projects_admin_delete on public.projects for delete to authenticated
  using (portfolio_id='main' and exists (select 1 from public.portfolio_admins where user_id=(select auth.uid())));

-- Only serializes a supplied row; no elevated privileges or database reads.
create function public.portfolio_project_json(p public.projects) returns jsonb
language sql immutable security invoker set search_path='' as $function$
  select p.metadata || jsonb_build_object('id',p.id,'name',p.name,'category',p.category,
    'description',p.description,'learning',p.learning,'technologies',to_jsonb(p.technologies),'githubUrl',p.github_url)
    || case when p.demo_url_present or p.demo_url is not null then jsonb_build_object('demoUrl',p.demo_url) else '{}'::jsonb end;
$function$;
revoke all on function public.portfolio_project_json(public.projects) from public;
grant execute on function public.portfolio_project_json(public.projects) to anon,authenticated;

-- Backfill with original text IDs, order, nullable fields and unknown metadata.
insert into public.projects(id,portfolio_id,position,name,category,description,learning,technologies,github_url,demo_url,demo_url_present,metadata)
select j->>'id',p.id,(ordinality-1)::integer,j->>'name',j->>'category',j->>'description',j->>'learning',
  array(select jsonb_array_elements_text(j->'technologies')),j->>'githubUrl',j->>'demoUrl',j ? 'demoUrl',
  j - array['id','name','category','description','learning','technologies','githubUrl','demoUrl']
from public.portfolio p cross join lateral jsonb_array_elements(p.content->'projects') with ordinality as entries(j,ordinality)
where p.id='main';

do $assert$
begin
  if (select content->'projects' from public.portfolio where id='main') is distinct from
    (select jsonb_agg(public.portfolio_project_json(p) order by position,id) from public.projects p) then
    raise exception 'Las tarjetas migradas no coinciden exactamente con el contenido original.';
  end if;
end $assert$;

-- Keep older deployed editors/RPCs compatible. Both directions run in the same
-- transaction and with the caller's RLS. Nested mirror triggers do not recurse.
create function public.portfolio_projects_from_legacy() returns trigger
language plpgsql security invoker set search_path='' as $function$
begin
  if pg_trigger_depth()>1 or new.content->'projects' is not distinct from old.content->'projects' then return new; end if;
  if jsonb_typeof(new.content->'projects') is distinct from 'array' then raise exception 'Lista de proyectos inválida.' using errcode='22023'; end if;
  delete from public.projects where portfolio_id=new.id and id not in
    (select j->>'id' from jsonb_array_elements(new.content->'projects') j);
  insert into public.projects as target(id,portfolio_id,position,name,category,description,learning,technologies,github_url,demo_url,demo_url_present,metadata)
  select j->>'id',new.id,(ordinality-1)::integer,j->>'name',j->>'category',j->>'description',j->>'learning',
    array(select jsonb_array_elements_text(j->'technologies')),j->>'githubUrl',j->>'demoUrl',j ? 'demoUrl',
    j - array['id','name','category','description','learning','technologies','githubUrl','demoUrl']
  from jsonb_array_elements(new.content->'projects') with ordinality as entries(j,ordinality)
  on conflict(id) do update set position=excluded.position,name=excluded.name,category=excluded.category,
    description=excluded.description,learning=excluded.learning,technologies=excluded.technologies,
    github_url=excluded.github_url,demo_url=excluded.demo_url,demo_url_present=excluded.demo_url_present,metadata=excluded.metadata
  where (target.position,target.name,target.category,target.description,target.learning,target.technologies,target.github_url,target.demo_url,target.demo_url_present,target.metadata)
    is distinct from (excluded.position,excluded.name,excluded.category,excluded.description,excluded.learning,excluded.technologies,excluded.github_url,excluded.demo_url,excluded.demo_url_present,excluded.metadata);
  return new;
end $function$;

create function public.portfolio_project_before_write() returns trigger
language plpgsql security invoker set search_path='' as $function$
begin
  -- Serialize direct table edits with versioned editor writes.
  perform 1 from public.portfolio where id='main' for update;
  if tg_op='DELETE' then return old; end if;
  if tg_op='UPDATE' then
    if new.id is distinct from old.id or new.portfolio_id is distinct from old.portfolio_id then
      raise exception 'El identificador de una tarjeta existente no se puede cambiar.' using errcode='22023';
    end if;
    new.created_at := old.created_at;
  end if;
  if exists (select 1 from unnest(new.technologies) tag where length(trim(tag)) not between 1 and 40) then
    raise exception 'Las tecnologías deben tener entre 1 y 40 caracteres.' using errcode='22023';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $function$;

create function public.portfolio_projects_to_legacy() returns trigger
language plpgsql security invoker set search_path='' as $function$
declare projects_json jsonb;
begin
  if pg_trigger_depth()>1 then return null; end if;
  select coalesce(jsonb_agg(public.portfolio_project_json(p) order by position,id),'[]'::jsonb)
    into projects_json from public.projects p where portfolio_id='main';
  update public.portfolio set content=jsonb_set(content,'{projects}',projects_json),updated_at=clock_timestamp() where id='main';
  return null;
end $function$;

revoke all on function public.portfolio_projects_from_legacy(),public.portfolio_project_before_write(),public.portfolio_projects_to_legacy() from public,anon,authenticated;
create trigger projects_before_write before insert or update or delete on public.projects
  for each row execute function public.portfolio_project_before_write();
create trigger projects_sync_legacy after insert or update or delete on public.projects
  for each statement execute function public.portfolio_projects_to_legacy();
create trigger portfolio_sync_projects after update of content on public.portfolio
  for each row when (new.id='main') execute function public.portfolio_projects_from_legacy();

-- A single consistent snapshot; actual project rows are the source for reads.
create view public.portfolio_public with (security_invoker=true) as
select p.id,(p.content-'projects') || jsonb_build_object('projects',coalesce((
  select jsonb_agg(public.portfolio_project_json(project) order by position,id)
  from public.projects project where project.portfolio_id=p.id),'[]'::jsonb)) as content,p.updated_at
from public.portfolio p where p.id='main';
revoke all on public.portfolio_public from public,anon,authenticated;
grant select on public.portfolio_public to anon,authenticated;
comment on view public.portfolio_public is 'Lectura atómica del perfil y las filas de projects; respeta RLS mediante security_invoker.';
notify pgrst,'reload schema';
commit;
