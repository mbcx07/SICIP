import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync}from'node:fs';import worker from'../src/worker.mjs';import{database,seed,fixture,firestoreMock}from'./d1-adapter.mjs';import{adminFirestoreMock}from'./admin-firestore-mock.mjs';import{finInclusivo}from'../src/recepcion-domain.mjs';import{folioDeQR}from'../src/qr-folio.mjs';
const DB=database();DB.db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));const snapshot=fixture();snapshot.personas.push({matricula:'TESTJEFE',nombre:'ALICIA/PRUEBA/LAURA',categoria_padron:'Analista',tipo_contratacion_clave:'01'},{matricula:'TESTOOAD',nombre:'PEREZ/PRUEBA/OFELIA',categoria_padron:'Personal OOAD',tipo_contratacion_clave:'01'});snapshot.counts.personas+=2;await seed(DB,snapshot,'11111111-1111-4111-8111-111111111111',true);const mock=adminFirestoreMock(firestoreMock(globalThis.fetch));mock.accounts.set('TESTOOAD',{nombre:'Ofelia de prueba',rol:'AREA_PERSONAL',activo:true,primerAcceso:false,password:'PruebaSegura123!',accesosDefinidos:true,accesos:['inicio','personal.recepcion']});let legacy=[];globalThis.fetch=async(url,options)=>String(url).includes('/documents/recepcionesDocumentos?')?Response.json({documents:legacy}):String(url).endsWith('/documents:runQuery')?Response.json([]):mock.send(url,options);const env={DB},cookies={};let doc,packet,returned,forward;
async function call(path,who='TESTADMIN',method='GET',data){return worker.fetch(new Request('https://sicip.test'+path,{method,headers:{Origin:'https://sicip.test',Cookie:cookies[who]||'','Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})}),env,{});}
async function ok(path,who='TESTADMIN',method='GET',data){const r=await call(path,who,method,data);assert.equal(r.status,200,await r.clone().text());return r.json();}
const capture=(name='Licencia con sueldo')=>({request_key:crypto.randomUUID(),trabajadorMatricula:'TESTUSER',tipo:name,categoria:'Licencias',fechaInicio:'2026-11-17',diasNaturales:1,descripcion:'Documento firmado de prueba'});
test('días naturales incluyen el inicio, el mismo día, meses y año bisiesto',()=>{assert.equal(finInclusivo('2026-11-17',1),'2026-11-17');assert.equal(finInclusivo('2026-11-17',5),'2026-11-21');assert.equal(finInclusivo('2028-02-28',3),'2028-03-01');assert.equal(finInclusivo('2026-12-31',2),'2027-01-01');assert.throws(()=>finInclusivo('2026-02-30',1));assert.throws(()=>finInclusivo('2026-11-17',0));assert.equal(folioDeQR(JSON.stringify({folio:'E-23',tipo:'SICIP_CARGA_OOAD'})),'E-000023');});
test('recepción central valida permisos, fija el primer día y evita duplicados por reintento',async()=>{assert.equal((await call('/api/recepcion/documentos')).status,401);for(const mat of ['TESTADMIN','TESTUSER','TESTJEFE','TESTOOAD']){const r=await call('/api/login',mat,'POST',{matricula:mat,password:'PruebaSegura123!'});assert.equal(r.status,200,await r.clone().text());cookies[mat]=r.headers.get('set-cookie').split(';')[0];}assert.equal((await call('/api/recepcion/documentos','TESTUSER')).status,403);const d=capture();doc=await ok('/api/recepcion/documentos','TESTADMIN','POST',d);assert.equal(doc.fin,doc.inicio);assert.equal((await ok('/api/recepcion/documentos','TESTADMIN','POST',d)).id,doc.id);assert.equal((await call('/api/recepcion/documentos','TESTADMIN','POST',{...d,diasNaturales:2})).status,409);assert.equal((await call('/api/recepcion/documentos','TESTADMIN','POST',{...capture(),diasNaturales:0})).status,400);assert.equal((await DB.prepare('SELECT count(*) n FROM recepcion_documentos').first()).n,1);});
test('edición justificada deja auditoría, notifica y rechaza versiones vencidas',async()=>{const change={version:doc.version,inicio:doc.inicio,dias:2,tipo:'Licencia sin sueldo',descripcion:'Captura corregida',matricula:doc.matricula,motivo:'Se corrigió el documento con el original firmado.'};assert.equal((await call('/api/recepcion/documentos/'+doc.id,'TESTUSER','PUT',change)).status,403);doc=await ok('/api/recepcion/documentos/'+doc.id,'TESTADMIN','PUT',change);assert.equal(doc.fin,'2026-11-18');assert.equal((await call('/api/recepcion/documentos/'+doc.id,'TESTADMIN','PUT',change)).status,409);assert.ok((await ok('/api/recepcion/documentos/'+doc.id+'/historial')).eventos.some(e=>e.accion==='EDITAR'));assert.ok((await DB.prepare("SELECT id FROM notificaciones WHERE matricula='TESTUSER' AND event_key LIKE 'RECEPCION_EDITAR:%'").first()));const found=await ok('/api/recepcion/documentos?q=corregida');assert.equal(found.documentos[0].id,doc.id);});
test('derivación seleccionada es atómica, asigna carga, avisa y no admite otra derivación simultánea',async()=>{returned=await ok('/api/recepcion/documentos','TESTADMIN','POST',capture('Constancia médica'));const data={request_key:crypto.randomUUID(),destino:'TESTJEFE',documentos:[doc,returned].map(r=>({id:r.id,version:r.version})),observaciones:'Entrega de la jornada'};packet=await ok('/api/recepcion/envios','TESTADMIN','POST',data);assert.equal(packet.documentos.length,2);assert.match(packet.folio,/^E-\d{6}$/);assert.equal((await ok('/api/recepcion/envios','TESTADMIN','POST',data)).uuid,packet.uuid);assert.equal((await call('/api/recepcion/envios','TESTADMIN','POST',{...data,request_key:crypto.randomUUID()})).status,409);assert.equal((await call('/api/recepcion/envios/'+packet.folio,'TESTUSER')).status,404);assert.equal((await call('/api/recepcion/envios/'+packet.folio+'/documentos/'+doc.id,'TESTUSER','POST',{accion:'RECIBIR',version:1})).status,404);assert.ok((await ok('/api/recepcion/carga','TESTJEFE')).envios.some(e=>e.uuid===packet.uuid));assert.ok((await DB.prepare("SELECT id FROM notificaciones WHERE matricula='TESTJEFE' AND event_key LIKE 'DERIVAR:%'").first()));});
test('destinatario confirma y devuelve documento por documento; devuelve la custodia al emisor',async()=>{let i=packet.documentos.find(i=>i.documento===returned.id);packet=await ok('/api/recepcion/envios/'+packet.folio+'/documentos/'+returned.id,'TESTJEFE','POST',{accion:'DEVOLVER',version:i.version,motivo:'No fue incluido en la entrega física.'});returned=await ok('/api/recepcion/documentos/'+returned.id);assert.equal(returned.custodio,'TESTADMIN');assert.equal(returned.estado,'RECIBIDO');i=packet.documentos.find(i=>i.documento===doc.id);packet=await ok('/api/recepcion/envios/'+packet.folio+'/documentos/'+doc.id,'TESTJEFE','POST',{accion:'RECIBIR',version:i.version});doc=await ok('/api/recepcion/documentos/'+doc.id);assert.equal(doc.custodio,'TESTJEFE');assert.equal(doc.estado,'RECIBIDO');assert.equal((await call('/api/recepcion/envios/'+packet.folio+'/documentos/'+doc.id,'TESTJEFE','POST',{accion:'RECIBIR',version:i.version})).status,409);i=packet.documentos.find(i=>i.documento===doc.id);packet=await ok('/api/recepcion/envios/'+packet.folio+'/documentos/'+doc.id,'TESTJEFE','POST',{accion:'PENDIENTE_INCLUSION',version:i.version});i=packet.documentos.find(i=>i.documento===doc.id);await ok('/api/recepcion/envios/'+packet.folio+'/documentos/'+doc.id,'TESTJEFE','POST',{accion:'TRABAJADO',version:i.version});});
test('rederivación a OOAD exige acuse individual de Personal del OOAD y conserva el recorrido',async()=>{await DB.prepare("INSERT INTO unidades_servicio(clave,nombre,activo,version,actor,fecha) VALUES('OOAD','Departamento de Personal del OOAD',1,1,'TESTADMIN','2026-11-17')").run();await DB.prepare("INSERT INTO personal_unidades(matricula,unidad,version,actor,fecha) VALUES('TESTOOAD','OOAD',1,'TESTADMIN','2026-11-17')").run();doc=(await ok('/api/recepcion/carga','TESTJEFE')).documentos.find(r=>r.id===doc.id);forward=await ok('/api/recepcion/envios','TESTJEFE','POST',{request_key:crypto.randomUUID(),destino:'OOAD',documentos:[{id:doc.id,version:doc.version}]});assert.equal(forward.destino,'OOAD');assert.equal((await call('/api/recepcion/envios/'+forward.folio,'TESTUSER')).status,404);const i=forward.documentos[0];forward=await ok('/api/recepcion/envios/'+forward.folio+'/documentos/'+doc.id,'TESTOOAD','POST',{accion:'RECIBIR',version:i.version});assert.equal(forward.documentos[0].receptor,'TESTOOAD');doc=(await ok('/api/recepcion/carga','TESTOOAD')).documentos.find(r=>r.id===doc.id);assert.equal(doc.custodio,'TESTOOAD');await ok('/api/recepcion/envios','TESTOOAD','POST',{request_key:crypto.randomUUID(),destino:'TESTADMIN',documentos:[{id:doc.id,version:doc.version}]});assert.ok((await ok('/api/recepcion/documentos/'+doc.id+'/historial')).eventos.filter(e=>e.accion==='DERIVAR').length===3);});
test('bandeja busca nombres y matrículas, consolida documentos y no deja a un trabajador consultar a otro',async()=>{const people=await ok('/api/recepcion/buscar?q=Laura');assert.equal(people.personas[0].matricula,'TESTJEFE');const data=await ok('/api/personal/bandeja?matricula=TESTUSER');assert.equal(data.persona.matricula,'TESTUSER');assert.ok(data.registros.some(r=>r.id==='rc:'+doc.id));assert.equal((await call('/api/personal/bandeja?matricula=TESTADMIN','TESTUSER')).status,403);});
test('importación histórica es repetible y conserva en línea las correcciones posteriores',async()=>{legacy=[{name:'test/LEGACY1',fields:Object.fromEntries(Object.entries({tipo:'Otro documento',trabajadorMatricula:'TESTUSER',trabajadorNombre:'Nombre antiguo',fechaInicio:'2026-11-17',diasNaturales:'1',fechaTermino:'2026-11-18',fechaRecepcion:'2026-11-17T15:00:00Z',recibidoPor:'TESTADMIN'}).map(([k,v])=>[k,{stringValue:v}]))}];let result=await ok('/api/recepcion/importar','TESTADMIN','POST',{});assert.equal(result.importados,1);result=await ok('/api/recepcion/importar','TESTADMIN','POST',{});assert.equal(result.importados,0);const r=await ok('/api/recepcion/documentos/legacy-LEGACY1');assert.equal(r.fin,'2026-11-17');assert.equal(r.nombre,'Trabajador de prueba');});
test('la cola de avisos prepara y entrega correo vinculado de la asignación con transporte simulado',async()=>{const {dispatch}=await import('../src/notificaciones-dispatch.mjs');const sent=[];await dispatch({DB,RESEND_API_KEY:'synthetic-only',MAIL_FROM:'SICIP <no-reply@example.test>'},{limit:100,send:async(url,opts)=>{assert.equal(url,'https://api.resend.com/emails');sent.push(JSON.parse(opts.body));return Response.json({id:'synthetic-mail'},{status:200});}});assert.ok(sent.some(r=>r.to.includes('testjefe@example.org')&&r.subject==='Documentación asignada para revisión'));assert.ok((await DB.prepare("SELECT id FROM notificacion_envios WHERE canal='EMAIL' AND destino='testjefe@example.org' AND estado='ACEPTADO_PROVEEDOR'").first()));});
test('recepción manual conserva el folio capturado y asigna folios cortos únicos cuando no tiene',async()=>{const data={request_key:crypto.randomUUID(),trabajadorMatricula:'TESTUSER',tipo:'Documento sin folio',fechaInicio:'2026-11-17',diasNaturales:1};const a=await ok('/api/recepcion/documentos','TESTADMIN','POST',data);assert.match(a.folio,/^RM-\d{6,}$/);const again=await ok('/api/recepcion/documentos','TESTADMIN','POST',data);assert.equal(again.folio,a.folio);const b=await ok('/api/recepcion/documentos','TESTADMIN','POST',{...data,request_key:crypto.randomUUID()});assert.equal(Number(b.folio.slice(3)),Number(a.folio.slice(3))+1);const own={...data,request_key:crypto.randomUUID(),folioReferencia:' OF-2026/123 '};const c=await ok('/api/recepcion/documentos','TESTADMIN','POST',own);assert.equal(c.folio,'OF-2026/123');assert.ok((await ok('/api/recepcion/documentos?q=OF-2026%2F123')).documentos.some(r=>r.id===c.id));assert.equal((await call('/api/recepcion/documentos','TESTADMIN','POST',{...own,request_key:crypto.randomUUID()})).status,409);assert.equal((await call('/api/recepcion/documentos','TESTADMIN','POST',{...own,request_key:crypto.randomUUID(),folioReferencia:'a'.repeat(81)})).status,400);});
test('acuse por folio, envío inmediato y reporte del emisor por día local y destino',async()=>{
 const folio='D-PRUEBA-QR';
 await DB.prepare('INSERT INTO documentos_recibidos VALUES(?,?,?,?,?,?)').bind(folio,'OFICIO','TEST-QR','TESTUSER','TESTADMIN','2026-11-01T15:00:00.000Z').run();
 const path='/api/recepcion/acuse-derivable';
 assert.equal((await call(path,'TESTUSER','POST',{folio})).status,403);
 const r=await ok(path,'TESTADMIN','POST',{folio});
 assert.deepEqual(await ok(path,'TESTADMIN','POST',{folio}),r);
 const data={request_key:crypto.randomUUID(),destino:'TESTJEFE',documentos:[r]};
 const e=await ok('/api/recepcion/envios','TESTADMIN','POST',data);
 assert.equal((await call(path,'TESTADMIN','POST',{folio})).status,409);
 const second=await ok('/api/recepcion/documentos','TESTADMIN','POST',capture('Segundo oficio'));
 const otro=await ok('/api/recepcion/envios','TESTADMIN','POST',{...data,request_key:crypto.randomUUID(),documentos:[{id:second.id,version:second.version}]});
 for(const item of [e,otro])await DB.prepare('UPDATE recepcion_envios SET fecha=? WHERE uuid=?').bind('2026-11-12T06:59:00.000Z',item.uuid).run();
 const base='/api/recepcion/mis-derivaciones?fecha=2026-11-11';
 assert.equal((await ok(base)).destinos.find(d=>d.destino==='TESTJEFE').cantidad,2);
 const docs=(await ok(base+'&destino=TESTJEFE')).documentos;
 assert.equal(docs.length,2);assert.equal(docs[0].snapshot.folio,folio);
 assert.equal((await ok(base+'&destino=TESTJEFE','TESTJEFE')).documentos.length,0);
 assert.equal((await ok(base+'&destino=OOAD')).documentos.length,0);
 assert.equal((await ok(base.replace('11-11','11-12')+'&destino=TESTJEFE')).documentos.length,0);
 assert.equal((await call(base.replace('11-11','11-31'))).status,400);
});
test('recepción filtra por unidad del trabajador aunque reciba otra unidad',async()=>{
 DB.db.exec(`INSERT INTO unidades_servicio VALUES('H9','Hospital 9',1,1,'TESTADMIN','2026-12-01');
 INSERT OR REPLACE INTO personal_unidades VALUES('TESTUSER','H9',1,'TESTADMIN','2026-12-01');
 INSERT OR REPLACE INTO personal_unidades VALUES('TESTJEFE','OOAD',1,'TESTADMIN','2026-12-01');`);
 const a=await ok('/api/recepcion/documentos','TESTADMIN','POST',capture('Unidad A'));
 const b=await ok('/api/recepcion/documentos','TESTADMIN','POST',{...capture('Unidad B'),trabajadorMatricula:'TESTJEFE'});
 const pref='/api/unidades/preferencias',docs='/api/recepcion/documentos',carga='/api/recepcion/carga';
 let version=(await ok(pref)).version;
 async function elegir(claves){version=(await ok(pref,'TESTADMIN','PUT',{claves,version})).version;}
 await elegir(['H9']);
 for(const path of [docs,carga]){
  const data=await ok(path);
  assert.equal(data.documentos.find(x=>x.id===a.id).unidad_nombre,'Hospital 9');
  assert.ok(data.documentos.every(x=>x.unidad_trabajador==='H9'));
  assert.ok(!data.tipos.includes('Unidad B'));
 }
 const reporte='/api/recepcion/mis-derivaciones?fecha=2026-11-11';
 assert.equal((await ok(reporte+'&destino=TESTJEFE')).documentos.length,2);
 await elegir(['OOAD']);
 assert.equal((await ok(reporte)).destinos.length,0);
 assert.equal((await ok(reporte+'&destino=TESTJEFE')).documentos.length,0);
 assert.ok((await ok(docs)).documentos.some(x=>x.id===b.id));
 assert.ok(!(await ok(docs)).documentos.some(x=>x.id===a.id));
 await elegir(['__SIN_UNIDAD__']);
 assert.ok((await ok(docs)).documentos.every(x=>!x.unidad_trabajador));
 await elegir(null);
 assert.ok((await ok(docs)).documentos.some(x=>x.id===a.id));
});
test('QR de CB-14 solo recibe la versión vigente, sin duplicar acuses ni devolver el sueldo',async()=>{
 const uuid=crypto.randomUUID(),folio='CB-'+uuid.replaceAll('-','').toUpperCase()+'-1';
 assert.equal(folioDeQR(folio),folio);
 DB.db.prepare("INSERT INTO confianza_b(uuid,datos,version,operador,actualizado) VALUES(?,?,1,'TESTADMIN','2026-12-01')").run(uuid,JSON.stringify({nombre:'PRUEBA',matricula:'TESTUSER',inicio:'2027-01-01',sueldo:1}));
 const path='/api/seguimiento/documento?folio='+folio;
 assert.equal((await call(path,'TESTUSER')).status,403);
 const r=await ok(path);
 assert.equal(r.matricula,'TESTUSER');
 assert.equal(r.sueldo,undefined);
 const recibir=()=>ok('/api/seguimiento/recepcion','TESTADMIN','POST',{folio,matricula:'TESTUSER'});
 const first=await recibir();
 assert.equal(first.recibido,true);
 assert.deepEqual((await recibir()).acuse,first.acuse);
 assert.ok((await ok('/api/recepcion/acuse-derivable','TESTADMIN','POST',{folio})).id);
 DB.db.prepare('UPDATE confianza_b SET version=2 WHERE uuid=?').run(uuid);
 assert.equal((await call(path)).status,409);
 DB.db.prepare('UPDATE confianza_b SET eliminado=1 WHERE uuid=?').run(uuid);
 assert.equal((await call(path)).status,404);
});
test('solo registro del OOAD se aplica por cuenta y no silencia las derivaciones personales',async()=>{
 DB.db.exec(`INSERT INTO settings VALUES('recepcion:ooad:solo_registro:TESTOOAD','1');
 INSERT OR REPLACE INTO personal_unidades VALUES('TESTADMIN','OOAD',1,'TESTADMIN','2026-12-01');`);
 async function enviar(destino){
  const doc=await ok('/api/recepcion/documentos','TESTADMIN','POST',capture());
  const envio=await ok('/api/recepcion/envios','TESTADMIN','POST',{request_key:crypto.randomUUID(),destino,documentos:[{id:doc.id,version:doc.version}]});
  assert.equal(envio.documentos.length,1);
  return DB.db.prepare('SELECT matricula,expandida FROM notificaciones WHERE event_key LIKE ? ORDER BY matricula').all('DERIVAR:'+envio.uuid+':%').map(x=>[x.matricula,x.expandida]);
 }
 assert.deepEqual(await enviar('OOAD'),[['TESTADMIN',0],['TESTOOAD',1]]);
 assert.deepEqual(await enviar('TESTOOAD'),[['TESTOOAD',0]]);
});
test('cancelar conserva el oficio, revierte custodia y excluye el envío de la relación diaria',async()=>{
 const root='/api/recepcion/',r=await ok(root+'documentos','TESTADMIN','POST',capture('Prueba cancelación'));
 const send=version=>ok(root+'envios','TESTADMIN','POST',{request_key:crypto.randomUUID(),destino:'TESTUSER',documentos:[{id:r.id,version}]});
 const e=await send(r.version),url=root+'envios/'+e.folio, cancel={accion:'CANCELAR',motivo:'Destinatario incorrecto'};
 assert.equal((await call(url,'TESTUSER','POST',cancel)).status,403);
 for(let i=0;i<2;i++)assert.equal((await ok(url,'TESTADMIN','POST',cancel)).cancelado,true);
 const row=await DB.prepare('SELECT * FROM recepcion_documentos WHERE id=?').bind(r.id).first();
 assert.equal(row.estado,'RECIBIDO');assert.equal(row.envio,null);assert.equal(row.custodio,'TESTADMIN');
 const fecha=new Date(Date.parse(e.fecha)-7*3600000).toISOString().slice(0,10);
 assert(!(await ok(root+'mis-derivaciones?fecha='+fecha+'&destino=TESTUSER')).documentos.some(x=>x.remesa===e.folio));
 const next=await send(row.version),newUrl=root+'envios/'+next.folio;
 await ok(newUrl+'/documentos/'+r.id,'TESTUSER','POST',{version:1,accion:'RECIBIR'});
 assert.equal((await call(newUrl,'TESTADMIN','POST',cancel)).status,409);
});
test('dotación valida catálogos, fecha, acceso y relaciones por destinatario',async()=>{
 const url='/api/recepcion/dotacion',data={matricula:'TESTUSER',destino:'TESTJEFE',tipo:'Solicitud',subcomision:'Bolsa de Trabajo',movimiento:'Cambio de Turno',fecha:'1990-01-01',request_key:crypto.randomUUID()};
 const post=d=>ok(url,'TESTADMIN','POST',d);
 assert.equal((await call(url,'TESTUSER')).status,403);
 assert.equal((await call(url,'TESTADMIN','POST',{...data,subcomision:'Becas'})).status,400);
 const a=await post(data),b=await post({...data,request_key:crypto.randomUUID(),destino:'TESTUSER'});
 assert.notEqual(a.fecha,data.fecha);assert.equal((await post(data)).id,a.id);
 const avisos=await DB.prepare('SELECT * FROM notificaciones WHERE event_key=?').bind('DOTACION_RECIBIDA:'+data.request_key).all();
 assert.equal(avisos.results.length,1);
 const aviso=avisos.results[0];
 assert.equal(aviso.matricula,'TESTUSER');assert.equal(aviso.fecha,a.fecha);
 assert.match(aviso.mensaje,/Oficina de Dotación de Recursos Humanos recibió tu trámite de Bolsa de Trabajo · Cambio de Turno/);
 assert.ok(aviso.mensaje.includes('MD-'+String(a.id).padStart(6,'0')));
 assert.match(aviso.mensaje,/a las \d\d:\d\d/);
 const rel={ids:[a.id,b.id],request_key:crypto.randomUUID()};
 assert.equal((await call(url,'TESTADMIN','POST',rel)).status,409);
 const c=await post({...data,request_key:crypto.randomUUID()});rel.ids=[a.id,c.id];
 for(let i=0;i<2;i++)assert.equal((await post(rel))[0].relacion,rel.request_key);
 assert.equal((await ok(url+'?relacion='+rel.request_key)).length,2);
 assert.equal((await ok(url+"?recibidas=1","TESTJEFE")).length,1);assert.equal((await ok(url+"?recibidas=1&relacion="+rel.request_key,"TESTUSER")).length,0);
});
