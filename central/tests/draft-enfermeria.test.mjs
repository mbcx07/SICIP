import test from 'node:test';import assert from 'node:assert/strict';import {MINI_DRAFT_ENFERMERIA as aviso,vigenteDraftEnfermeria,cartelDraftEnfermeria,montarDraftEnfermeria} from '../src/draft-enfermeria-client.mjs';
test('Mini Draft visible del 11 al 18 de diciembre en BCS, sin extenderlo al inicio de labores',()=>{
 assert.equal(vigenteDraftEnfermeria(Date.parse('2026-12-11T06:59:59.999Z')),false);assert.equal(vigenteDraftEnfermeria(Date.parse('2026-12-11T07:00:00Z')),true);assert.equal(vigenteDraftEnfermeria(Date.parse('2026-12-19T06:59:59.999Z')),true);assert.equal(vigenteDraftEnfermeria(Date.parse('2026-12-19T07:00:00Z')),false);assert.equal(vigenteDraftEnfermeria(Date.parse('2027-01-16T12:00:00-07:00')),false);assert.equal(vigenteDraftEnfermeria(NaN),false);
});
test('aviso conserva destinatarios, sede confirmada, fechas y tipos de vacante',()=>{
 const html=cartelDraftEnfermeria();for(const text of ['Mini Draft virtual de Enfermería','listado escalafonario','Enfermera Especialista y Enfermera Jefe de Piso','Aula 2','Jefatura de Servicios de Desarrollo de Personal','OOAD Baja California Sur','LA PAZ','11 de diciembre de 2026','15 al 18 de diciembre de 2026','16 de enero de 2027','Subcomisión de Escalafón','Vacantes definitivas a nivel nacional','Vacantes interinas'])assert.ok(html.includes(text),text);assert.ok(!html.includes('/draft/'));
});
test('se retira al vencer aun con la pantalla abierta y respeta el contenido ya montado',t=>{
 t.mock.timers.enable({apis:['setTimeout']});let contenido='',renders=0;const target={hidden:true,childElementCount:0,set innerHTML(v){contenido=v;this.childElementCount=1;renders++;},get innerHTML(){return contenido;}};
 montarDraftEnfermeria(target,{actualizado:new Date(Date.parse(aviso.fin)-1000).toISOString()});assert.equal(target.hidden,false);assert.equal(renders,1);t.mock.timers.tick(500);montarDraftEnfermeria(target,{actualizado:new Date(Date.parse(aviso.fin)-500).toISOString()});assert.equal(renders,1);t.mock.timers.tick(499);assert.equal(target.hidden,false);t.mock.timers.tick(1);assert.equal(target.hidden,true);montarDraftEnfermeria(target,{actualizado:aviso.fin});assert.equal(target.hidden,true);
});
