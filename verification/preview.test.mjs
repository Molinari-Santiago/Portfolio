import test from 'node:test';
import assert from 'node:assert/strict';
import { contentSchema } from '../src/portfolio.ts';
import { parsePreviewMessage, previewContent } from '../src/preview-model.ts';

const existing = { id: 'existing', name: 'Proyecto original', category: 'Web', description: 'Descripción original',
  learning: '', technologies: ['React'], githubUrl: 'https://github.com/Molinari-Santiago/Portfolio' };
const source = contentSchema.parse({name:'Santi',role:'Estudiante',about:'Perfil',location:'Argentina',
  projects:[existing],skills:[],experience:[],achievements:[]});

test('la vista previa reemplaza la tarjeta editada sin mutar ni perder las originales', () => {
  const snapshot = JSON.stringify(source);
  const draft = {...source.projects[0],name:'Título del borrador'};
  const preview = previewContent(source,draft,'React, TypeScript','existing',true);
  assert.equal(preview.projects.length,1);
  assert.equal(preview.projects[0].name,'Título del borrador');
  assert.deepEqual(preview.projects[0].technologies,['React','TypeScript']);
  assert.equal(JSON.stringify(source),snapshot);
  assert.equal(source.projects[0].name,'Proyecto original');
});

test('un proyecto nuevo aparece primero en el borrador, sin guardarlo ni duplicar los existentes', () => {
  const draft = {...existing,id:'new-project',name:'Nueva tarjeta'};
  const preview = previewContent(source,draft,'React, , TypeScript','',true);
  assert.equal(preview.projects.length,2);
  assert.equal(preview.projects[0].id,'new-project');
  assert.deepEqual(preview.projects[1],source.projects[0]);
  assert.equal(source.projects.length,1);
  assert.strictEqual(previewContent(source,{...draft,name:''},'React','',true),source);
  assert.strictEqual(previewContent(source,draft,'React','',false),source);
});

test('la comunicación de vista previa acepta sólo el mensaje y formato esperados', () => {
  assert.equal(parsePreviewMessage({type:'guardar',content:source,mode:'dark'}),null);
  assert.equal(parsePreviewMessage({type:'portfolio-preview-update',content:{},mode:'dark'}),null);
  assert.equal(parsePreviewMessage({type:'portfolio-preview-update',content:source,mode:'invalid'}),null);
  const result=parsePreviewMessage({type:'portfolio-preview-update',content:source,mode:'dark'});
  assert.equal(result.mode,'dark');
  assert.equal(result.content.projects.length,1);
});
