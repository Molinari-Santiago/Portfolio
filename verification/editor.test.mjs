import test from 'node:test';
import assert from 'node:assert/strict';
import { contentSchema, defaultTheme, editorPatch, loadPortfolio, safeContactUrl, safeGithubUrl, safeDemoUrl, sameJson } from '../src/portfolio.ts';
import { configuredMode, applyTheme } from '../src/theme.ts';

const project = { id: 'existing-project', name: 'Tarjeta existente', category: 'Web',
  description: 'Descripción original del proyecto.', learning: '', technologies: ['React'],
  githubUrl: 'https://github.com/Molinari-Santiago/Portfolio', extra: { keep: true } };
const legacy = { name: 'Santi', role: 'Estudiante', about: 'Perfil', location: 'Argentina',
  skills: [{title:'Web',items:['React']}], experience: [], achievements: [], projects: [project], extra: 'conservar' };

test('carga el registro anterior sin exigir cambios de base ni una frase fija', () => {
  const content = contentSchema.parse(legacy);
  assert.equal(content.presentation.headline, '');
  assert.equal(content.projects.length, 1);
  assert.deepEqual(content.projects[0], project);
  assert.equal(content.extra, 'conservar');
});

test('conserva los textos, contacto y ambas paletas tras el guardado JSONB', () => {
  const content = contentSchema.parse({ ...legacy, presentation: { headline: 'Mi título editable', navProjects: 'Trabajos',
    contactUrl: 'mailto:persona@example.com', custom: { keep: true } }, theme: {
      ...defaultTheme, defaultMode: 'dark', allowToggle: false,
      light: { ...defaultTheme.light, accent: '#123456' }, dark: { ...defaultTheme.dark, background: '#654321' },
    } });
  const patch = editorPatch(content);
  const loaded = contentSchema.parse(JSON.parse(JSON.stringify({ ...legacy, ...patch })));
  assert.equal(loaded.presentation.headline, 'Mi título editable');
  assert.equal(loaded.presentation.navProjects, 'Trabajos');
  assert.equal(loaded.theme.light.accent, '#123456');
  assert.equal(loaded.theme.dark.background, '#654321');
  assert.equal(loaded.theme.allowToggle, false);
  assert.deepEqual(loaded.presentation.custom, { keep: true });
  assert.ok(sameJson(editorPatch(loaded), patch));
});

test('el guardado de contenido no envía proyectos ni campos fuera de la lista admitida', () => {
  const patch = editorPatch(contentSchema.parse(legacy));
  assert.deepEqual(Object.keys(patch).sort(), ['about','achievements','experience','location','name','presentation','role','skills','theme'].sort());
  assert.equal(Object.hasOwn(patch, 'projects'), false);
});

test('acepta el tema plano anterior y recupera valores seguros para colores inválidos', () => {
  const content = contentSchema.parse({ ...legacy, theme: { accent: '#102030', text: 'javascript:bad', background: '#010203' } });
  assert.equal(content.theme.dark.accent, '#102030');
  assert.equal(content.theme.dark.text, defaultTheme.dark.text);
  assert.equal(content.theme.dark.background, '#010203');
});

test('un registro mal formado se rechaza sin inventar proyectos', () => {
  assert.equal(contentSchema.safeParse({ ...legacy, projects: [{}] }).success, false);
  assert.equal(contentSchema.safeParse({ ...legacy, name: null }).success, false);
});

test('los enlaces públicos rechazan scripts, dominios similares y credenciales', () => {
  assert.equal(safeGithubUrl('https://github.com.evil.example/repo'), null);
  assert.equal(safeGithubUrl('https://user:pass@github.com/owner/repo'), null);
  assert.equal(safeGithubUrl('javascript:alert(1)'), null);
  assert.equal(safeDemoUrl('http://example.com'), null);
  assert.equal(safeDemoUrl('https://user:pass@example.com'), null);
  assert.equal(safeContactUrl('mailto:persona@example.com'), 'mailto:persona@example.com');
  assert.equal(safeContactUrl('javascript:alert(1)'), null);
});

test('la lectura usa no-store, conserva presentación/tema y respeta la cancelación', async () => {
  const original = globalThis.fetch;
  const controller = new AbortController();
  let options, requestedUrl;
  try {
    globalThis.fetch = async (url, request) => {
      requestedUrl = url;
      options = request;
      return new Response(JSON.stringify([{content: {...legacy,presentation:{headline:'Guardado'}},updated_at:'2026-12-18T00:00:00Z'}]));
    };
    const result = await loadPortfolio(controller.signal);
    assert.match(requestedUrl, /\/portfolio_public\?id=eq.main&select=content,updated_at$/);
    assert.equal(options.cache, 'no-store');
    assert.equal(options.signal, controller.signal);
    assert.equal(result.content.presentation.headline, 'Guardado');
    globalThis.fetch = async () => new Response('', {status: 503});
    await assert.rejects(loadPortfolio(controller.signal), /No se pudo cargar/);
  } finally { globalThis.fetch = original; }
});

test('compara la respuesta JSONB sin depender del orden de propiedades', () => {
  assert.ok(sameJson({a:1,b:[{x:2,y:3}]},{b:[{y:3,x:2}],a:1}));
  assert.equal(sameJson({a:[1,2]},{a:[2,1]}), false);
  assert.equal(sameJson({a:1},{a:2}), false);
});

test('modo obligatorio ignora la preferencia local y aplica realmente los colores', () => {
  const originalWindow = globalThis.window, originalDocument = globalThis.document, originalStorage = globalThis.localStorage;
  const variables = new Map();
  try {
    globalThis.window = {matchMedia:()=>({matches:false})};
    globalThis.localStorage = {getItem:()=> 'light'};
    globalThis.document = {documentElement:{dataset:{},style:{setProperty:(key,value)=>variables.set(key,value)}}};
    const theme = {...defaultTheme,defaultMode:'dark',allowToggle:false,dark:{...defaultTheme.dark,accent:'#FF0000',background:'#010203'}};
    assert.equal(configuredMode(theme), 'dark');
    applyTheme(theme, 'dark');
    assert.equal(variables.get('--accent'), '#FF0000');
    assert.equal(variables.get('--bg'), '#010203');
    assert.equal(globalThis.document.documentElement.dataset.theme, 'dark');
    assert.equal(globalThis.document.documentElement.style.backgroundColor, '#010203');
  } finally {
    if (originalWindow === undefined) delete globalThis.window; else globalThis.window=originalWindow;
    if (originalDocument === undefined) delete globalThis.document; else globalThis.document=originalDocument;
    if (originalStorage === undefined) delete globalThis.localStorage; else globalThis.localStorage=originalStorage;
  }
});

