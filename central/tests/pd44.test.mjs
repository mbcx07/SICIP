import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';import {database,seed,fixture,firestoreMock} from './d1-adapter.mjs';import {quincenaFecha,validarPD44,REPORTES} from '../src/pd44-domain.mjs';import {pd44HTML} from '../src/pd44-print.mjs';
const DB=database();DB.db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));const cut='33333333-3333-4333-8333-333333333333',data=fixture();for(const p of data.personas){p.categoria_padron='Enfermería';p.departamento_nombre_padron='Unidad de prueba';}await seed(DB,data,cut,true);const env={DB,ASSETS:{fetch:()=>new Response('asset')}};globalThis.fetch=firestoreMock(async()=>Response.json([]));let admin,user,chief,r;
async function api(path,method='GET',data,cookie=admin){return worker.fetch(new Request('https://sicip.test'+path,{method,headers:{Origin:'https://sicip.test',...(cookie?{Cookie:cookie}:{}),'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})}),env,{});}
const input=()=>({request_key:crypto.randomUUID(),matricula:'TESTUSER',corte:cut,operacion:'REINTEGRO',concepto:'35',del:'2025-01-01',al:'2025-01-15',quincena_proceso:'2026020',motivo_fuente:'No existe el corte histórico; contraste documental',motivo:'Descuento a revisar',fundamento:'Política 5.1.26',jefe:'TESTADMIN',ooad:'OOAD Baja California Sur',dependencia:'Unidad de prueba',anexos:1});
async function action(accion,extra={},cookie=admin){const res=await api('/api/pd44/'+r.uuid+'/accion','POST',{version:r.version,accion,...extra},cookie);if(res.ok)r=await res.json();return res;}
test('PD44 valida fechas reales, quincena de incidencia y quincena de proceso independiente',()=>{assert.equal(quincenaFecha('2026-01-15'),'2026001');assert.equal(quincenaFecha('2026-01-16'),'2026002');assert.throws(()=>quincenaFecha('2026-02-30'));assert.equal(validarPD44(input()).quincena_incidencia,'2025001');assert.throws(()=>validarPD44({...input(),quincena_proceso:'2026025'}));assert.throws(()=>validarPD44({...input(),al:'2024-12-31'}));});
test('PD44 requiere sesión; Personal captura, trabajador y jefe no modifican',async()=>{assert.equal((await api('/api/pd44','GET',null,'')).status,401);for(const m of ['TESTADMIN','TESTUSER','TESTJEFE']){const res=await api('/api/login','POST',{matricula:m,password:'PruebaSegura123!'},'');const cookie=res.headers.get('set-cookie').split(';')[0];if(m==='TESTADMIN')admin=cookie;else if(m==='TESTUSER')user=cookie;else chief=cookie;}assert.equal((await api('/api/pd44','POST',input(),user)).status,403);assert.equal((await api('/api/pd44','POST',input(),chief)).status,403);assert.equal((await api('/api/pd44/personas?q=trab','GET',null,user)).status,403);});
test('PD44 usa corte explícito, no sustituye histórico silenciosamente ni expone datos privados',async()=>{const missing=await(await api('/api/pd44/trabajador?matricula=TESTUSER&quincena=2025001')).json();assert.equal(missing.sin_corte,true);const found=await(await api('/api/pd44/trabajador?matricula=TESTUSER&quincena=2025001&corte='+cut)).json();assert.equal(found.fuente_distinta,true);assert.equal(found.persona.categoria,'Enfermería');assert.equal(found.persona.privado,undefined);assert.equal((await api('/api/pd44','POST',{...input(),motivo_fuente:''})).status,400);});
test('PD44 guarda con folio breve, autor real y solicitud repetida idempotente',async()=>{const d=input(),res=await api('/api/pd44','POST',d);assert.equal(res.status,201);r=await res.json();assert.equal(r.folio,'R-000001');assert.equal(r.creator,'TESTADMIN');assert.equal(r.snapshot.nombre,'Trabajador de prueba');assert.equal(r.analisis.estado,'SIN_ANALISIS');assert.equal(r.snapshot.privado,undefined);const retry=await(await api('/api/pd44','POST',d)).json();assert.equal(retry.uuid,r.uuid);assert.equal((await DB.prepare('SELECT count(*) n FROM pd44_solicitudes').first()).n,1);});
test('PD44 trabajador ve sólo sus solicitudes; historial y archivos respetan matrícula',async()=>{const own=await(await api('/api/pd44','GET',null,user)).json();assert.equal(own.reclamaciones.length,1);assert.equal((await api('/api/pd44/'+r.uuid+'/accion','POST',{accion:'ENVIAR',version:r.version},user)).status,403);assert.equal((await api('/api/pd44/'+r.uuid,'GET',null,chief)).status,404);});
test('PD44 rechaza PDF falso; adjunta y descarga sólo para dueño o Personal',async()=>{const path='/api/pd44/'+r.uuid+'/adjuntos';assert.equal((await api(path,'POST',{nombre:'bad.pdf',data:btoa('texto')})).status,400);const raw='%PDF-1.4\nsynthetic',res=await api(path,'POST',{nombre:'soporte.pdf',data:btoa(raw)});assert.equal(res.status,201);const {id}=await res.json();assert.equal((await api('/api/pd44/adjuntos/'+id,'GET',null,chief)).status,404);const f=await api('/api/pd44/adjuntos/'+id,'GET',null,user);assert.equal(await f.text(),raw);assert.match(f.headers.get('content-disposition'),/^attachment/);});
test('PD44 recepción no permite borrador; envío genera tránsito y recepción única con acuse',async()=>{assert.equal((await api('/api/seguimiento/recepcion','POST',{folio:r.folio,matricula:r.matricula})).status,409);assert.equal((await action('ENVIAR')).status,200);assert.equal((await DB.prepare("SELECT count(*) n FROM notificaciones WHERE titulo='Solicitud en tránsito'").first()).n,1);const short=await(await api('/api/seguimiento/documento?folio=R-1')).json();assert.equal(short.folio,r.folio);for(let i=0;i<2;i++)assert.equal((await api('/api/seguimiento/recepcion','POST',{folio:r.folio,matricula:r.matricula})).status,200);r=await(await api('/api/pd44/'+r.uuid)).json();assert.equal(r.estado,'RECIBIDA_PERSONAL');assert.equal((await DB.prepare("SELECT count(*) n FROM notificaciones WHERE event_key LIKE 'RECIBIR:R-000001:%'").first()).n,1);assert.equal((await DB.prepare("SELECT count(*) n FROM pd44_eventos WHERE accion='RECIBIR'").first()).n,1);const own=await(await api('/api/mis-tramites','GET',null,user)).json();assert.ok(own.registros.some(x=>x.folio===r.folio&&x.recepcion.includes('Entrega registrada')));});
test('PD44 asigna sin cambiar estado y rechaza cuentas sin permiso',async()=>{
 const estado=r.estado
 assert.equal((await action('ASIGNAR',{analista:'TESTUSER',derivacion:'2026-12-01'})).status,400)
 assert.equal((await action('ASIGNAR',{analista:'TESTADMIN',derivacion:'2026-12-01'})).status,200)
 assert.equal(r.payload.asignacion.matricula,'TESTADMIN')
 assert.equal(r.estado,estado)
})
test('PD44 conflicto concurrente conserva versión y no duplica notificaciones',async()=>{const version=r.version;assert.equal((await action('REVISAR')).status,200);const res=await api('/api/pd44/'+r.uuid+'/accion','POST',{version,accion:'REVISAR'});assert.equal(res.status,409);});
test('PD44 almacena cinco reportes por grupo; rechaza un sexto y congela tras resolución',async()=>{const reportes=Object.fromEntries(Object.entries(REPORTES).map(([g,fields])=>[g,Array.from({length:5},(_,i)=>Object.fromEntries(fields.map(f=>[f,f==='MATRÍCULA'?'TESTUSER':'dato '+i])))]));assert.equal((await action('REPORTES',{reportes})).status,200);assert.equal(r.payload.reportes.fijos.length,5);assert.equal((await action('REPORTES',{reportes:{fijos:[...reportes.fijos,{}]}})).status,400);assert.equal((await action('PROCEDENTE')).status,400);assert.equal((await action('PROCEDENTE',{resolucion:'Procede ajuste documental',atencion:'2026-11-06'})).status,200);assert.equal((await action('REPORTES',{reportes})).status,409);});
test('PD44 SIAP y conclusión requieren evidencia, no suponen pago',async()=>{assert.equal((await action('CONCLUIR',{conclusion:'x'})).status,409);assert.equal((await action('ACTUALIZAR_SIAP',{referencia_siap:'acuse'})).status,400);assert.equal((await action('ACTUALIZAR_SIAP',{referencia_siap:'acuse sintético',confirmado:true})).status,200);assert.equal((await action('CONCLUIR')).status,400);assert.equal((await action('CONCLUIR',{conclusion:'Ajuste incluido; reflejo de pago se comprobará aparte'})).status,200);assert.ok(r.payload.actualizo);});
test('PD44 impresión oficial mantiene dos caras y no imprime estados internos o análisis pendiente',()=>{const html=pd44HTML({...r,payload:{...r.payload,motivo:'<script>alert(1)</script>'}},{qr:'<img src="data:image/png;base64,AA==">'});assert.equal((html.match(/<section class="page/g)||[]).length,2);assert.ok(html.includes('REPORTE 5'));assert.ok(html.includes('1A74-009-141'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('PENDIENTE_TABULADOR'));assert.ok(!html.includes('CONCLUIDA'));assert.ok(html.includes('width:10mm'));});

test('PD44 devoluciones conservan historial y exigen nueva recepción; no permiten inyectar reportes al enviar',async()=>{r=await(await api('/api/pd44','POST',input())).json();assert.equal((await action('ENVIAR',{reportes:{fijos:[{}]}})).status,400);await action('ENVIAR');await api('/api/seguimiento/recepcion','POST',{folio:r.folio,matricula:r.matricula});r=await(await api('/api/pd44/'+r.uuid)).json();await action('DEVOLVER',{motivo:'Corregir soporte documental'});assert.equal((await DB.prepare('SELECT count(*) n FROM documentos_recibidos WHERE folio=?').bind(r.folio).first()).n,0);await action('ENVIAR');for(let i=0;i<2;i++)assert.equal((await api('/api/seguimiento/recepcion','POST',{folio:r.folio,matricula:r.matricula})).status,200);assert.equal((await DB.prepare("SELECT count(*) n FROM pd44_eventos WHERE solicitud=? AND accion='RECIBIR'").bind(r.uuid).first()).n,2);assert.equal((await DB.prepare("SELECT count(*) n FROM notificaciones WHERE event_key LIKE ?").bind('RECIBIR:'+r.folio+':%').first()).n,2);});
test('Histórico PD44 preserva folio y restringe consultas a administración',async()=>{
 const row={FOLIO:12345,NOMBRE:'PRUEBA'};
 DB.db.prepare('INSERT INTO pd44_historico VALUES (?,?,?)').run(row.FOLIO,'123 prueba',JSON.stringify(row));
 for(const cookie of [chief,user])assert.equal((await api('/api/pd44/historico','GET',null,cookie)).status,403);
 for(const q of ['12345','PRUEBA','123'])assert.deepEqual(await (await api('/api/pd44/historico?q='+q)).json(),{total:1,registros:[row]});
 assert.equal((await api('/api/pd44/historico?offset=-1')).status,400);
});
test('PD44 original registra el periodo reclamado con el padrón activo y conserva el operador',async()=>{
 const b={...input(),original:true,levanta:'TESTADMIN',anio:'2025',soporte:'TARJETON, SARB Y CONTRATO',fundamento:'',quincena_proceso:'',operacion:'',motivo_fuente:''};
 assert.equal((await api('/api/pd44','POST',{...b,levanta:'DESCONOCIDA'})).status,400);
 assert.throws(()=>validarPD44({...b,soporte:''}));
 const row=await (await api('/api/pd44','POST',b)).json();
 assert.equal(row.creator,'TESTADMIN');assert.equal(row.payload.levanta,'TESTADMIN');
 assert.equal(row.payload.quincena_incidencia,'2025001');
 assert.equal((await (await api('/api/pd44','POST',b)).json()).uuid,row.uuid);
 const html=pd44HTML(row,{qr:'<img alt="QR">'});assert.match(html,/TARJETON, SARB Y CONTRATO/);
 assert.equal(html.match(/<section class="page">/g).length,2);
 assert.equal(html.match(/alt="QR"/g).length,1);
 assert.doesNotMatch(html,/<\?php|@[A-Z0-9_]+@/);
});
test('Relación PD44 de cien casos, recepción única, asignación, resolución y cierre',async()=>{
 DB.db.exec("INSERT INTO unidades_servicio VALUES('H1','Hospital 1',1,1,'TESTADMIN','2026-12-01')");
 const b={...input(),original:true,levanta:'TESTADMIN',anio:'2025',soporte:'TARJETON, SARB Y CONTRATO',unidad:'H1'};
 const first=await(await api('/api/pd44','POST',b)).json();
 const batch=async (action,data)=>{
  const res=await api('/api/pd44/flujo/'+action,'POST',data);
  const obj=await res.json();assert.equal(res.status,200,JSON.stringify(obj).slice(0,180));return obj;
 };
 const items=[];
 for(let i=0;i<100;i++){
  const id=1000+i;items.push({id,version:1});
  DB.db.prepare("INSERT INTO pd44_solicitudes SELECT ?,?, ?,matricula,corte,quincena,payload,snapshot,'ENVIADA',1,creator,created_at,updated_at FROM pd44_solicitudes WHERE uuid=?").run(id,crypto.randomUUID(),crypto.randomUUID(),first.uuid);
 }
 const envio=await batch('OOAD',{casos:items});
 const codigo=envio.relacion.codigo;
 assert.equal((await api('/api/pd44/flujo/recibir','POST',{codigo},user)).status,403);
 assert.equal((await batch('recibir',{codigo})).cantidad,100);
 assert.ok((await batch('recibir',{codigo})).repetida);
 assert.equal(DB.db.prepare("SELECT count(*) n FROM documentos_recibidos WHERE folio LIKE 'R-001%'").get().n,100);
 const a=await batch('ASIGNAR',{casos:items.map(x=>({...x,version:3})),analista:'TESTADMIN'});
 assert.equal(a.relacion.casos.length,100);
 await batch('resolver',{casos:[{id:1001,version:4}],resultado:'Procedente',respuesta:'Se autoriza',quincena:'2027001'});
 const retorno=await batch('UNIDAD',{casos:[{id:1001,version:5}]});
 await batch('recibir',{codigo:retorno.relacion.codigo});
 assert.equal(DB.db.prepare('SELECT estado FROM pd44_solicitudes WHERE id=1001').get().estado,'CONCLUIDA');
 assert.equal((await (await api('/api/pd44?q=R-001001&unidad=H1&analista=testadmin')).json()).total,1);
});
test('El OOAD se identifica por adscripción 03DL y la unidad por quien elaboró',async()=>{
 const {contextoPD44,alcancePD44}=await import('../src/pd44-flujo.mjs');
 const u={matricula:'OPERADOR',rol:'AREA_PERSONAL',accesosDefinidos:true,accesos:['personal.reclamaciones','personal.recepcion']};
 const ctx=dep=>contextoPD44({},()=>({first:async()=>({dep,unidad:'H1',nombre:'Hospital 1'})}),u);
 const central=await ctx('03dl030001');
 assert.ok(central.recibe&&central.analiza);
 const unit=await ctx('03HF010000');
 assert.equal(unit.recibe,false);
 const [sql,args]=alcancePD44(unit,u);
 const matches=clave=>DB.db.prepare('SELECT 1 FROM (SELECT ? snapshot) WHERE '+sql).get(JSON.stringify({unidad_clave:clave}),...args);
 assert.ok(matches('H1'));assert.ok(!matches('H2'));
 const worker=await contextoPD44({},null,{rol:'TRABAJADOR',departamento:'03DL'});
 assert.equal(worker.central,false);
});
