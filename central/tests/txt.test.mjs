import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync}from'node:fs';import worker from'../src/worker.mjs';import{database,seed,fixture,firestoreMock}from'./d1-adapter.mjs';import{adminFirestoreMock}from'./admin-firestore-mock.mjs';import{finInclusivo}from'../src/recepcion-domain.mjs';import{folioDeQR}from'../src/qr-folio.mjs';
const DB=database();DB.db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));const snapshot=fixture();snapshot.personas.push({matricula:'TESTJEFE',nombre:'ALICIA/PRUEBA/LAURA',categoria_padron:'Analista',tipo_contratacion_clave:'01'},{matricula:'TESTOOAD',nombre:'PEREZ/PRUEBA/OFELIA',categoria_padron:'Personal OOAD',tipo_contratacion_clave:'01'});snapshot.counts.personas+=2;await seed(DB,snapshot,'11111111-1111-4111-8111-111111111111',true);const mock=adminFirestoreMock(firestoreMock(globalThis.fetch));mock.accounts.set('TESTOOAD',{nombre:'Ofelia de prueba',rol:'AREA_PERSONAL',activo:true,primerAcceso:false,password:'PruebaSegura123!',accesosDefinidos:true,accesos:['inicio','personal.recepcion']});let legacy=[];globalThis.fetch=async(url,options)=>String(url).includes('/documents/recepcionesDocumentos?')?Response.json({documents:legacy}):String(url).endsWith('/documents:runQuery')?Response.json([]):mock.send(url,options);const env={DB},cookies={};let doc,packet,returned,forward;
async function call(path,who='TESTADMIN',method='GET',data){return worker.fetch(new Request('https://sicip.test'+path,{method,headers:{Origin:'https://sicip.test',Cookie:cookies[who]||'','Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})}),env,{});}
async function ok(path,who='TESTADMIN',method='GET',data){const r=await call(path,who,method,data);assert.equal(r.status,200,await r.clone().text());return r.json();}
import {topes,previo} from '../src/txt-reglas.mjs'
const desk='TESTADMIN',workerId='TESTUSER',root='/api/recepcion/txt'
const nacional=(numero,fecha='2026-12-21')=>({numero,fecha,titular:desk,sustituto:workerId,ciclo:'F',cicloS:'F'})
const recibir=(folio,matricula=desk)=>ok('/api/seguimiento/recepcion',desk,'POST',{folio,matricula})
test('licencias personales y TXT de ambos orígenes',async()=>{
 for(const mat of [desk,workerId]){
  const r=await call('/api/login',mat,'POST',{matricula:mat,password:'PruebaSegura123!'})
  cookies[mat]=r.headers.get('set-cookie').split(';')[0]
 }
 assert.equal((await call(root,workerId)).status,403)
 assert.equal((await call('/api/txt',workerId)).status,403)
 DB.db.exec(`UPDATE personas SET json=json_set(json,'$.tipo_contratacion_codigo','2') WHERE matricula='TESTUSER'`)
 const l={clave:crypto.randomUUID(),tipo:'Licencia con goce de sueldo',inicio:'2026-12-21',fin:'2026-12-22',codigo:'boda',acepto:'on',lugar:'La Paz',comprobantes:'Acta',fechasLaborales:['2026-12-21','2026-12-22'],matricula:desk}
 const lic=await ok('/api/licencias',workerId,'POST',l)
 assert.equal(lic.matricula,workerId)
 assert.equal(lic.dias,2)
 assert.equal((await ok('/api/licencias',desk)).registros.length,0)
 assert.equal(folioDeQR(lic.folio),lic.folio)
 await recibir(lic.folio,workerId)
 assert.ok((await ok('/api/licencias',workerId)).registros[0].recibido)
 const rechazo=await call(root,desk,'POST',nacional('CONF01'))
 assert.match(await rechazo.text(),/confianza/)
 DB.db.exec(`UPDATE personas SET json=json_set(json,'$.tipo_contratacion_codigo','2') WHERE matricula IN ('TESTADMIN','TESTUSER');
 UPDATE plazas SET ocupante=CASE WHEN plaza='101' THEN 'TESTADMIN' ELSE 'TESTUSER' END,json=json_set(json,'$.turno_codigo','1')`)
 const mismo=await call(root,desk,'POST',nacional('MISMO1'))
 assert.match(await mismo.text(),/mismo turno/)
 DB.db.exec("UPDATE plazas SET json=json_set(json,'$.turno_codigo','2') WHERE plaza='102'")
 const adm={MATTITULAR:workerId,MATSUST:desk,NOMTITULAR:'Prueba',DIATXT:'2026-12-20',CICLOTITULAR:'F',CICLOSUST:'F'}
 DB.db.prepare("INSERT INTO txt_administrativo(id,solicitud,emisor,fecha,datos,registrado,evidencia) VALUES(162749,'a','TESTADMIN','2026-12-18',?,'now','jpg')").run(JSON.stringify(adm))
 const saldo=async()=>ok(root+'?fecha=2026-12-22&ciclo=F&titular='+desk)
 assert.equal((await saldo()).total,0)
 await recibir('TXT-162749',workerId)
 for(const n of [21,22,23])await ok(root,desk,'POST',nacional('BCS'+n,'2026-12-'+n))
 await recibir('TXN-BCS21');await recibir('TXN-BCS21');await recibir('TXN-BCS22')
 assert.equal((await saldo()).total,3)
 assert.equal((await call('/api/seguimiento/recepcion',desk,'POST',{folio:'TXN-BCS23',matricula:desk})).status,409)
 await ok(root,desk,'POST',{cancelar:'TXN-BCS21',motivo:'No se realizó'})
 assert.equal((await saldo()).total,2)
 await recibir('TXN-BCS23')
 assert.equal((await saldo()).total,3)
 assert.equal((await ok(root+'?fecha=2027-01-01&ciclo=F&titular='+desk)).total,0)
 assert.equal(topes('2026-12-15').O,6)
 assert.equal(topes('2026-12-16').O,10)
 assert.equal(topes('2027-01-31').D,6)
 assert.equal(topes('2027-02-01').F,2)
 assert.equal(previo('2026-12-21'),'2026-12-18')
})
test('licencia extracontractual exige base activa y veinte días previos',async()=>{
 const fecha=n=>new Date(Date.now()-7*3600000+86400000*n).toISOString().slice(0,10)
 DB.db.exec(`UPDATE personas SET json=json_set(json,'$.status_codigo','0') WHERE matricula='TESTUSER';
 INSERT OR REPLACE INTO antiguedad SELECT corte,matricula,'{"total_dias":720}' FROM personas WHERE matricula='TESTUSER'`)
 const solicitud=n=>call('/api/licencias',workerId,'POST',{clave:crypto.randomUUID(),tipo:'Licencia sin goce extracontractual',inicio:fecha(n),fin:fecha(n+10),codigo:'tarde',acepto:'on',lugar:'La Paz',adeudos:'No',prorroga:'No',liquidez:'on',confirmo:'on'})
 assert.equal((await solicitud(20)).status,400)
 DB.db.prepare("UPDATE personas SET json=json_set(json,'$.status_codigo','1','$.tipo_contratacion_codigo','2') WHERE matricula=?").run(workerId)
 assert.equal((await solicitud(19)).status,400)
 const respuesta=await solicitud(20);assert.equal(respuesta.status,200,await respuesta.text())
 assert.equal((await call('/api/txt',desk,'POST',{key:crypto.randomUUID(),MATTITULAR:desk,MATSUST:workerId})).status,400)
})
test('recepción manual integra histórico, no duplica acuses y aplica el oficio por fecha del TXT',async()=>{
 const tipo='TXT (Trabajador x Trabajador)',path='/api/recepcion/documentos'
 const captura=(n,mes='2027-01')=>({request_key:crypto.randomUUID(),tipo,trabajadorMatricula:workerId,fechaInicio:mes+'-'+n,diasNaturales:1,folioReferencia:'NAC'+n,txt:{sustituto:desk,ciclo:'F',cicloS:'F'}})
 const saldo=async id=>ok(root+'?fecha=2027-01-31&ciclo=F&titular='+id)
 const previo=await ok(path,desk,'POST',{...captura(10),tipo:'Otro',categoria:'Otro'})
 DB.db.prepare('UPDATE recepcion_documentos SET tipo=? WHERE id=?').run(tipo,previo.id)
 assert.equal((await saldo(workerId)).total,1)
 const d=captura(11)
 const r=await ok(path,desk,'POST',d)
 assert.equal((await ok(path,desk,'POST',d)).id,r.id)
 assert.equal((await saldo(workerId)).total,2)
 assert.equal((await saldo(desk)).total,1)
 await ok(path,desk,'POST',captura(12))
 assert.equal((await call(path,desk,'POST',captura(13))).status,409)
 assert.equal(DB.db.prepare("SELECT count(*) n FROM txt_nacional WHERE folio='TXN-NAC13'").get().n,0)
 await ok(root,desk,'POST',{cancelar:previo.folio,motivo:'No se realizó'})
 await ok(path,desk,'POST',captura(13))
 assert.equal((await saldo(workerId)).total,3)
 assert.equal((await saldo(desk)).total,3)
 assert.deepEqual(topes('2026-12-31'),{O:10,D:6,F:3})
})
test('diciembre cuenta ambas quincenas y admite el décimo día, no el undécimo',async()=>{
 const path='/api/recepcion/documentos'
 const dia=n=>({request_key:crypto.randomUUID(),tipo:'TXT (Trabajador x Trabajador)',trabajadorMatricula:desk,fechaInicio:'2026-12-'+String(n).padStart(2,'0'),diasNaturales:1,folioReferencia:'DICIEMBRE'+n,txt:{sustituto:workerId,ciclo:'O',cicloS:'O'}})
 // Tres días activos de la prueba de recepción por QR, en ambos roles.
 for(const n of [1,2,3])await ok(path,desk,'POST',dia(n))
 assert.equal((await call(path,desk,'POST',dia(15))).status,409)
 for(const n of [16,17,18,31])await ok(path,desk,'POST',dia(n))
 const saldo=await ok(root+'?fecha=2026-12-31&ciclo=O&titular='+desk)
 assert.equal(saldo.total,10)
 assert.equal((await call(path,desk,'POST',dia(30))).status,409)
})
import {siguienteTxt} from '../src/txt-reglas.mjs'
import {sugerirTraslape} from '../src/txt-horarios.mjs'
test('sugerencias respetan el día hábil, turnos nocturnos y horarios compuestos',()=>{
 assert.equal(siguienteTxt('2026-12-22'),'2026-12-23')
 assert.equal(siguienteTxt('2026-12-18'),'2026-12-21')
 assert.equal(sugerirTraslape('20.30 A 08.10','8.00 A 16.00',false),10)
 assert.equal(sugerirTraslape('7.00 A 15.00','14.00 A 21.30',true),0)
 assert.equal(sugerirTraslape('7.30 A 22.00 SAB Y 8.00 A 8.00 DOM','8.00 A 16.00',false),'')
})
test('TXT carga el horario y descansos de la plaza seleccionada y distingue dos plazas',async()=>{
 const scope="corte=(SELECT value FROM settings WHERE key='active')"
 DB.db.exec(`UPDATE plazas SET json=json_set(json,'$.categoria','OFICIAL DE PERSONAL 80','$.horario','7.00 A 15.00','$.turno_codigo','1') WHERE plaza='101' AND ${scope}`)
 DB.db.exec(`INSERT OR REPLACE INTO descansos_corte SELECT corte,ocupante,plaza,'1111100' FROM plazas WHERE plaza='101' AND ${scope}`)
 const base='/api/txt?persona=TESTADMIN&fecha=2026-12-23'
 const r=await ok(base+'&rol=TITULAR')
 assert.equal(r.plaza,'101')
 assert.equal(r.horario,'7.00 A 15.00')
 assert.equal(r.turno,'MATUTINO')
 assert.equal(r.ciclo,'O')
 assert.equal(r.jornada,'80')
 assert.equal(r.descanso,'Sábado y Domingo')
 DB.db.exec(`UPDATE plazas SET ocupante='TESTADMIN' WHERE plaza='102' AND ${scope}`)
 assert.equal((await ok(base)).plazas.length,2)
 assert.equal((await ok(base+'&plaza=101')).horario,r.horario)
 assert.equal((await call(base+'&plaza=777',desk)).status,409)
})
test('TC 08 toma plaza, descansos y horario únicamente del contrato que abarca la fecha',async()=>{
 DB.db.exec("UPDATE personas SET json=json_set(json,'$.tipo_contratacion_codigo','8') WHERE matricula='TESTUSER'")
 const contrato={tipo:'CONTRATO',suplente:'TESTUSER',plaza:'101',inicio:'2027-01-01',fin:'2027-01-15',horario:'8.00 A 16.00',descansos_titular:[0,6]}
 DB.db.prepare(`INSERT INTO contrataciones(uuid,request_key,creator,corte,quincena,estado,created_at,updated_at,payload,snapshot,plan)
 VALUES('ct','ct','TESTADMIN',(SELECT value FROM settings WHERE key='active'),'2027001','AUTORIZADA','now','now',?,'{}','{}')`).run(JSON.stringify(contrato))
 const ruta='/api/txt?persona=TESTUSER&rol=SUST&fecha=2027-01-'
 const datos=await ok(ruta+'15')
 assert.equal(datos.contrato,true)
 assert.equal(datos.plaza,'101')
 assert.equal(datos.horario,contrato.horario)
 assert.equal(datos.descanso,'Sábado y Domingo')
 assert.equal((await ok(ruta+'16')).contrato,false)
})

import {impedimentoTxt,reglaTurno} from '../src/txt-elegibilidad.mjs'
import {validarTxt} from '../src/txt-reglas.mjs'
import {restricciones,validarSemana} from '../src/txt-semana.mjs'
test('incisos D, E y F: se respetan descansos, velada y jornada acumulada',()=>{
 const base={tc:2,turno:'MATUTINO',dias:[0,6]},confianza={tc:1,turno:'VESPERTINO'}
 assert.match(impedimentoTxt(base,confianza),/sustituto.*confianza/)
 assert.match(impedimentoTxt(confianza,base),/titular.*confianza/)
 assert.equal(reglaTurno(base,base,'2026-12-26'),'')
 assert.match(reglaTurno(base,base,'2026-12-23',{descansa:true}),/mismo turno/)
 const noche={turno:'NOCTURNO',dias:[0,2,4,6],fijo:0}
 assert.equal(reglaTurno(noche,noche,'2026-12-22',{velada:true}),'')
 assert.match(reglaTurno(noche,noche,'2026-12-27',{velada:true,fijo:2}),/descanso semanal/)
 assert.match(reglaTurno(noche,noche,'2026-12-23',{velada:true}),/velada/)
 assert.match(reglaTurno(noche,noche,'2026-12-22'),/velada/)
 for(let i=21;i<=27;i++)assert.equal(!reglaTurno(base,{turno:'JORNADA ACUMULADA',ciclo:'F'},'2026-12-'+i),i>=22&&i<=24)
})
test('fechas de Vacaciones y descansos consecutivos se comprueban en ambos sentidos',async()=>{
 assert.equal(restricciones('2027-01-02',[],false).size,0)
 assert.deepEqual([...restricciones('2027-03-26',[],false).keys()],['2027-03-25','2027-03-27'])
 assert.ok(restricciones('2027-09-15',[],false).has('2027-09-16'))
 assert.ok(restricciones('2027-02-01',[0,1],true).has('2027-01-31'))
 assert.ok(restricciones('2027-01-31',[0,1],true).has('2027-02-01'))
 const db=(sql,...args)=>DB.prepare(sql).bind(...args)
 const validar=()=>validarSemana(db,{MATSUST:'PRUEBA',DIATXT:'2027-03-26'},{},(ok,code,msg)=>assert.ok(ok,msg))
 DB.db.exec("INSERT INTO txt_control(folio,fecha,titular,sustituto,ciclo_t,ciclo_s,actor,registrado) VALUES('TXN-PRUEBA','2027-03-27','OTRO','PRUEBA','O','O','TESTADMIN','now')")
 await assert.rejects(validar,/festivos/)
 DB.db.exec("UPDATE txt_control SET cancelado='now' WHERE folio='TXN-PRUEBA'")
 await validar()
})

test('TXT histórico exige suplente distinto antes de generar el oficio',async()=>{
 const auth=await call('/api/login',desk,'POST',{matricula:desk,password:'PruebaSegura123!'})
 cookies[desk]=auth.headers.get('set-cookie').split(';')[0]
 DB.db.exec(`INSERT INTO recepcion_documentos(id,folio,matricula,nombre,tipo,categoria,inicio,fin,dias,recibido_por,recibido_nombre,fecha,unidad,custodio,busqueda)
 VALUES('antiguo','0000777','TESTUSER','Demo','TXT (Trabajador x Trabajador)','TXT','2026-11-18','2026-11-18',1,'TESTADMIN','Prueba','2026-11-18','X','TESTADMIN','DEMO')`)
 const envio=version=>call('/api/recepcion/envios',desk,'POST',{request_key:crypto.randomUUID(),destino:'OOAD',documentos:[{id:'antiguo',version}]})
 const editar=sustituto=>call('/api/recepcion/documentos/antiguo',desk,'PUT',{motivo:'Se cotejó cédula física',matricula:workerId,tipo:'TXT (Trabajador x Trabajador)',inicio:'2026-11-18',dias:1,version:1,sustituto,cicloT:'O',cicloS:'O'})
 assert.equal((await envio(1)).status,409)
 assert.equal((await editar(workerId)).status,400)
 assert.equal((await editar(desk)).status,200)
 assert.equal((await envio(2)).status,200)
})

test('Nivelación TXT usa únicamente los días activos y la plaza de quien nivela',async()=>{
 const {nivelacionTxt}=await import('../src/txt-nivelacion.mjs')
 const db=(q,...args)=>DB.prepare(q).bind(...args)
 const corte=(await db("SELECT value FROM settings WHERE key='active'").first()).value
 const check=(v,status,msg)=>assert.ok(v,msg)
 const datos={tipo:'NIVELACION',titular:'AAA',suplente:'BBB',plaza:'103',inicio:'2026-12-10',fin:'2026-12-11',descansos_titular:[6,0]}
 await db("INSERT INTO plazas(corte,plaza,departamento,json) VALUES(?,'103','DEP',?)",corte,JSON.stringify({turno_codigo:'2',categoria:'CATEGORIA 80',horario:'15.00 A 23.00'})).run()
 await db(`INSERT INTO contrataciones(uuid,request_key,creator,corte,quincena,estado,version,created_at,updated_at,payload,snapshot,plan)
 VALUES('nivel-txt','n1','AAA',?,'2026023','ENVIADA',1,'a','a',?,'{}',?)`,corte,JSON.stringify(datos),JSON.stringify({dias:[{fecha:datos.inicio,cubrir:true},{fecha:datos.fin,cubrir:false}]})).run()
 const get=(id,f)=>nivelacionTxt(db,id,f,corte,check)
 const v=await get('BBB',datos.inicio)
 assert.equal(v.turno,'VESPERTINO')
 assert.equal(v.z.plaza,'103')
 assert.deepEqual(v.dias,[6,0])
 assert.equal(await get('AAA',datos.inicio),null)
 assert.equal(await get('BBB',datos.fin),null)
 assert.equal(await get('BBB','2026-12-12'),null)
 await db("UPDATE contrataciones SET estado='CANCELADA' WHERE uuid='nivel-txt'").run()
 assert.equal(await get('BBB',datos.inicio),null)
})

test('La justificación solo libera turno coincidente sin nivelación ni restricciones adicionales',async()=>{
 const {validarTurnoTxt}=await import('../src/txt-elegibilidad.mjs')
 const a={turno:'MATUTINO',dias:[0,6]},n={turno:'NOCTURNO',fijo:2},d={excepcionTurno:'Cambio a vespertino según rol'},f='2026-12-22'
 assert.match(validarTurnoTxt(a,a,f,{}),/mismo turno/)
 assert.equal(validarTurnoTxt(a,a,f,d),'')
 assert.match(validarTurnoTxt(a,{...a,nivelacion:100},f,d),/mismo turno/)
 assert.match(validarTurnoTxt(n,n,f,d),/descanso semanal fijo/)
})
