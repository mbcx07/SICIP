import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';
import worker from '../src/worker.mjs';import{database,seed,fixture,firestoreMock}from'./d1-adapter.mjs';import{buildPlan,check,catalog}from'../src/contratacion-domain.mjs';
const original=globalThis.fetch;globalThis.fetch=firestoreMock((url,opts)=>String(url).endsWith(':runQuery')?Promise.resolve(Response.json([])):original(url,opts));const DB=database();DB.db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));const cut='11111111-1111-4111-8111-111111111111';const f=fixture();f.quincena='2026013';f.personas[1].puesto_padron='21210080';Object.assign(f.plazas[0],{horario_codigo:'0104',tipo_plaza_codigo:'11',puesto:'21210080',tipo_contratacion_codigo:'2'});
Object.assign(f.plazas[1],{horario_codigo:'0104',puesto:'20360280',tipo_contratacion_codigo:'3'});
for(const matricula of ['PRIMERO','VACANTE','RESERVA','SEGUNDA','ORDEN']){
 f.personas.push({...f.personas[1],matricula,puesto_padron:matricula==='VACANTE'?'20360280':'21210080'})
 f.counts.personas++
}
f.personas.push({matricula:'TESTBASE',nombre:'Base de prueba',puesto_padron:'20530080',tipo_contratacion_codigo:'2'});f.counts.personas++;
for(const [i,matricula] of ['TESTBASE','TURNO','PROGRAMA'].entries()){
 if(i){f.personas.push({...f.personas[1],matricula,tipo_contratacion_codigo:'2',tipo_contratacion_clave:'02'});f.counts.personas++}
 f.plazas.push({plaza_id:'90'+i,ocupante_matricula:matricula,horario:'14:00 A 22:00',puesto:'21210080',tipo_contratacion_codigo:'2'})
 f.counts.plazas++;f.counts.ocupadas++
}
f.plazas.push({plaza_id:'103',ocupante_matricula:'TESTADMIN',titular_matricula:'TESTADMIN',tipo_plaza_codigo:'14'});f.counts.plazas++;await seed(DB,f,cut,true);const env={DB,ASSETS:{fetch:()=>new Response('asset')}};let admin,jefe,trabajador,record;
async function call(path,method='GET',data,cookie=admin){return worker.fetch(new Request('https://sicip.test'+path,{method,headers:{Origin:'https://sicip.test',...(cookie?{Cookie:cookie}:{}),'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})}),env,{});}
const payload=()=>({validado:true,tipo:'CONTRATO',motivo:'VACACIONES',titular:'TESTADMIN',suplente:'TESTUSER',plaza:'101',inicio:'2026-07-01',fin:'2026-07-15',unidad:'Unidad de prueba',servicio:'Servicio de prueba',jefe:'Jefe de prueba',firmante_jefe:'TESTADMIN',firmante_dependencia:'TESTUSER',horario_codigo:'104',horario:'06:00 a 14:00',horas_dia:8,descansos_titular:[0,6],descansos_suplente:[0,6],descansos_confirmados:true});
test('catálogos recuperados del XLSM y calendario inclusivo, sin errores por zona horaria',()=>{assert.equal(catalog.motivos.length,17);assert.equal(catalog.horarios.length,263);assert.equal(catalog.horarios.find(h=>h.codigo==='104').minutos,480);const p=buildPlan(payload());assert.equal(p.dias.length,15);assert.equal(p.jornadas,11);assert.equal(p.total_horas,88);const leap=buildPlan({...payload(),inicio:'2024-02-28',fin:'2024-03-01',descansos_suplente:[]});assert.equal(leap.jornadas,3);assert.equal(buildPlan({...payload(),inicio:'2026-02-30'}).dias.length,0);});
test('6to y 7mo, horas explícitas y descansos extraordinarios se conservan',()=>{const r=buildPlan({...payload(),motivo:'6TO_Y_7MO',descansos_suplente:[]});assert.equal(r.jornadas,4);assert.equal(r.total_horas,32);const result=check({...payload(),tipo:'TIEMPO_EXTRA',dias_seleccionados:['2026-07-04']});assert.equal(result.plan.jornadas,1);assert.ok(result.warnings.some(w=>w.includes('descanso del suplente')));assert.ok(check({...payload(),fin:'2026-06-30'}).errors.length);assert.ok(check({...payload(),horas_dia:9}).errors.length);});
test('sesión y roles: trabajador no puede gestionar coberturas',async()=>{assert.equal((await call('/api/contratacion','GET',null,'')).status,401);for(const [id,name]of [['TESTADMIN','admin'],['TESTJEFE','jefe'],['TESTUSER','trabajador']]){const r=await call('/api/login','POST',{matricula:id,password:'PruebaSegura123!'},'');assert.equal(r.status,200);const cookie=r.headers.get('set-cookie').split(';')[0];if(name==='admin')admin=cookie;else if(name==='jefe')jefe=cookie;else trabajador=cookie;}assert.equal((await call('/api/contratacion','GET',null,trabajador)).status,403);});
test('borrador incompleto recuperable, duplicados idempotentes y datos de corte congelados',async()=>{const key=crypto.randomUUID();const r=await call('/api/contratacion','POST',{request_key:key,corte:cut,payload:{}},jefe);assert.equal(r.status,201);record=await r.json();assert.equal(record.estado,'BORRADOR');assert.equal((await call('/api/contratacion/'+record.uuid+'/accion','POST',{version:record.version,accion:'ENVIAR'},jefe)).status,400);const repeated=await(await call('/api/contratacion','POST',{request_key:key,corte:cut,payload:{}},jefe)).json();assert.equal(repeated.uuid,record.uuid);assert.equal((await call('/api/contratacion','POST',{request_key:key,corte:cut,payload:{}})).status,403);
 const saved=await call('/api/contratacion/'+record.uuid,'PUT',{version:record.version,payload:{...payload(),suplente:'PRIMERO',snapshot:{titular:{nombre:'FALSO'}}}},jefe);assert.equal(saved.status,200);record=await saved.json();assert.equal(record.snapshot.titular.nombre,'Administración de prueba');assert.ok(!record.snapshot.titular.privado);assert.equal(record.quincena,'2026013');assert.equal(record.plan.total_horas,88);});
test('plaza sin presupuesto, identidad falsa, ocupante incorrecto y concurrencia se rechazan',async()=>{for(const changes of [{plaza:'103'},{suplente:'MISSING'},{titular:'TESTUSER'}]){assert.equal((await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),corte:cut,payload:{...payload(),...changes}},jefe)).status,400);}const r=await call('/api/contratacion/'+record.uuid,'PUT',{version:1,payload:payload()},jefe);assert.equal(r.status,409);});
test('envío y revisión: jefe no se autoautoriza; versión y autorización se auditan',async()=>{let r=await call('/api/contratacion/'+record.uuid+'/accion','POST',{version:record.version,accion:'ENVIAR'},jefe);assert.equal(r.status,200);record=await r.json();assert.equal(record.estado,'ENVIADA');assert.equal((await call('/api/contratacion/'+record.uuid,'PUT',{version:record.version,payload:payload()},jefe)).status,409);assert.equal((await call('/api/contratacion/'+record.uuid+'/accion','POST',{version:record.version,accion:'AUTORIZAR'},jefe)).status,403);r=await call('/api/contratacion/'+record.uuid+'/accion','POST',{version:record.version,accion:'AUTORIZAR'});assert.equal(r.status,200);record=await r.json();assert.equal(record.estado,'AUTORIZADA');assert.equal((await call('/api/contratacion/'+record.uuid+'/accion','POST',{version:record.version,accion:'CANCELAR',comentario:'Prueba'},jefe)).status,403);const events=await(await call('/api/contratacion/'+record.uuid+'/eventos')).json();assert.deepEqual(events.map(e=>e.accion),['CREAR','GUARDAR','ENVIAR','AUTORIZAR']);});
test('bandeja y exportación fuente: jefe sólo ve sus solicitudes, y la vuelta no elimina historial',async()=>{const r=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),corte:cut,payload:payload()});assert.equal(r.status,201);const own=(await(await call('/api/contratacion','GET',null,jefe)).json()).solicitudes;assert.equal(own.length,1);const all=(await(await call('/api/contratacion')).json()).solicitudes;assert.equal(all.length,2);const adminRecord=all.find(r=>r.creator==='TESTADMIN');assert.equal((await call('/api/contratacion/'+adminRecord.uuid,'GET',null,jefe)).status,404);assert.equal(DB.db.prepare('SELECT COUNT(*) n FROM contratacion_events').get().n,5);});

test('cuatro tipos comparten calendario y plaza vacante conserva la falta de ocupante',async()=>{for(const tipo of ['TIEMPO_EXTRA','NIVELACION','GUARDIA_FESTIVA']){let r=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),corte:cut,payload:{...payload(),tipo,...(tipo==='TIEMPO_EXTRA'?{horas_dia:1,suplente:'TURNO'}:tipo==='NIVELACION'?{suplente:'TESTBASE',nivelacion:{dias:8,antiguedad:8,crm:'NO',titular_61:'NO',suplente_61:'NO',turno:'MV'}}:{motivo:'GUARDIA_FESTIVA'})}});assert.equal(r.status,201);let record=await r.json();r=await call('/api/contratacion/'+record.uuid+'/accion','POST',{version:record.version,accion:'ENVIAR'});assert.equal(r.status,200,await r.clone().text());record=await r.json();assert.equal(record.payload.tipo,tipo);assert.equal(record.plan.total_horas,tipo==='TIEMPO_EXTRA'?11:tipo==='NIVELACION'?64:88);}
 const r=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),corte:cut,payload:{...payload(),suplente:'VACANTE',plaza:'102',titular:'',motivo:'PLAZA_VACANTE'}});assert.equal(r.status,201);const record=await r.json();assert.equal(record.snapshot.titular,null);assert.equal((await call('/api/contratacion/'+record.uuid+'/accion','POST',{version:record.version,accion:'ENVIAR'})).status,200);
 assert.equal((await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),corte:cut,payload:{...payload(),descansos_suplente:[7]}})).status,400);
 const h=catalog.horarios.find(h=>h.minutos%60===40);assert.ok(h);assert.ok(!check({...payload(),horario_codigo:h.codigo,horas_dia:Math.round(h.minutos/60*100)/100}).errors.some(e=>e.includes('superan')));
});

test('quincena por fecha: conserva cortes históricos y rechaza bases ausentes',async()=>{
 const previous=fixture();previous.quincena='2025013';previous.personas[1].puesto_padron='CAT1';previous.personas[1].nombre='Nombre histórico';const old='22222222-2222-4222-8222-222222222222';await seed(DB,previous,old,false);
 let r=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),corte:cut,payload:{...payload(),inicio:'2025-07-01',fin:'2025-07-15'}});assert.equal(r.status,201);let saved=await r.json();assert.equal(saved.corte,old);assert.equal(saved.snapshot.suplente.nombre,'Nombre histórico');
 r=await call('/api/contratacion/'+saved.uuid,'PUT',{version:saved.version,payload:payload()});assert.equal(r.status,200);saved=await r.json();assert.equal(saved.corte,cut);assert.equal(saved.snapshot.suplente.nombre,'Trabajador de prueba');
 assert.equal((await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:{...payload(),inicio:'2024-07-01',fin:'2024-07-15'}})).status,409);
 const cuts=await(await call('/api/contratacion/cortes','GET',null,jefe)).json();assert.ok(cuts.some(c=>c.id===old));
});

test('catálogo administrativo: categorías y presupuesto son exigidos al enviar, con reserva y liberación atómicas',async()=>{
 const config={quincena:'2026013',unidad:'Unidad de prueba',nombre:'Jornada de prueba',categorias:['21210080'],horas:8,tarifa_centavos:1000,presupuesto_centavos:1264465,estado:'AUTORIZADA'};
 assert.equal((await call('/api/contratacion/jornadas','POST',config,jefe)).status,403);
 const created=await call('/api/contratacion/jornadas','POST',config);assert.equal(created.status,200);const j=await created.json();
 const draft=async extra=>{const r=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:{...payload(),motivo:'JORNADA_AUTORIZADA',jornada_id:j.id,...extra}},jefe);assert.equal(r.status,201);return r.json();};
 const a=await draft({}),b=await draft({suplente:'RESERVA'});let r=await call('/api/contratacion/'+a.uuid+'/accion','POST',{version:a.version,accion:'ENVIAR'},jefe);assert.equal(r.status,200);const sent=await r.json();
 const balance=async()=>((await(await call('/api/contratacion/jornadas?quincena=2026013')).json()).find(x=>x.id===j.id));assert.equal((await balance()).disponible,0);
 r=await call('/api/contratacion/'+b.uuid+'/accion','POST',{version:b.version,accion:'ENVIAR'},jefe);assert.equal(r.status,409);assert.equal((await(await call('/api/contratacion/'+b.uuid)).json()).estado,'BORRADOR');assert.equal(DB.db.prepare('SELECT COUNT(*) n FROM contratacion_events WHERE solicitud=? AND accion=?').get(b.uuid,'ENVIAR').n,0);
 assert.equal((await call('/api/contratacion/jornadas','POST',{...config,id:j.id,version:1,presupuesto_centavos:1})).status,409);
 r=await call('/api/contratacion/'+sent.uuid+'/accion','POST',{version:sent.version,accion:'DEVOLVER',comentario:'Corregir'});assert.equal(r.status,200);assert.equal((await balance()).disponible,1264465);
 const prefs=await(await call('/api/contratacion/firmantes?trabajador=TESTUSER','GET',null,jefe)).json();assert.equal(prefs.jefe,'TESTADMIN');assert.equal(prefs.dependencia,'TESTUSER');
 assert.equal((await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:{...payload(),jornada_id:j.id,unidad:'Otra'}})).status,400);
 const wrong=await call('/api/contratacion/jornadas','POST',{...config,categorias:['NO-PERMITIDA']});const wrongId=(await wrong.json()).id;assert.equal((await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:{...payload(),jornada_id:wrongId}})).status,400);
 assert.equal((await call('/api/contratacion/'+b.uuid+'/accion','POST',{version:b.version,accion:'ENVIAR'},jefe)).status,200);
});

test('tabulador por quincena: sólo administración publica, conserva versiones y no cae en otra quincena',async()=>{
 const data={quincena:'2026013',nombre:'Tabulador prueba',datos:[{puesto:'CAT1',sueldo_nuevo:200,c011:100}]};assert.equal((await call('/api/contratacion/tabuladores','POST',data,jefe)).status,403);assert.equal((await call('/api/contratacion/tabuladores','POST',data)).status,201);const first=await(await call('/api/contratacion/tabulador?quincena=2026013','GET',null,jefe)).json();assert.equal(first.datos[0].sueldo_nuevo,200);
 assert.equal((await call('/api/contratacion/tabulador?quincena=2026014')).status,404);assert.equal((await call('/api/contratacion/tabuladores','POST',{...data,datos:[...data.datos,...data.datos]})).status,400);assert.equal((await call('/api/contratacion/tabuladores','POST',{...data,datos:[{puesto:'CAT1',c011:-1}]})).status,400);
 assert.equal((await call('/api/contratacion/tabuladores','POST',{...data,nombre:'Corrección',datos:[{puesto:'CAT1',sueldo_nuevo:300}]})).status,201);const latest=await(await call('/api/contratacion/tabulador?quincena=2026013')).json();assert.notEqual(latest.hash,first.hash);assert.equal(latest.datos[0].sueldo_nuevo,300);assert.equal((await(await call('/api/contratacion/tabuladores?quincena=2026013')).json()).length,2);
});

test('captura sin calendario reproduce el conteo de Excel y su ciclo acumulado',()=>{
 const normal=buildPlan({...payload(),metodo_jornadas:'EXCEL'});assert.equal(normal.jornadas,15);assert.equal(normal.total_horas,120);
 const night=catalog.horarios.find(h=>h.ciclo_dias===2);assert.ok(night);const p=buildPlan({...payload(),metodo_jornadas:'EXCEL',horario_codigo:night.codigo,horas_dia:10});assert.equal(p.jornadas,7.5);assert.equal(p.total_horas,75);
});

test('las jornadas de la misma unidad comparten presupuesto y el ajuste no puede bajar del comprometido',async()=>{
 const d={quincena:'2026013',unidad:'Unidad de prueba',nombre:'Segunda jornada, mismo fondo',categorias:['21210080'],horas:8,tarifa_centavos:1000,presupuesto_centavos:1264465,estado:'AUTORIZADA'};const created=await call('/api/contratacion/jornadas','POST',d);assert.equal(created.status,200);const j=await created.json();const rows=await(await call('/api/contratacion/jornadas?quincena=2026013')).json();assert.equal(rows.find(x=>x.id===j.id).disponible,0);
 const r=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:{...payload(),suplente:'SEGUNDA',jornada_id:j.id}});assert.equal(r.status,201);const rec=await r.json();assert.equal((await call('/api/contratacion/'+rec.uuid+'/accion','POST',{version:1,accion:'ENVIAR'})).status,409);
 let pools=await(await call('/api/contratacion/presupuestos')).json();const pool=pools.find(x=>x.quincena===d.quincena&&x.unidad===d.unidad);assert.equal(pool.comprometido,1264465);assert.equal((await call('/api/contratacion/presupuestos','POST',{...d,centavos:1,version:pool.version})).status,409);assert.equal((await call('/api/contratacion/presupuestos','POST',{...d,centavos:2528930,version:pool.version})).status,200);assert.equal((await call('/api/contratacion/presupuestos','POST',{...d,centavos:2528930,version:pool.version})).status,409);assert.equal((await call('/api/contratacion/'+rec.uuid+'/accion','POST',{version:1,accion:'ENVIAR'})).status,200);
});

test('contrato respeta escalafón, confianza, presupuesto y cierre de quincena',()=>{
 const base={tipo_contratacion_codigo:2,puesto:'21210080',ocupante_matricula:'TESTADMIN'}
 const errores=(z,d={})=>check({...payload(),...d},{plaza:{...base,...z}}).errors
 for(const puesto of ['20210080','21210080'])assert.deepEqual(errores({puesto}),[])
 for(const puesto of ['22210080','23210080','12035080',''])assert.ok(errores({puesto}).length)
 for(const tipo_plaza_codigo of ['14','17'])assert.ok(errores({tipo_plaza_codigo}).length)
 assert.ok(errores({tipo_contratacion_codigo:1}).length)
 assert.ok(errores({},{fin:'2026-07-16'}).length)
 assert.ok(errores({},{inicio:'2026-07-31',fin:'2026-08-01'}).length)
 assert.equal(errores({},{inicio:'2028-02-16',fin:'2028-02-29'}).length,0)
 assert.ok(check({...payload(),tipo:'NIVELACION'},{suplente:{tipo_contratacion_codigo:8}}).errors.length)
})
test('horas de toda la quincena, excepciones justificadas, edición y recepción',async()=>{
 const create=async d=>{
  const r=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:{...payload(),tipo:'TIEMPO_EXTRA',suplente:'TESTBASE',fin:'2026-07-02',horas_dia:5,...d}})
  assert.equal(r.status,201);return r.json()
 }
 const action=(r,accion)=>call('/api/contratacion/'+r.uuid+'/accion','POST',{version:r.version,accion})
 const previo=await create({horas_dia:0.01})
 const a=await create({}),sent=await (await action(a,'ENVIAR')).json()
 assert.equal(sent.estado,'ENVIADA')
 assert.equal((await action(await create({horas_dia:4.75}),'ENVIAR')).status,200)
 assert.equal((await action(previo,'ENVIAR')).status,400)
 for(const d of [{excepcion:'ART24'},{excepcion:'ART25'},{motivo:'TRASLADO'}]){
  assert.equal((await action(await create(d),'ENVIAR')).status,400)
  assert.equal((await action(await create({...d,observaciones_extra:'Prueba justificada'}),'ENVIAR')).status,200)
 }
 const reopened=await(await action(sent,'REABRIR')).json()
 assert.equal(reopened.estado,'BORRADOR')
 const resend=await(await action(reopened,'ENVIAR')).json()
 assert.equal(resend.folio,sent.folio)
 DB.db.prepare("INSERT INTO contratacion_events VALUES(?,?,'TESTADMIN','RECIBIR','hoy','{}')").run(crypto.randomUUID(),sent.uuid)
 assert.equal((await action(resend,'REABRIR')).status,409)
})
test('guardia no festiva exige TC 1 y clasificación Otros Médicos en plaza ocupada',async()=>{
 const params=new URLSearchParams({rol:'suplente',matricula:'TESTBASE',tipo:'GUARDIA_FESTIVA',motivo:'GUARDIA_NO_FESTIVA',corte:cut,inicio:'2026-07-01',fin:'2026-07-01'})
 const info=async()=> (await call('/api/contratacion/consulta?'+params)).json()
 assert.equal((await info()).directivo,false)
 DB.db.prepare('INSERT INTO plazas VALUES(?,?,?,?,?,?,?)').run(cut,'789','TESTBASE',null,'12345678','DEP',JSON.stringify({horario:'14:00 A 22:00',tipo_contratacion_codigo:'1',clasificacion:'OTROS MÉDICOS'}))
 assert.equal((await info()).directivo,true)
})
test('prelación de Bolsa se valida en servidor incluso al modificar la confirmación',async()=>{
 const r=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:{...payload(),suplente:'ORDEN'}})
 const b=await r.json()
 DB.db.prepare("INSERT INTO settings VALUES('cobertura_reglas',?)").run(JSON.stringify({bolsa:{DEP1:{21210080:['TESTBASE','ORDEN']}}}))
 const send=x=>call('/api/contratacion/'+b.uuid+'/accion','POST',{version:x.version,accion:'ENVIAR'})
 assert.equal((await send(b)).status,400)
 const edit=await call('/api/contratacion/'+b.uuid,'PUT',{version:b.version,payload:{...payload(),suplente:'ORDEN',motivo_prioridad:'REPORTADO',precedentes:'TESTBASE'}})
 const edited=await edit.json()
 assert.equal(edited.payload.motivo_prioridad,'REPORTADO')
 const horario=await call('/api/contratacion/'+b.uuid,'PUT',{version:edited.version,payload:{...edited.payload,motivo_prioridad:'HORARIO'}})
 const updated=await horario.json()
 assert.equal(updated.payload.reportado,false)
 assert.equal((await send(updated)).status,200)
 const detalle=DB.db.prepare("SELECT detalle FROM contratacion_events WHERE solicitud=? AND accion='ENVIAR'").get(b.uuid)
 assert.deepEqual(JSON.parse(detalle.detalle).prioridad,{motivo:'HORARIO',matriculas:['TESTBASE']})
})
test('programa especial sin titular, límite autorizado de 40 h y saldo propio por unidad',async()=>{
 DB.db.prepare("UPDATE personas SET json=json_set(json,'$.puesto_padron','21210080') WHERE corte=? AND matricula='TESTUSER'").run(cut)
 const config={quincena:'2026013',unidad:'Unidad de estrategia',nombre:'Estrategia',categorias:['21210080'],horas:8,tarifa_centavos:1000,presupuesto_centavos:500000,estado:'AUTORIZADA'}
 const j=await(await call('/api/contratacion/jornadas','POST',config)).json()
 DB.db.prepare("UPDATE settings SET value=? WHERE key='cobertura_reglas'").run(JSON.stringify({estrategias:{[j.id]:40},programas:{[j.id]:{clave:'P1',centavos:356854}}}))
 async function send(fin){
  const r=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:{...payload(),tipo:'TIEMPO_EXTRA',suplente:'PROGRAMA',motivo:'JORNADA_AUTORIZADA',plaza:'',titular:'',unidad:config.unidad,jornada_id:j.id,fin}})
  assert.equal(r.status,201)
  const a=await r.json()
  return call('/api/contratacion/'+a.uuid+'/accion','POST',{version:a.version,accion:'ENVIAR'})
 }
 assert.equal((await send('2026-07-02')).status,200)
 assert.equal((await send('2026-07-01')).status,409)
 const row=(await(await call('/api/contratacion/jornadas?quincena=2026013')).json()).find(x=>x.id===j.id)
 assert.equal(row.disponible,0)
})
test('titular muestra el mes, suplente solo los documentos que se cruzan con el periodo',async()=>{
 const insert=DB.db.prepare("INSERT INTO recepcion_documentos(id,matricula,nombre,tipo,categoria,inicio,fin,dias,recibido_por,recibido_nombre,fecha,custodio) VALUES(?,'TESTBASE','Base','Licencia','Licencia',?,?,3,'TESTADMIN','Prueba','2026-06-30','TESTADMIN')")
 insert.run('junio','2026-06-29','2026-07-01')
 insert.run('julio','2026-07-16','2026-07-18')
 insert.run('agosto','2026-08-01','2026-08-03')
 const consulta=async rol=>(await(await call('/api/contratacion/consulta?'+new URLSearchParams({rol,matricula:'TESTBASE',tipo:'NIVELACION',corte:cut,inicio:'2026-07-01',fin:'2026-07-03'}))).json()).ausencias.map(x=>x.inicio)
 assert.deepEqual(await consulta('titular'),['2026-06-29','2026-07-16'])
 assert.deepEqual(await consulta('suplente'),['2026-06-29'])
})

import {costoCobertura} from '../src/cobertura-costos.mjs'
test('contrato hereda descansos y prorratea AI sin redondear antes de tiempo',async()=>{
 const d={...payload(),horario_codigo:'731',horario:'Modificado',horas_dia:2,descansos_suplente:[2],metodo_jornadas:'EXCEL'}
 const res=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:d})
 const saved=await res.json()
 assert.deepEqual(saved.payload.descansos_suplente,[0,6])
 assert.equal(saved.payload.horario,'6.00  A 14.00')
 assert.equal(saved.payload.horario_codigo,'104')
 assert.equal(saved.payload.horas_dia,8)
 assert.equal(saved.snapshot.costo.importe_centavos,1724270)
 assert.equal(costoCobertura(d,{jornadas:8},{plaza:{puesto:'21210080'}}).importe_centavos,919611)
 assert.deepEqual(check({...d,tipo:'NIVELACION'}).data.descansos_suplente,[2])
 assert.deepEqual(check({...d,motivo:'PLAZA_VACANTE',titular:''}).data.descansos_suplente,[0,6])
})
test('tiempo extra usa AG del puesto de quien cubre, sin reutilizar la tarifa de la plaza',()=>{
 const ctx={plaza:{puesto:'21210080'},suplente:{puesto_padron:'20360180'}}
 const d={tipo:'TIEMPO_EXTRA'}
 assert.equal(costoCobertura(d,{total_horas:16},ctx).importe_centavos,696640)
 assert.equal(costoCobertura(d,{total_horas:8},{suplente:{puesto_padron:'DESCONOCIDO'}}),null)
})

test('Bolsa por quincena, zona y especialidad: interinas y plazas vigentes no se pueden omitir con el aviso',async()=>{
 const {criterios}=await import('../src/cobertura-consulta.mjs')
 const db=(sql,...params)=>DB.prepare(sql).bind(...params)
 const grupo=[['INTERINA','02'],['DISPONIBLE','08'],['OCUPADA','08'],['ELEGIDA','08']]
 DB.db.prepare('INSERT INTO settings VALUES(?,?)').run('bolsa08:2026024',JSON.stringify({fecha:'2026-12-16',diasLaborados:{ELEGIDA:0,DISPONIBLE:1},grupos:{'3:203601:16':grupo}}))
 DB.db.prepare('INSERT INTO plazas VALUES(?,?,?,?,?,?,?)').run(cut,'987','OCUPADA',null,'20360180','DEP',JSON.stringify({fecha_inicio:'2026-12-01',fecha_termino:'2026-12-18'}))
 const z={localidad:'LA PAZ',puesto:'20360180',area_responsabilidad:'216',tipo_contratacion_codigo:'2'}
 const d={...payload(),corte:cut,inicio:'2026-12-16',fin:'2026-12-20',motivo_prioridad:'REPORTADO',precedentes:'DISPONIBLE'}
 const info=(suplente,plaza=z,extra={})=>criterios(db,{...d,suplente,...extra},plaza,{matricula:suplente,puesto_padron:plaza.puesto})
 const r=await info('ELEGIDA')
 assert.equal(r.primerContrato,true)
 assert.equal((await info('DISPONIBLE')).primerContrato,false)
 assert.equal((await info('OCUPADA')).primerContrato,false)
 assert.deepEqual(r.pendientes,['DISPONIBLE'])
 assert.equal(r.lista.length,4)
 assert.deepEqual(r.lista.map(x=>x.tc),['02','08','08','08'])
 for(const mat of ['INTERINA','OCUPADA']){
  const rules=await info(mat)
  assert.match(rules.bloqueo,/vigente/)
  assert.ok(check({...d,suplente:mat},{...rules,plaza:z}).errors.includes(rules.bloqueo))
 }
 assert.equal((await info('OCUPADA',z,{inicio:'2026-12-19'})).bloqueo,'')
 assert.match((await info('ELEGIDA',{...z,area_responsabilidad:'221'})).bloqueo,/zona/)
 assert.match((await info('OTRO')).bloqueo,/no figura/)
 assert.equal((await info('INTERINA',z,{tipo:'NIVELACION'})).bloqueo,undefined)
 assert.equal((await info('INTERINA',z,{inicio:'2026-12-01',fin:'2026-12-15'})).bloqueo,undefined)
})

test('anexo 1 respeta dirección y separación de los cuadros',async()=>{
 const {compatibles}=await import('../src/categorias-afines.mjs')
 for(const [a,b] of [['205000','218200'],['212101','202101'],['207300','203601'],['203601','203604'],['210400','207803'],['203200','215600'],['201000','201000']])assert.ok(compatibles(a,b))
 for(const [a,b] of [['218200','205000'],['207803','210400'],['203604','203601'],['207300','203604'],['210400','215600'],['203200','202100']])assert.equal(compatibles(a,b),false)
})
test('afinidad requiere reportar toda la lista original disponible y respeta el orden de la afín',async()=>{
 const {criterios}=await import('../src/cobertura-consulta.mjs')
 const db=(sql,...params)=>DB.prepare(sql).bind(...params)
 const grupos={'3:212100':[['ORIGINAL','08'],['INTERINA','02'],['PRIMERO','08']],'3:202100':[['ANTES','08'],['AFIN','08']],'3:203200':[['OTRO','08']]}
 DB.db.prepare('INSERT INTO settings VALUES(?,?)').run('bolsa08:2026013',JSON.stringify({fecha:'2026-07-01',grupos}))
 const plaza={...f.plazas[0],localidad:'LA PAZ'}
 const d={...payload(),suplente:'AFIN',corte:cut}
 const info=await criterios(db,d,plaza,{})
 assert.equal(info.circular,true)
 assert.deepEqual(info.pendientes,['ORIGINAL','ANTES'])
 assert.ok(info.original[2].contratos)
 assert.ok(check({...d,motivo_prioridad:'REPORTADO',precedentes:'ANTES'},{plaza,...info}).errors.length)
 assert.deepEqual(check({...d,motivo_prioridad:'REPORTADO',precedentes:'ORIGINAL,ANTES'},{plaza,...info}).errors,[])
 assert.match((await criterios(db,{...d,suplente:'OTRO'},plaza,{})).bloqueo,/00459_GD/)
 assert.match((await criterios(db,{...d,suplente:'PRIMERO',inicio:d.fin},plaza,{})).bloqueo,/ya tiene contrato/)
})
test('salida de guardia respeta descansos de la plaza y límite quincenal',async()=>{
 const {salidaPendiente}=await import('../src/contratacion-domain.mjs')
 const z={horario_codigo:'D731'}
 const d={...payload(),descansos_titular:[0,2,4,6]}
 assert.match(salidaPendiente({...d,fin:d.inicio},z),/02\/07/)
 assert.equal(salidaPendiente({...d,fin:'2026-07-02'},z),'')
 assert.match(salidaPendiente({...d,fin:'2026-07-03'},z),/04\/07/)
 assert.match(salidaPendiente(d,z),/quincena/)
 assert.equal(salidaPendiente({...d,tipo:'TIEMPO_EXTRA'},z),'')
 assert.equal(salidaPendiente(d,{horario_codigo:'0104'}),'')
})
test('la circular requiere sesión con acceso a coberturas',async()=>{
 const path='/api/contratacion/circular.pdf'
 DB.db.prepare('INSERT INTO settings VALUES(?,?)').run('circular:00459_GD',btoa('%PDF-1.7'))
 assert.equal((await call(path,'GET',null,trabajador)).status,403)
 const pdf=await call(path,'GET',null,jefe)
 assert.equal(pdf.headers.get('Content-Type'),'application/pdf')
 assert.equal(await pdf.text(),'%PDF-1.7')
})

test('papeletas de sustitución y nivelación conservan observaciones y ordenan los descansos',async t=>{
 const {printCoverage}=await import('../src/contratacion-print.mjs')
 const {textoDescansos}=await import('../src/contratacion-domain.mjs')
 const anterior=globalThis.qrcode
 t.after(()=>{globalThis.qrcode=anterior})
 globalThis.qrcode=()=>({addData(){},make(){},createDataURL(){return ''}})
 assert.equal(textoDescansos([0,4,1]),'Lunes, Jueves y Domingo')
 for(const tipo of ['CONTRATO','NIVELACION']){
  const html=printCoverage({payload:{...payload(),tipo,observaciones:'Nota de prueba'},snapshot:{},plan:{}})
  assert.ok(!html.includes('1er contrato'))
  const first=printCoverage({payload:{...payload(),tipo,observaciones:'Nota de prueba'},snapshot:{primerContrato:true},plan:{}})
  assert.equal(first.split('1er contrato').length-1,tipo==='CONTRATO'?2:0)
  assert.equal(first.split('class="firmante"').length-1,4)
  for(const texto of ['1A74-009-100','Sábado y Domingo','Plaza del titular: 101 · Nota de prueba','class="subtitulo"'])assert.equal(html.split(texto).length-1,2)
 }
})

test('6to y 7mo son jornadas del suplente aunque se envíen los mismos descansos',()=>{
 const d={...payload(),motivo:'6TO_Y_7MO',metodo_jornadas:'EXCEL'}
 const {data,plan}=check(d)
 assert.deepEqual(data.descansos_titular,[0,6])
 assert.deepEqual(data.descansos_suplente,[])
 assert.equal(plan.jornadas,4)
 assert.equal(plan.total_horas,32)
 assert.ok(plan.dias.every(x=>x.cubrir===x.descanso_titular&&!x.descanso_suplente))
 assert.ok(check({...d,fin:d.inicio}).errors.some(x=>x.includes('descanso del titular')))
 assert.equal(buildPlan({...d,dias_seleccionados:[d.inicio]}).jornadas,0)
 assert.deepEqual(check({...d,motivo:'VACACIONES'}).data.descansos_suplente,[0,6])
})

test('la vista global es exclusiva de administración, incluso al filtrar y abrir historial',async()=>{
 const {createHash}=await import('node:crypto')
 const token='6'.repeat(64)
 const cookie='__Host-SICIP_SESSION='+token
 const filas=(await (await call('/api/contratacion')).json()).solicitudes
 const ajena=filas.find(r=>r.creator==='TESTADMIN'&&r.estado==='ENVIADA')
 assert.ok(ajena)
 for(const rol of ['JEFE_SERVICIO','AREA_PERSONAL','FUERZA_TRABAJO']){
  DB.db.prepare('INSERT OR REPLACE INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),JSON.stringify({matricula:'OTRA',rol,activo:true}),Date.now()+600000)
  for(const filtro of ['', '?matricula='+ajena.payload.suplente]){
   const r=await call('/api/contratacion'+filtro,'GET',null,cookie)
   assert.equal(r.status,200)
   assert.deepEqual((await r.json()).solicitudes,[])
  }
  for(const sufijo of ['','/eventos'])assert.equal((await call('/api/contratacion/'+ajena.uuid+sufijo,'GET',null,cookie)).status,404)
  for(const ruta of ['historial/tramites','bandeja']){
   const r=await call('/api/personal/'+ruta+'?matricula='+ajena.payload.suplente,'GET',null,cookie)
   assert.equal(r.status,200)
   assert.ok(!(await r.json()).registros.some(x=>x.folio===ajena.folio))
  }
 }
})

test('nivelación reproduce el cálculo de Personal y guardia utiliza las horas y tarifa de quien cubre',async()=>{
 const {calcularNivelacion,tablas}=await import('../src/herramientas-domain.mjs')
 const fila=puesto=>tablas.nivelacion.filas.find(x=>x.puesto===puesto).fila
 const ctx={plaza:{puesto:'21210080',turno_codigo:'03'},suplente:{puesto_padron:'20530080'}}
 const plan={dias:Array.from({length:10},()=>({descanso_titular:false})),total_horas:10}
 for(const crm of ['SI','NO']){
  const n={turno:'NO',antiguedad:8,dias:8,crm,titular_61:'SI',suplente_61:'NO',titular_50:4000}
  const esperado=calcularNivelacion({...n,metodo:'SEPARADO',categoria_titular:fila('21210080'),categoria_suplente:fila('20530080')})
  const gasto=costoCobertura({tipo:'NIVELACION',nivelacion:{...n,turno:'MV'}},plan,ctx)
  assert.equal(gasto.importe_centavos,Math.round(esperado.importe*100))
  assert.equal(gasto.topado,crm==='NO')
 }
 const guardia=costoCobertura({tipo:'GUARDIA_FESTIVA'},plan,ctx)
 assert.ok(guardia.importe_centavos>0)
 assert.deepEqual(guardia,costoCobertura({tipo:'TIEMPO_EXTRA'},plan,ctx))
})
test('la gráfica sólo entrega agregados de la unidad del creador y el administrador puede comparar unidades',async()=>{
 const path='/api/contratacion/gastos-unidad'
 for(const [unidad,mat] of [['U1','TESTJEFE'],['U2','TESTADMIN']]){
  DB.db.prepare("INSERT INTO unidades_servicio VALUES(?,?,1,1,'TESTADMIN','2026-07-01')").run(unidad,'Unidad '+unidad)
  DB.db.prepare("INSERT INTO personal_unidades VALUES(?,?,1,'TESTADMIN','2026-07-01')").run(mat,unidad)
 }
 const todas=await(await call(path)).json()
 assert.ok(todas.global)
 assert.deepEqual(todas.unidades.map(u=>u.clave),['U1','U2'])
 assert.equal(new Set(todas.filas.map(r=>r.tipo)).size,4)
 const local=await(await call(path+'?unidad=U2','GET',null,jefe)).json()
 assert.deepEqual(local.filas,todas.filas.filter(r=>r.clave==='U1'))
 assert.ok(local.filas.length)
 assert.equal(local.unidades.length,1)
 assert.ok(!JSON.stringify(local).includes('TEST'))
 assert.equal((await call(path,'GET',null,trabajador)).status,403)
 assert.equal((await call('/api/contratacion/gastos','GET',null,jefe)).status,403)
 const n=DB.db.prepare("SELECT count(*) n FROM contrataciones WHERE estado IN ('ENVIADA','AUTORIZADA')").get().n
 assert.equal(todas.filas.reduce((v,r)=>v+r.solicitudes,0),n)
})

test('el techo se comparte por adscripción y excluye programas especiales y cancelaciones',async()=>{
 const tipo='TIEMPO_EXTRA',series={'03AA01':{2027:{[tipo]:[10000]}},'03BB02':{2027:{[tipo]:[30000]}}}
 DB.db.prepare("INSERT INTO settings VALUES('cobertura:presupuesto:2027',?)").run(JSON.stringify({series}))
 DB.db.prepare("UPDATE personas SET json=json_set(json,'$.departamento_padron','03AA010000') WHERE matricula='TESTUSER' AND corte=?").run(cut)
 const {gastosUnidad}=await import('../src/cobertura-gastos.mjs')
 DB.db.prepare("INSERT INTO personal_unidades VALUES('TESTUSER','U1',1,'TESTADMIN','2026-07-01')").run()
 for(const [codigo,motivo,estado] of [['03AA01','VACACIONES','ENVIADA'],['03AA01','VACACIONES','CANCELADA'],['03AA01','JORNADA_AUTORIZADA','ENVIADA'],['03BB02','VACACIONES','ENVIADA']]){
  const ahora=new Date().toISOString()
  DB.db.prepare('INSERT INTO contrataciones(uuid,request_key,creator,corte,quincena,created_at,updated_at,payload,snapshot,plan,estado) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(crypto.randomUUID(),crypto.randomUUID(),'TESTADMIN',cut,'2027001',ahora,ahora,JSON.stringify({tipo,motivo}),JSON.stringify({clave_presupuesto:codigo,costo:{importe_centavos:500}}),'{}',estado)
 }
 const local=await gastosUnidad(env,(e,s,...params)=>e.DB.prepare(s).bind(...params),{matricula:'TESTUSER',rol:'JEFE_SERVICIO'},assert.ok)
 assert.deepEqual(local.presupuesto.unidades.map(u=>u.clave),['03AA01'])
 assert.equal(local.presupuesto.gasto.length,1)
 assert.equal(local.presupuesto.gasto[0].centavos,500)
})

test('tiempo extra de confianza permite N41 y bloquea desde N42 incluso al enviar un borrador anterior',async()=>{
 const suplente='ORDEN',d={...payload(),tipo:'TIEMPO_EXTRA',suplente,horas_dia:1}
 const setNivel=n=>DB.db.prepare("UPDATE personas SET json=json_set(json,'$.tipo_contratacion_codigo','01','$.categoria_padron',?) WHERE corte=? AND matricula=?").run('N'+n+' ANALISTA 80',cut,suplente)
 const crear=datos=>call('/api/contratacion','POST',{request_key:crypto.randomUUID(),corte:cut,payload:datos},jefe)
 const buscar=async rol=>(await call('/api/contratacion/consulta?'+new URLSearchParams({tipo:d.tipo,matricula:suplente,rol,corte:cut,inicio:d.inicio,fin:d.fin}), 'GET',null,jefe)).json()
 DB.db.prepare('INSERT INTO plazas VALUES(?,?,?,?,?,?,?)').run(cut,'899',suplente,null,'21210080','DEP',JSON.stringify({horario:'14:00 A 22:00'}))
 setNivel(41)
 assert.equal((await buscar('suplente')).bloqueoNivel,'')
 const borrador=await crear(d)
 assert.equal(borrador.status,201)
 const r=await borrador.json()
 DB.db.prepare("DELETE FROM plazas WHERE plaza='899'").run()
 setNivel(42)
 assert.match((await buscar('suplente')).bloqueoNivel,/N42/)
 assert.ok(!(await buscar('titular')).bloqueoNivel)
 const envio=await call('/api/contratacion/'+r.uuid+'/accion','POST',{version:r.version,accion:'ENVIAR'},jefe)
 assert.equal(envio.status,400)
 assert.match(await envio.text(),/N42/)
 for(const motivo of ['VACACIONES','TRASLADO','JORNADA_AUTORIZADA']){
  const res=await crear({...d,motivo})
  assert.equal(res.status,400)
  assert.match(await res.text(),/N42/)
 }
 assert.equal((await crear({...d,tipo:'GUARDIA_FESTIVA',motivo:'GUARDIA_FESTIVA'})).status,201)
 const plaza=(tc,n)=>DB.db.prepare('INSERT OR REPLACE INTO plazas VALUES(?,?,?,?,?,?,?)').run(cut,'888',suplente,null,'12000080','DEP',JSON.stringify({tipo_contratacion_codigo:tc,categoria:'N'+n+' PRUEBA'}))
 plaza('1',41)
 assert.equal((await buscar('suplente')).bloqueoNivel,'')
 plaza('01',47)
 assert.match((await buscar('suplente')).bloqueoNivel,/N47/)
 plaza('00',47)
 assert.equal((await buscar('suplente')).bloqueoNivel,'')
})

test('horas de la plaza y disponibles se validan desde la captura y al guardar',async()=>{
 const {controlHoras,maximoJornada}=await import('../src/contratacion-domain.mjs')
 const plaza={horario_codigo:'0104'}
 const d={...payload(),tipo:'TIEMPO_EXTRA',horas_dia:3.25,fin:'2026-07-02',metodo_jornadas:'EXCEL'}
 const validar=(datos,usadas=13)=>controlHoras(datos,{plaza,usadas},buildPlan(datos))
 assert.equal(validar(d).error,'')
 assert.match(validar({...d,horas_dia:3.26}).error,/19.5/)
 assert.match(validar({...d,horas_dia:8.01,motivo:'TRASLADO'}).error,/jornada/)
 assert.equal(validar({...d,horas_dia:8,motivo:'TRASLADO'}).error,'')
 assert.equal(maximoJornada({horario:'07:00 A 11:00 Y 13:00 A 17:00'}),8)
 assert.equal(maximoJornada({horario_codigo:'0173'}),7.5)
 assert.equal(maximoJornada({horario:'20:00 A 06:00'}),10)
 const guardar=extra=>call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:{...d,...extra}})
 const jornada=await guardar({suplente:'TURNO',horas_dia:9,horario_codigo:'D731',fin:d.inicio})
 assert.equal(jornada.status,400)
 assert.match(await jornada.text(),/8 h por jornada/)
 const exceso=await guardar({suplente:'TESTBASE',horas_dia:0.01})
 assert.equal(exceso.status,400)
 assert.match(await exceso.text(),/19.5/)
})

test('todas las solicitudes respetan los límites de la quincena incluso en borrador',()=>{
 for(const tipo of ['CONTRATO','TIEMPO_EXTRA','NIVELACION','GUARDIA_FESTIVA']){
  for(const draft of [true,false]){
   const cruza=(inicio,fin)=>check({tipo,inicio,fin},{},draft).errors.some(e=>e.includes('misma quincena'))
   assert.ok(cruza('2026-12-15','2026-12-16'))
   assert.ok(cruza('2026-12-31','2027-01-01'))
   assert.ok(cruza('2028-02-29','2028-03-01'))
   assert.ok(!cruza('2026-12-01','2026-12-15'))
   assert.ok(!cruza('2028-02-16','2028-02-29'))
  }
 }
})

test('descanso inicial del titular en las cuatro solicitudes y excepción de sexto y séptimo',()=>{
 for(const tipo of ['CONTRATO','TIEMPO_EXTRA','NIVELACION','GUARDIA_FESTIVA']){
  const d={...payload(),tipo,inicio:'2026-08-01',fin:'2026-08-04',descansos_titular:[6,0],motivo:tipo==='GUARDIA_FESTIVA'?tipo:'VACACIONES'}
  for(const draft of [true,false]){
   const bloqueado=datos=>check(datos,{},draft).errors.some(e=>e.includes('es descanso del titular'))
   assert.ok(bloqueado(d))
   assert.ok(bloqueado({...d,inicio:'2026-08-02'}))
   assert.ok(!bloqueado({...d,inicio:'2026-08-03'}))
   if(tipo!=='GUARDIA_FESTIVA')assert.ok(!bloqueado({...d,motivo:'6TO_Y_7MO'}))
  }
 }
})

test('tiempo extra contrasta descansos reales, cruces parciales, turnos consecutivos y salida nocturna',async()=>{
 const {validarTurnos}=await import('../src/tiempo-extra-turnos.mjs')
 const d={inicio:'2026-07-01',fin:'2026-07-01'}
 const check=(horario,descansos=[])=>validarTurnos(d,{horario:'06:00 A 14:00'},[{horario,descansos}],false)
 assert.match(check('06:00 A 14:00'),/mismo turno/)
 assert.equal(check('13:30 A 21:30'),'')
 assert.equal(check('14:00 A 22:00'),'')
 assert.equal(check('06:00 A 14:00',[3]),'')
 assert.equal(check('21:00 A 07:00',[3]),'')
})
test('TC 08 exige contrato vigente por día y aplica el horario y los descansos del contrato',async()=>{
 const {validarTurnos}=await import('../src/tiempo-extra-turnos.mjs')
 const d={inicio:'2026-07-01',fin:'2026-07-02'}
 const c={...d,contrato:true,horario:'06:00 A 14:00',descansos:[]}
 const valida=turnos=>validarTurnos(d,c,turnos,true)
 assert.match(valida([]),/TC 08/)
 assert.match(valida([c]),/mismo turno/)
 assert.equal(valida([{...c,descansos:[3,4]}]),'')
 assert.match(valida([{...c,fin:d.inicio,descansos:[3]}]),/02\/07/)
 assert.equal(valida([{...c,horario:'14:00 A 22:00'}]),'')
 const payload08={...payload(),suplente:'RESERVA',tipo:'TIEMPO_EXTRA',fin:d.inicio,horas_dia:1}
 const r=await call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:payload08})
 assert.equal(r.status,400);assert.match(await r.text(),/TC 08/)
})

test('tiempo extra solo usa el tramo libre del turno distinto, incluso para TC 08',async()=>{
 const {validarTurnos}=await import('../src/tiempo-extra-turnos.mjs')
 const {controlHoras}=await import('../src/contratacion-domain.mjs')
 const d={tipo:'TIEMPO_EXTRA',inicio:'2026-07-01',fin:'2026-07-01'}
 const mañana={horario:'08:00 A 16:00',turno_codigo:'01'}
 const tarde={horario:'14.00 A 21.30',turno_codigo:'02'}
 for(const [plaza,normal,max,texto] of [[mañana,tarde,6,'08:00 a 14:00'],[tarde,mañana,5.5,'16:00 a 21:30']]){
  for(const contrato of [false,true]){
   const ctx={plaza}
   const h={...normal,...d,contrato,descansos:[]}
   assert.equal(validarTurnos(d,plaza,[h],contrato,ctx),'')
   assert.deepEqual(ctx.disponibilidadTurno,{max,detalle:'Disponible de '+texto})
   const valida=horas_dia=>controlHoras({...d,horas_dia},ctx,{total_horas:horas_dia})
   assert.equal(valida(max).error,'')
   assert.match(valida(max+0.01).error,/sin empalme/)
   assert.equal(valida(max).max,max)
   ctx.usadas=15
   assert.match(valida(max).error,/19.5/)
  }
 }
 const ctx={}
 validarTurnos({...d,fin:'2026-07-02'},mañana,[{...tarde,descansos:[3]}],false,ctx)
 assert.equal(ctx.disponibilidadTurno.max,6)
 const noche={}
 validarTurnos(d,mañana,[{horario:'22:00 A 09:00',descansos:[3]}],false,noche)
 assert.equal(noche.disponibilidadTurno.detalle,'Disponible de 09:00 a 16:00')
 assert.match(validarTurnos(d,mañana,[{horario:'07:00 A 15:00',descansos:[]}],false),/mismo turno/)
})

test('periodos madre del mes para titular y del intervalo exacto para quien cubre',async()=>{
 DB.db.exec(`INSERT INTO settings VALUES('roles_madre_2027','demo');
 INSERT INTO vacaciones_roles_madre VALUES('demo','TESTBASE','2027-08-16','2027-08-27','0560102','2027015',16,1),
 ('demo','TESTBASE','2027-08-16','2027-08-16','02807','2027015',16,1)`)
 const eventos=async(rol,inicio)=>{
  const q=new URLSearchParams({rol,matricula:'TESTBASE',tipo:'NIVELACION',corte:cut,inicio,fin:inicio})
  const r=await call('/api/contratacion/consulta?'+q)
  assert.equal(r.status,200)
  return (await r.json()).ausencias.filter(a=>a.tipo.includes('Rol madre'))
 }
 assert.equal((await eventos('titular','2027-08-01')).length,1)
 assert.equal((await eventos('suplente','2027-08-15')).length,0)
 assert.equal((await eventos('suplente','2027-08-27')).length,1)
 assert.equal((await eventos('suplente','2027-08-28')).length,0)
})
import {horasPrograma} from '../src/contratacion-domain.mjs'
test('horas del programa manual diurno, nocturno y de catálogo',()=>{
 for(const [horario,valor] of [['08:15 a 11:30',3.25],['22:30 a 06:00',7.5],['12:00 a 12:00',null],['23:60 a 07:00',null],['24:01 a 08:00',null],['08:00 a 08:20',0.33]])
  assert.equal(horasPrograma({horario}),valor)
 assert.equal(horasPrograma({horario_codigo:'104'}),8)
})
test('calendario especial por estrategia, reserva mensual y liberación',async()=>{
 const filas=JSON.parse(readFileSync('data/calendario-especiales-2027.json'))
 const categorias=JSON.parse(readFileSync('data/categorias-especiales-2027.json'))
 DB.db.prepare('INSERT INTO settings VALUES(?,?)').run('especiales:calendario:2027',JSON.stringify({filas,categorias}))
 const lista=async()=> (await (await call('/api/contratacion/programas-especiales')).json()).asignaciones
 const items=await lista()
 assert.equal(new Set(items.map(x=>x.id)).size,77)
 assert.equal(items.flatMap(x=>x.meses).reduce((a,b)=>a+b),674583300)
 assert.equal(items.filter(x=>x.adscripcion==='03HD010000'&&x.clave==='37P').length,7)
 const j=items.find(x=>x.id.endsWith('37PMejoradel'))
 const copia=structuredClone(f)
 copia.quincena='2027001'
 copia.personas.find(x=>x.matricula==='PROGRAMA').puesto_padron='21210080'
 await seed(DB,copia,crypto.randomUUID())
 const d={...payload(),inicio:'2027-01-04',fin:'2027-01-04',tipo:'TIEMPO_EXTRA',motivo:'JORNADA_AUTORIZADA',jornada_id:j.id,unidad:j.unidad,plaza:'',titular:'',suplente:'PROGRAMA'}
 const crear=async extra=>call('/api/contratacion','POST',{request_key:crypto.randomUUID(),payload:{...d,...extra}})
 assert.equal((await crear({unidad:'Otra'})).status,400)
 const r=await crear({horas_dia:1,horario_codigo:'',horario:'06:30 a 14:00'})
 assert.equal(r.status,201,await r.clone().text())
 const a=await r.json()
 assert.equal(a.payload.horas_dia,7.5)
 assert.equal(a.snapshot.costo.cantidad,7.5)
 const accion=(accion,version)=>call('/api/contratacion/'+a.uuid+'/accion','POST',{accion,version,comentario:'Prueba'})
 const sent=await accion('ENVIAR',1)
 assert.equal(sent.status,200,await sent.clone().text())
 const saldo=async()=> (await lista()).find(x=>x.id===j.id).reservas[0]
 const tablero=async usuario=>(await (await call('/api/contratacion/gastos-unidad','GET',null,usuario)).json()).programas
 const programas=await tablero()
 assert.equal(programas.length,77)
 assert.equal(programas.flatMap(x=>x.meses).reduce((a,b)=>a+b),674583300)
 assert.equal(new Set(programas.map(x=>x.estrategia)).size,25)
 assert.equal(programas.find(x=>x.adscripcion===j.adscripcion&&x.estrategia==='37PMejoradel').reservas[0],a.snapshot.costo.importe_centavos)
 DB.db.prepare("INSERT OR REPLACE INTO personas SELECT corte,'TESTJEFE',nombre_search,tc,status,json_set(json,'$.matricula','TESTJEFE','$.departamento_padron','03HD011234') FROM personas WHERE matricula='TESTUSER'").run()
 const propias=await tablero(jefe)
 assert.ok(propias.length>0&&propias.every(x=>x.adscripcion==='03HD010000'))
 assert.equal(propias.filter(x=>x.clave==='37P').length,7)
 DB.db.prepare("UPDATE personas SET json=json_set(json,'$.departamento_padron','03DL036000') WHERE matricula='TESTJEFE'").run()
 assert.deepEqual([...new Set((await tablero(jefe)).map(x=>x.adscripcion))],['03DL036000'])
 assert.equal(await saldo(),a.snapshot.costo.importe_centavos)
 assert.equal((await accion('CANCELAR',2)).status,200)
 assert.equal(await saldo(),0)
 assert.equal((await tablero()).find(x=>x.adscripcion===j.adscripcion&&x.estrategia==='37PMejoradel').reservas[0],0)
})

test('contrato por nivelación exige pago vigente al titular durante todo el intervalo y revalida al enviar',async()=>{
 const path='/api/contratacion',d={...payload(),motivo:'NIVELACION',inicio:'2026-07-02',fin:'2026-07-10'}
 const crear=()=>call(path,'POST',{corte:cut,request_key:crypto.randomUUID(),payload:d},jefe)
 const consulta=async()=> (await call(path+'/consulta?'+new URLSearchParams({matricula:d.titular,rol:'titular',tipo:d.tipo,motivo:d.motivo,plaza:d.plaza,corte:cut,inicio:d.inicio,fin:d.fin}),'GET',null,jefe)).json()
 const id=crypto.randomUUID(),now=new Date().toISOString()
 const pago={tipo:'NIVELACION',titular:'TESTBASE',suplente:d.titular,inicio:d.inicio,fin:d.fin}
 assert.equal((await crear()).status,409)
 assert.match((await consulta()).bloqueoPago,/pago de nivelación/)
 DB.db.prepare('INSERT INTO contrataciones(uuid,request_key,creator,corte,quincena,created_at,updated_at,payload,snapshot,plan,estado) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id,crypto.randomUUID(),'TESTADMIN',cut,'2026013',now,now,JSON.stringify(pago),'{}','{}','BORRADOR')
 const cambiar=(estado,extra={})=>DB.db.prepare('UPDATE contrataciones SET estado=?,payload=? WHERE uuid=?').run(estado,JSON.stringify({...pago,...extra}),id)
 for(const estado of ['BORRADOR','CANCELADA','DEVUELTA']){
  cambiar(estado);assert.equal((await crear()).status,409)
 }
 for(const obj of [{inicio:'2026-07-03'},{fin:'2026-07-09'},{suplente:'TESTBASE',titular:d.titular},{tipo:'CONTRATO'}]){
  cambiar('ENVIADA',obj);assert.equal((await crear()).status,409)
 }
 cambiar('AUTORIZADA',{inicio:'2026-07-01',fin:'2026-07-15'})
 assert.equal((await consulta()).bloqueoPago,'')
 cambiar('ENVIADA')
 const r=await crear();assert.equal(r.status,201,await r.clone().text())
 const draft=await r.json()
 cambiar('CANCELADA')
 const envio=await call(path+'/'+draft.uuid+'/accion','POST',{accion:'ENVIAR',version:draft.version},jefe)
 assert.equal(envio.status,409);assert.match(await envio.text(),/pago de nivelación/)
})
