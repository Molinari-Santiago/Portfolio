import fs from 'node:fs/promises';
import {contentSchema,editorPatch} from '../src/portfolio.ts';
const source=JSON.parse(await fs.readFile(new URL('./current-portfolio.local',import.meta.url),'utf8'));
const content=contentSchema.parse(source.content);
content.presentation.headline='Título editable de verificación transaccional';
content.presentation.navProjects='Trabajos de verificación';
content.theme.light.accent='#123456';
content.theme.dark.background='#102030';
const patch=JSON.stringify(editorPatch(content)).replaceAll("'","''");
const sql=`begin;
set local statement_timeout='15s';
set local lock_timeout='3s';
set local role authenticated;
set local request.jwt.claims='{"sub":"6d88b7ee-d31e-465c-b435-fadff0bcf66b","role":"authenticated"}';
do $test$
declare
  before_content jsonb; after_content jsonb; before_version timestamptz; saved_version timestamptz;
  frontend_patch jsonb := '${patch}'::jsonb;
begin
  select content,updated_at into before_content,before_version from public.portfolio where id='main';
  saved_version := public.save_portfolio_editor_v3(frontend_patch,before_version);
  select content into after_content from public.portfolio where id='main';
  if not (after_content @> frontend_patch) then raise exception 'FAIL: campos del frontend no guardados'; end if;
  if after_content->'projects' is distinct from before_content->'projects' then raise exception 'FAIL: proyectos modificados'; end if;
  if after_content->'presentation'->>'headline' <> 'Título editable de verificación transaccional'
    or after_content->'theme'->'light'->>'accent' <> '#123456' then raise exception 'FAIL: presentacion o tema no guardados'; end if;
  begin
    perform public.save_portfolio_editor_v3(frontend_patch,before_version);
    raise exception 'FAIL: no detecta version anterior';
  exception when serialization_failure then null; end;
end $test$;
reset role;
rollback;
select jsonb_build_object('frontend_payload','PASS','rolled_back',true,
  'projects',jsonb_array_length(content->'projects'),
  'content_unchanged',md5(content::text)='${source.content_md5}') from public.portfolio where id='main';`;
await fs.writeFile(new URL('./editor-payload-rollback.local',import.meta.url),sql);

