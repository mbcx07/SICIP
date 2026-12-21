import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import worker from '../src/worker.mjs';import {database,seed,fixture,firestoreMock} from './d1-adapter.mjs';import {consultaFTS} from '../src/normativas-api.mjs';
const rawFetch=globalThis.fetch;globalThis.fetch=firestoreMock(rawFetch,['inicio','tramites.seguimiento','solicitudes.pases','personal.normativas']);const DB=database();DB.db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));await seed(DB,fixture(),'11111111-1111-4111-8111-111111111111',true);const env={DB,ASSETS:{fetch:()=>new Response('asset')}};const pdf='%PDF-1.4\nDocumento sintetico de pruebas\n%%EOF';
for(const [id,privado,title] of [['circular273-test',0,'Vacaciones Estatuto 2027'],['excel-datos-test',1,'Base histórica con datos personales']]){await DB.prepare('INSERT INTO normativa_documentos VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,?)').bind(id,'C273',title,'archivo.pdf','application/pdf',pdf.length,id,7,'Estatuto','2027',privado,0,'2026-10-23').run();await DB.prepare('INSERT INTO normativa_archivos VALUES(?,0,?,?)').bind(id,btoa(pdf),pdf.length).run();await DB.prepare('INSERT INTO normativa_indice(documento,pagina,texto) VALUES(?,?,?)').bind(id,7,'A partir del sexto año de servicio, la marca 0 no podrá ser otorgada. Las marcas 2 y 3 deben ser fraccionadas.').run();}
let admin,own;
async function call(path,cookie=admin,extra={}){return worker.fetch(new Request('https://sicip.test'+path,{headers:{...(cookie?{Cookie:cookie}:{}),...extra}}),env,{});}
async function login(mat){const r=await worker.fetch(new Request('https://sicip.test/api/login',{method:'POST',headers:{Origin:'https://sicip.test','Content-Type':'application/json'},body:JSON.stringify({matricula:mat,password:'PruebaSegura123!'})}),env,{});return r.headers.get('set-cookie').split(';')[0];}
test('índice y originales requieren sesión; Excel sólo administración',async()=>{admin=await login('TESTADMIN');own=await login('TESTUSER');assert.equal((await call('/api/normativas','')).status,401);assert.equal((await(await call('/api/normativas',admin)).json()).documentos.length,2);assert.equal((await(await call('/api/normativas',own)).json()).documentos.length,1);assert.equal((await call('/api/normativas/excel-datos-test/archivo',own)).status,404);});
test('pregunta devuelve pasaje con documento, ámbito y página sin inventar respuesta',async()=>{const r=await call('/api/normativas/buscar?q='+encodeURIComponent('¿Qué marca puedo usar desde sexto año en Estatuto?'),own);const d=await r.json();assert.equal(r.status,200);assert.equal(d.resultados.length,1);assert.match(d.resultados[0].cita,/marca 0/);assert.equal(d.resultados[0].pagina,7);assert.match(d.resultados[0].url,/#page=7$/);const empty=await(await call('/api/normativas/buscar?q=meteorito')).json();assert.equal(empty.resultados.length,0);assert.match(empty.respuesta,/No encontré/);});
test('consulta FTS ignora operadores inyectados y acota longitud',async()=>{assert.equal(consultaFTS('" OR 1=1; DROP TABLE sesiones; --').match.includes(';'),false);assert.equal((await call('/api/normativas/buscar?q='+('x'.repeat(601)))).status,400);assert.equal((await call('/api/normativas/buscar?q=??')).status,400);});
test('PDF original y rangos mantienen bytes exactos y sesión',async()=>{const full=await call('/api/normativas/circular273-test/archivo');assert.equal(await full.text(),pdf);const partial=await call('/api/normativas/circular273-test/archivo',own,{Range:'bytes=0-7'});assert.equal(partial.status,206);assert.equal(await partial.text(),pdf.slice(0,8));assert.match(partial.headers.get('content-range'),/^bytes 0-7/);assert.equal((await call('/api/normativas/circular273-test/archivo',own,{Range:'bytes=9999-'})).status,416);});

test('Normativas excluye Excel y texto del catálogo, búsqueda y descarga incluso para administración',async()=>{for(const [id,mime]of [['spreadsheet-test','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],['text-only-test','text/plain']]){await DB.prepare('INSERT INTO normativa_documentos VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,?)').bind(id,'REF','Archivo no PDF','archivo.xlsx',mime,1,id,1,'Referencia','2026',0,0,'2026-11-13').run();await DB.prepare('INSERT INTO normativa_indice(documento,pagina,texto) VALUES(?,?,?)').bind(id,1,'vacaciones sexto año marca').run();}const list=await(await call('/api/normativas')).json();assert.ok(list.documentos.every(d=>d.mime==='application/pdf'));const found=await(await call('/api/normativas/buscar?q=vacaciones')).json();assert.ok(found.resultados.every(r=>!['spreadsheet-test','text-only-test'].includes(r.documento)));assert.equal((await call('/api/normativas/spreadsheet-test/archivo')).status,404);});
test('Nivelación permite únicamente el PDF de referencia y admite lectura parcial',async()=>{
 const {MANUAL_NIVELACION}=await import('../src/accesos.mjs')
 const id=MANUAL_NIVELACION.split('/')[3]
 await DB.prepare('INSERT INTO normativa_documentos VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,?)').bind(id,'1A74-003-037','Nivelación','manual.pdf','application/pdf',pdf.length,id,18,'IMSS','2026',0,0,'2026-10-23').run()
 await DB.prepare('INSERT INTO normativa_archivos VALUES(?,0,?,?)').bind(id,btoa(pdf),pdf.length).run()
 const old=globalThis.fetch
 try{
  for(const permiso of ['personal.herramientas.nivelacion','herramientas.nivelacion','solicitudes.pases']){
   globalThis.fetch=firestoreMock(rawFetch,['inicio',permiso])
   const cookie=await login('TESTUSER')
   const r=await call(MANUAL_NIVELACION,cookie,{Range:'bytes=0-4'})
   if(permiso==='solicitudes.pases')assert.equal(r.status,403)
   else{
    assert.equal(r.status,206)
    assert.equal(await r.text(),'%PDF-')
    assert.equal(await (await call(MANUAL_NIVELACION,cookie)).text(),pdf)
   }
   assert.equal((await call('/api/normativas',cookie)).status,403)
   assert.equal((await call('/api/normativas/circular273-test/archivo',cookie)).status,403)
  }
 }finally{globalThis.fetch=old}
})
