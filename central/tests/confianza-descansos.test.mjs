import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {database,seed,fixture} from './d1-adapter.mjs';
import {jornadaPersonal} from '../src/personal-jornadas.mjs';
import {confianzaAPI} from '../src/confianza-api.mjs';
import {formato} from '../src/confianza-print.mjs';
const DB=database(),env={DB},run=({DB},s,...args)=>DB.prepare(s).bind(...args);
DB.db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
const cut='11111111-1111-4111-8111-111111111111';
await seed(DB,fixture(),cut,true);
test('Descansos por matrícula, plaza y corte. Se respeta la edición manual',async()=>{
 await run(env,'INSERT INTO descansos_corte VALUES(?,?,?,?)',cut,'TESTADMIN','101','0111011').run();
 const j=await jornadaPersonal(env,run,'TESTADMIN',cut,'101');
 assert.deepEqual(j.payload.descansos,[0,4]);
 assert.equal(await jornadaPersonal(env,run,'TESTADMIN',cut,'102'),null);
 assert.equal(await jornadaPersonal(env,run,'TESTADMIN','otro'),null);
 await run(env,'INSERT INTO personal_jornadas(matricula,payload,version,actor,fecha) VALUES(?,?,1,?,?)','TESTADMIN','{"descansos":[5,6]}','TESTADMIN','2026-12-14').run();
 assert.deepEqual((await jornadaPersonal(env,run,'TESTADMIN')).payload.descansos,[5,6]);
});
test('Confianza B protege acceso, impresión de versión, concurrencia y eliminación lógica',async()=>{
 const user={matricula:'TESTADMIN',rol:'ADMIN',activo:true};
 const call=(path,d,role='ADMIN')=>confianzaAPI(new Request('https://example.org/api/confianza/'+path,{method:d?'POST':'GET'}),env,{session:async()=>user,account:async()=>({...user,rol:role}),cleanUser:u=>u,body:async()=>d,current:async()=>({id:cut,quincena:'2026015'}),run,json:x=>x,assert:(ok,code,msg)=>assert.ok(ok,msg)});
 await assert.rejects(call('historial',null,'TRABAJADOR'));
 const {datos}=await call('datos?m=TESTUSER&p=102');
 assert.equal(datos.firma,'DR. JUAN GILBERTO PÉREZ SOLTERO');
 assert.equal(datos.desarrollo,'MTRA. ARIADNA FABIOLA FERNANDEZ MEZA');
 const html=formato({...datos,inicio:'2026-12-01'},'CB14');
 assert.ok(html.includes('TITULAR DEL ORGANO DE OPERACIÓN DESCONCENTRADA REGIONAL EN BAJA CALIFORNIA SUR'));
 assert.ok(html.includes(datos.firma)&&html.includes(datos.desarrollo));
 const req={uuid:crypto.randomUUID(),version:0,datos:{...datos,categoria:'N51',unidad:'Prueba',tipo:'INTERINO',inicio:'2026-12-01'}};
 const first=await call('guardar',req);
 const nuevos={firma:'Titular de prueba',desarrollo:'Responsable de prueba',version:0};
 await assert.rejects(call('firmas',nuevos,'AREA_PERSONAL'));
 await assert.rejects(call('firmas',{...nuevos,firma:'  '}));
 await call('firmas',nuevos);
 await assert.rejects(call('firmas',nuevos));
 assert.equal((await call('datos?m=TESTUSER&p=102')).datos.desarrollo,nuevos.desarrollo);
 assert.equal((await call('historial'))[0].datos.firma,datos.firma);
 await assert.rejects(call('guardar',req));
 await call('CB14',first);
 await call('CB15',first);
 const next=await call('guardar',{...first,datos:{...first.datos,unidad:'Cambio'}});
 await assert.rejects(call('CB14',first));
 await call('eliminar',next);
 assert.equal((await call('historial')).length,0);
 const prints=await call('impresiones');
 assert.equal(prints.length,2);assert.equal(prints[0].datos.unidad,'Prueba');
 assert.match(formato(first.datos,'CB14'),/cb14.png/);
 assert.match(formato(first.datos,'CB15'),/NOMBRAMIENTO INTERINO/);
});

test('CB-14 usa la raíz de la unidad, conserva el departamento y aplica correcciones compartidas por clave',async()=>{
 const user={matricula:'TESTADMIN',rol:'ADMIN',activo:true};
 const call=(path,d,role='ADMIN')=>confianzaAPI(new Request('https://example.org/api/confianza/'+path,{method:d?'POST':'GET'}),env,{session:async()=>user,account:async()=>({...user,rol:role}),cleanUser:u=>u,body:async()=>d,current:async()=>({id:cut,quincena:'2026015'}),run,json:x=>x,assert:(ok,code,msg)=>assert.ok(ok,msg)});
 for(const [plaza,departamento,departamento_nombre] of [['101','03HF260000','HOSPITAL GENERAL DE SUBZONA C/MF 26'],['102','03HF261100','DEPARTAMENTO DE CONSERVACION']]){
  await run(env,"UPDATE plazas SET departamento=?,json=json_set(json,'$.departamento',?,'$.departamento_nombre',?) WHERE corte=? AND plaza=?",departamento,departamento,departamento_nombre,cut,plaza).run();
 }
 const ficha=async()=> (await call('datos?m=TESTUSER&p=102')).datos;
 const d=await ficha();
 assert.equal(d.unidad,'HOSPITAL GENERAL DE SUBZONA MF 26');
 assert.equal(d.descripcion,'DEPARTAMENTO DE CONSERVACION');
 assert.equal((await call('plazas?p=102'))[0].unidad,d.unidad);
 const cambio={corte:cut,clave:'03HF26',nombre:'Hospital de prueba',version:0};
 await assert.rejects(call('unidades',cambio,'AREA_PERSONAL'));
 await call('unidades',cambio);
 await assert.rejects(call('unidades',cambio));
 assert.equal((await ficha()).unidad,cambio.nombre);
 assert.equal((await call('plazas?p=101'))[0].unidad,cambio.nombre);
 await call('unidades',{...cambio,version:1,nombre:d.unidad});
 assert.equal((await ficha()).unidad,d.unidad);
});

test('CB-14 distingue procedencia de la plaza y tipo del nuevo nombramiento',()=>{
 for(const [procedencia,marcas] of [['Interina',[95,235]],['Definitiva',[95,176]],['Base',[312]],['Otra',[384]]]){
  const html=formato({inicio:'2027-01-01',tipo:'INTERINO',procedencia},'CB14');
  const casillas=[95,176,235,312,384].filter(x=>html.includes(`left:${100*x/657}%;top:${100*594/850}%`));
  assert.deepEqual(casillas,marcas);
 }
});
