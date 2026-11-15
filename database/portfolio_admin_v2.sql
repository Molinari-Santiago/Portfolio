-- PENDIENTE: verificar primero la función y las políticas existentes.
-- Conserva la función anterior para compatibilidad.
begin;
create function public.add_portfolio_project_v2(
  p_id uuid, p_name text, p_category text, p_description text,
  p_learning text, p_technologies text[], p_github_url text, p_demo_url text default null
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare current_content jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.portfolio_admins where user_id = auth.uid()
  ) then
    raise exception 'Solo el administrador puede crear tarjetas.' using errcode = '42501';
  end if;
  if p_id is null or p_name is null or length(trim(p_name)) not between 2 and 100
    or p_category is null or length(trim(p_category)) not between 2 and 60
    or p_description is null or length(trim(p_description)) not between 10 and 1500
    or p_learning is null or length(trim(p_learning)) not between 5 and 1500
    or p_technologies is null or cardinality(p_technologies) not between 1 and 12
    or exists (select 1 from unnest(p_technologies) t where t is null or length(trim(t)) not between 1 and 40)
    or p_github_url is null or length(p_github_url) > 500
    or (p_demo_url is not null and (length(p_demo_url) > 500 or p_demo_url !~ '^https://[^/@[:space:]]+([/?#][^[:space:]]*)?$'))
    or p_github_url !~ '^https://github[.]com/[A-Za-z0-9_.%/-]+$'
  then
    raise exception 'Revisá los campos de la tarjeta.' using errcode = '22023';
  end if;

  select content into current_content from public.portfolio
  where id = 'main' for update;
  if not found then
    raise exception 'No se encontró el portfolio.' using errcode = 'P0002';
  end if;
  -- Reintentar el mismo guardado no crea una segunda tarjeta.
  if exists (select 1 from jsonb_array_elements(current_content->'projects') p
    where p->>'id' = p_id::text) then return p_id; end if;
  update public.portfolio set
    content = jsonb_set(current_content, '{projects}',
      coalesce(current_content->'projects', '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object('id',p_id::text,'name',trim(p_name),'category',trim(p_category),
          'description',trim(p_description),'learning',trim(p_learning),
          'technologies',to_jsonb(p_technologies),'githubUrl',p_github_url,'demoUrl',p_demo_url))),
    updated_at = now()
  where id = 'main';
  return p_id;
end;
$$;
revoke all on function public.add_portfolio_project_v2(uuid,text,text,text,text,text[],text,text) from public, anon;
grant execute on function public.add_portfolio_project_v2(uuid,text,text,text,text,text[],text,text) to authenticated;


commit;
