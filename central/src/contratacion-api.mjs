import {validarExtra} from './asistencia-control.mjs'
import {especiales,saldoMes,gastoEspecial} from './especiales.mjs'
import {nombresPrograma} from './programas-unidades.mjs'
import {clavePresupuestal} from './cobertura-gastos.mjs'
import {esAdmin,puede} from './accesos.mjs';
import {costoCobertura} from './cobertura-costos.mjs';
import {consulta,criterios,horasSQL,cruceSQL,bloqueoPago,requierePago,pagoNivelacionSQL} from './cobertura-consulta.mjs';
import {programa,avisoHoras} from './cobertura-reglas.mjs';
import {unidadTrabajador,filtroUnidades,unidadExpr} from './unidades.mjs';
import {jornadaPersonal} from './personal-jornadas.mjs';
import {avisoSQL,estadoSolicitud} from './notificaciones-core.mjs';
import {configAPI,quincenaDe} from './contratacion-config.mjs';
import {horarioPlaza,horasPrograma,check,sanitize,STAFF,DESK,catalog} from './contratacion-domain.mjs';
const unpack=row=>({...row,folio:'C-'+String(row.id).padStart(6,'0'),payload:JSON.parse(row.payload),snapshot:JSON.parse(row.snapshot),plan:JSON.parse(row.plan)});
export async function coverageAPI(request,env,helpers){
 const {session,account,cleanUser,body,current,run,json,assert}=helpers,url=new URL(request.url),path=url.pathname,method=request.method;
 let user=await session(request,env);assert(STAFF.has(user.rol),403,'Tu perfil no permite gestionar coberturas.');
 if(method!=='GET'){const raw=await account(user.matricula);assert(raw?.activo===true,403,'Cuenta inactiva.');user=cleanUser(raw,user.matricula);assert(STAFF.has(user.rol),403,'Tu perfil no permite gestionar coberturas.');}
 const configured=await configAPI(request,env,helpers,user);if(configured)return configured;
 const db=(sql,...args)=>run(env,sql,...args)
 if(path==='/api/contratacion/circular.pdf'&&method==='GET'){
  const pdf=await db("SELECT value FROM settings WHERE key='circular:00459_GD'").first()
  assert(pdf,404,'Circular no disponible.')
  return new Response(Uint8Array.from(atob(pdf.value),c=>c.charCodeAt(0)),{headers:{'Content-Type':'application/pdf','Content-Disposition':'inline; filename="00459_GD.pdf"','Cache-Control':'private, no-store'}})
 }
 if(path==='/api/contratacion/consulta'&&method==='GET')return json(await consulta(url,db,assert,esAdmin(user)))
 const canRead=row=>esAdmin(user)||row.creator===user.matricula;
 async function resolve(input,cutId,draft=true,creator=user.matricula){
  assert(!input?.descansos_titular||Array.isArray(input.descansos_titular)&&input.descansos_titular.every(n=>Number.isInteger(n)&&n>=0&&n<=6),400,'Descansos del titular inválidos.');assert(!input?.descansos_suplente||Array.isArray(input.descansos_suplente)&&input.descansos_suplente.every(n=>Number.isInteger(n)&&n>=0&&n<=6),400,'Descansos del suplente inválidos.');const d=sanitize(input);const unidadServicio=d.motivo==='PLAZA_VACANTE'?null:await unidadTrabajador(env,run,d.titular||d.suplente);if(unidadServicio&&!programa(d)&&d.motivo!=='PLAZA_VACANTE')d.unidad=unidadServicio.nombre;let cut=await current(env,cutId);if(d.inicio){const q=quincenaDe(d.inicio);assert(q,400,'Fecha inicial inválida.');if(cut.quincena!==q){const detected=await run(env,"SELECT id FROM cortes WHERE quincena=? AND status='VALIDADO' ORDER BY created_at DESC LIMIT 1",q).first();assert(detected,409,'No está cargada la base de la quincena '+q+'. Cárgala en Administración.');cut=await current(env,detected.id);}}for(const role of ['titular','suplente'])if(!(d.tipo==='CONTRATO'&&role==='suplente')&&input['descansos_'+role]==null&&d[role]){const p=await jornadaPersonal(env,run,d[role],cut.id,role==='titular'?d.plaza||'':'');if(p)d['descansos_'+role]=p.payload.descansos.map(n=>(n+1)%7);}const get=async(table,column,key)=>key?await run(env,`SELECT json FROM ${table} WHERE corte=? AND ${column}=?`,cut.id,key).first():null;
  const pendiente=await bloqueoPago(db,d)
  assert(!pendiente,409,pendiente)
  const [z,t,s]=await Promise.all([get('plazas','plaza',d.plaza),get('personas','matricula',d.titular),get('personas','matricula',d.suplente)]);if(d.plaza)assert(z,400,'La plaza no existe en el corte de origen.');if(d.titular)assert(t,400,'El titular no existe en el padrón del corte.');if(d.suplente)assert(s,400,'El suplente no existe en el padrón del corte.');
  const plaza=z?JSON.parse(z.json):null,titular=t?JSON.parse(t.json):null,suplente=s?JSON.parse(s.json):null;
  if(plaza&&!programa(d)){
   if(d.titular){
    const turno=await jornadaPersonal(env,run,d.titular,cut.id,d.plaza)
    if(turno)d.descansos_titular=turno.payload.descansos.map(n=>(n+1)%7)
   }
   const horario=horarioPlaza(plaza)
   d.horario=horario.horario
   d.horario_codigo=horario.horario_codigo
   if(d.tipo!=='TIEMPO_EXTRA')d.horas_dia=horario.horas_dia
  }
  if(programa(d)&&d.jornada_id.startsWith('CAL27-')){
   d.horas_dia=horasPrograma(d)
   if(d.horario_codigo)d.horario=horarioPlaza({horario_codigo:d.horario_codigo}).horario
   assert(d.horas_dia||draft&&!d.horario,400,'Completa el horario del programa con una entrada y una salida válidas.')
  }
  const rules=draft&&d.tipo!=='TIEMPO_EXTRA'?{}:await criterios(db,{...d,corte:cut.id},plaza,suplente)
  if(draft&&rules.bloqueoHorario)assert(false,400,rules.bloqueoHorario)
  if(draft&&rules.bloqueoNivel)assert(false,400,rules.bloqueoNivel)
  const result=check(d,{plaza,titular,suplente,...rules},draft);assert(!result.errors.length,400,result.errors.join(' '));
  await validarExtra(db,d,result.plan,assert,plaza?.turno_codigo)
  const person=p=>p?{matricula:p.matricula,nombre:p.nombre,categoria:p.categoria_padron,puesto:p.puesto_padron,tipo_contratacion:p.tipo_contratacion_codigo}:null;
  let costo=null
  try{costo=costoCobertura(d,result.plan,{plaza,suplente})}catch(error){if(!draft)assert(false,400,error.message)}
  if(!draft&&d.tipo==='GUARDIA_FESTIVA')assert(costo,400,'Revisa las horas de la plaza y la tarifa de quien cubre la guardia.')
  const unidadGasto=await unidadTrabajador(env,run,creator)
  if(!draft&&programa(d))assert(costo,400,'Falta la tarifa de tiempo extra para el puesto de quien cubre. Consulta a Personal.')
  const firmantes={};for(const [role,key]of [['jefe','firmante_jefe'],['dependencia','firmante_dependencia']]){if(d[key]){const raw=await get('personas','matricula',d[key]);assert(raw,400,'El firmante no existe en la base seleccionada.');firmantes[role]=person(JSON.parse(raw.json));}else if(!draft)assert(false,400,'Selecciona jefe de servicio y jefe de dependencia.');}d.jefe=firmantes.jefe?.nombre||'';d.jefe_dependencia=firmantes.dependencia?.nombre||'';Object.assign(result.data,{jefe:d.jefe,jefe_dependencia:d.jefe_dependencia});
  let jornada=null;if(d.tipo==='TIEMPO_EXTRA'&&d.jornada_id)assert(programa(d),400,'El programa especial debe seleccionarse como motivo.');if(programa(d))assert(!d.titular&&!d.plaza,400,'El programa especial no requiere titular ni plaza.');
  assert(!d.jornada_id.startsWith('PE27-'),400,'Vuelve a seleccionar la estrategia del calendario vigente.')
  if(d.jornada_id.startsWith('CAL27-')){
   const item=(await especiales(env,run)).find(j=>j.id===d.jornada_id)
   assert(programa(d)&&item&&item.unidad===d.unidad&&d.inicio.startsWith('2027-'),400,'Revisa la unidad, el programa y el ejercicio 2027.')
   const j=saldoMes(item,d.inicio)
   assert(j.categorias.length,400,'Falta confirmar las categorías de la estrategia.')
   if(suplente)assert(j.categorias.includes('*')||j.categorias.includes(String(suplente.puesto_padron).trim()),400,'Categoría no autorizada para esta estrategia.')
   assert(j.disponible>0&&(!costo||costo.importe_centavos<=j.disponible),409,'Saldo mensual insuficiente para esta estrategia.')
   jornada={id:j.id,nombre:j.nombre,unidad:j.unidad,clave:j.clave,version:1,importe_centavos:costo?.importe_centavos,mes:true}
   rules.programa={centavos:j.presupuesto_centavos}
  }else if(d.jornada_id&&(!draft||d.suplente)){jornada=await run(env,'SELECT * FROM cobertura_jornadas WHERE id=?',d.jornada_id).first();assert(jornada&&jornada.estado==='AUTORIZADA',409,'La jornada no está autorizada.');const nombre=await nombresPrograma(env,run);if(programa(d))result.data.unidad=d.unidad=nombre(d.unidad);assert(jornada.quincena===cut.quincena&&nombre(jornada.unidad)===nombre(d.unidad),400,'La jornada no corresponde a esta unidad y quincena.');assert(suplente&&JSON.parse(jornada.categorias).includes(suplente.puesto_padron),400,'La categoría del suplente no está autorizada para esta jornada.');assert(d.horas_dia===jornada.horas,400,'Las horas deben corresponder a la jornada autorizada.');jornada={...jornada,clave:rules.programa?.clave||'',importe_centavos:costo?.importe_centavos??Math.round(result.plan.total_horas*jornada.tarifa_centavos)};}if(!draft&&d.motivo==='JORNADA_AUTORIZADA')assert(jornada,400,'Selecciona una jornada autorizada del catálogo.');
  let primerContrato=rules.primerContrato
  if(draft&&d.tipo==='CONTRATO'&&d.suplente&&quincenaDe(d.inicio)){
   const corteBolsa=await db("SELECT value FROM settings WHERE key GLOB 'bolsa08:???????' AND key<=? ORDER BY key DESC LIMIT 1",'bolsa08:'+quincenaDe(d.inicio)).first()
   primerContrato=corteBolsa&&JSON.parse(corteBolsa.value).diasLaborados?.[d.suplente]===0
  }
  const snapshot={primerContrato:primerContrato===true||undefined,disponibilidadTurno:rules.disponibilidadTurno,costo,clave_presupuesto:await clavePresupuestal(env,run,creator,unidadGasto),unidad_gasto:unidadGasto?.clave,unidad_clave:unidadServicio?.clave||(d.motivo==='PLAZA_VACANTE'?String(plaza?.departamento||'').slice(0,6):''),unidad_nombre:unidadServicio?.nombre||d.unidad,firmantes,jornada,reglas_sha256:catalog.sha256,quincena:cut.quincena,corte:cut.id,titular:person(titular),suplente:person(suplente),plaza:plaza?{plaza_id:plaza.plaza_id,categoria:plaza.categoria,puesto:plaza.puesto,departamento:plaza.departamento,servicio:plaza.servicio,area_responsabilidad:plaza.area_responsabilidad,area_responsabilidad_nombre:plaza.area_responsabilidad_nombre,horario:plaza.horario,horario_codigo:plaza.horario_codigo,turno_codigo:plaza.turno_codigo,tipo_plaza:plaza.tipo_plaza_codigo,restriccion:plaza.restriccion_origen}:null,warnings:result.warnings};return {rules,data:result.data,plan:result.plan,snapshot,cut};
 }
 if(path==='/api/contratacion'&&method==='GET'){
  let sql="SELECT *,EXISTS(SELECT 1 FROM contratacion_events e WHERE e.solicitud=contrataciones.uuid AND e.accion='RECIBIR') recibida FROM contrataciones WHERE 1=1" ,params=[];if(!esAdmin(user)){sql+=' AND creator=?';params.push(user.matricula);}const before=Number(url.searchParams.get('before')||0);assert(Number.isInteger(before)&&before>=0,400,'Cursor inválido.');if(before){sql+=' AND id<?';params.push(before);}const state=url.searchParams.get('estado');if(state){assert(['BORRADOR','ENVIADA','AUTORIZADA','DEVUELTA','CANCELADA'].includes(state),400,'Estado inválido.');sql+=' AND estado=?';params.push(state);}const mat=url.searchParams.get('matricula');if(mat){assert(/^[A-Za-z0-9._-]{1,80}$/.test(mat),400,'Matrícula inválida.');sql+=" AND (json_extract(payload,'$.titular')=? OR json_extract(payload,'$.suplente')=?)";params.push(mat,mat);}if(esAdmin(user)){const scope=await filtroUnidades(env,run,user,unidadExpr('snapshot',"COALESCE(NULLIF(json_extract(payload,'$.titular'),''),json_extract(payload,'$.suplente'))"));sql+=scope.sql;params.push(...scope.params);}sql+=' ORDER BY id DESC LIMIT 50';const {results}=await run(env,sql,...params).all();return json({solicitudes:results.map(unpack),next:results.length===50?results.at(-1).id:null});
 }
 if(path==='/api/contratacion'&&method==='POST'){
  const input=await body(request,100000);assert(/^[a-f0-9-]{36}$/.test(input.request_key||''),400,'Falta el identificador de reintento.');const prior=await run(env,'SELECT * FROM contrataciones WHERE request_key=?',input.request_key).first();if(prior){assert(prior.creator===user.matricula,403,'No puedes utilizar esta solicitud.');return json(unpack(prior));}
  const active=await current(env);const result=await resolve(input.payload,input.corte||active.id),id=crypto.randomUUID(),date=new Date().toISOString();
  try{await env.DB.batch([run(env,'INSERT INTO contrataciones(uuid,request_key,creator,corte,quincena,created_at,updated_at,payload,snapshot,plan) VALUES(?,?,?,?,?,?,?,?,?,?)',id,input.request_key,user.matricula,result.cut.id,result.cut.quincena,date,date,JSON.stringify(result.data),JSON.stringify(result.snapshot),JSON.stringify(result.plan)),run(env,'INSERT INTO contratacion_events VALUES(?,?,?,?,?,?)',crypto.randomUUID(),id,user.matricula,'CREAR',date,'{}')]);}catch(error){const prior=await run(env,'SELECT * FROM contrataciones WHERE request_key=?',input.request_key).first();if(prior?.creator===user.matricula)return json(unpack(prior));throw error;}
  return json(unpack(await run(env,'SELECT * FROM contrataciones WHERE uuid=?',id).first()),201);
 }
 const match=path.match(/^\/api\/contratacion\/([a-f0-9-]{36})(?:\/(accion|eventos))?$/);assert(match,404,'Ruta de contratación no encontrada.');const [,id,operation]=match,row=await run(env,'SELECT * FROM contrataciones WHERE uuid=?',id).first();const recepcion=method==='POST'&&operation==='accion'&&DESK.has(user.rol)&&puede(user,'personal.recepcion')
 assert(row&&(canRead(row)||recepcion),404,'Solicitud no encontrada.');
 if(method==='GET'&&operation==='eventos')return json((await run(env,'SELECT actor,accion,fecha,detalle FROM contratacion_events WHERE solicitud=? ORDER BY fecha,rowid',id).all()).results.map(r=>({...r,detalle:JSON.parse(r.detalle)})));
 if(method==='GET'&&!operation)return json(unpack(row));
 assert(method==='PUT'&&!operation||method==='POST'&&operation==='accion',405,'Operación no permitida.');const input=await body(request,100000);const revision=recepcion&&['AUTORIZAR','DEVOLVER'].includes(input.accion)
 assert(canRead(row)||revision,404,'Solicitud no encontrada.')
 assert(Number.isInteger(input.version)&&input.version===row.version,409,'La solicitud cambió. Vuelve a abrirla antes de guardar.');let result,action;
 if(method==='PUT'){
  assert(['BORRADOR','DEVUELTA'].includes(row.estado),409,'Sólo se pueden editar borradores o solicitudes devueltas.');result=await resolve(input.payload,row.corte,true,row.creator);action='GUARDAR';
  const changed=await env.DB.batch([run(env,'UPDATE contrataciones SET corte=?,quincena=?,payload=?,snapshot=?,plan=?,version=version+1,updated_at=? WHERE uuid=? AND version=?',result.cut.id,result.cut.quincena,JSON.stringify(result.data),JSON.stringify(result.snapshot),JSON.stringify(result.plan),new Date().toISOString(),id,input.version),run(env,"INSERT INTO contratacion_events SELECT ?,?,?,?,?,'{}' WHERE changes()=1",crypto.randomUUID(),id,user.matricula,action,new Date().toISOString())]);assert(changed[0].meta.changes===1,409,'La solicitud cambió mientras guardabas.');
 }else{
  const allowed={REABRIR:{from:['ENVIADA'],to:'BORRADOR'},ENVIAR:{from:['BORRADOR','DEVUELTA'],to:'ENVIADA'},AUTORIZAR:{from:['ENVIADA'],to:'AUTORIZADA',desk:true},DEVOLVER:{from:['ENVIADA'],to:'DEVUELTA',desk:true},CANCELAR:{from:['BORRADOR','DEVUELTA','ENVIADA','AUTORIZADA'],to:'CANCELADA'}};action=input.accion;const rule=allowed[action];assert(rule&&rule.from.includes(row.estado),409,'El estado actual no permite esta acción.');assert(!rule.desk||revision,403,'La revisión corresponde a Personal o Administración.');if(row.estado==='AUTORIZADA')assert(DESK.has(user.rol),403,'La cancelación de una autorización requiere Personal.');const comment=String(input.comentario||'').trim().slice(0,2000);if(['DEVOLVER','CANCELAR'].includes(action))assert(comment,400,'Indica el motivo de la devolución o cancelación.');
  if(action==='ENVIAR'){result=await resolve(JSON.parse(row.payload),row.corte,false,row.creator);assert(JSON.stringify(result.snapshot.costo)===JSON.stringify(JSON.parse(row.snapshot).costo??null),409,'El tabulador cambió. Guarda nuevamente para actualizar el gasto.');assert(!result.snapshot.jornada||result.snapshot.jornada.version===JSON.parse(row.snapshot).jornada?.version,409,'La jornada cambió. Guarda de nuevo para revisar las condiciones.');assert(result.cut.id===row.corte,409,'Guarda primero la solicitud para actualizar su base de origen.');}
  const guard=[],params=[]
  if(action==='REABRIR'){
   assert(row.creator===user.matricula||DESK.has(user.rol),403,'No puedes editar esta solicitud.')
   guard.push("NOT EXISTS(SELECT 1 FROM contratacion_events WHERE solicitud=? AND accion='RECIBIR') AND NOT EXISTS(SELECT 1 FROM documentos_recibidos WHERE folio=?)")
   params.push(id,'C-'+String(row.id).padStart(6,'0'))
  }
  if(action==='ENVIAR'&&result.data.tipo==='CONTRATO'){
   if(requierePago(result.data)){
    guard.push('EXISTS('+pagoNivelacionSQL+')')
    params.push(result.data.titular,result.data.inicio,result.data.fin)
   }
   guard.push('NOT EXISTS('+cruceSQL+')')
   params.push(result.data.suplente,result.data.fin,result.data.inicio)
  }
  if(action==='ENVIAR'&&result.data.tipo==='TIEMPO_EXTRA'&&!result.data.excepcion&&result.data.motivo!=='TRASLADO'){
   guard.push('('+horasSQL+')+?<=?')
   params.push(result.cut.quincena,result.data.suplente,Math.round(result.plan.total_horas*100),Math.round(result.rules.limite*100))
  }
  const programBudget=action==='ENVIAR'&&programa(result.data)&&result.rules.programa?.centavos
  if(Number.isSafeInteger(programBudget)){
   if(result.snapshot.jornada.mes){
    guard.push('('+gastoEspecial+')+?<=?')
    params.push(result.data.jornada_id,result.data.inicio.slice(0,7),result.snapshot.jornada.importe_centavos,programBudget)
   }else{
   guard.push('(SELECT COALESCE(SUM(centavos),0) FROM cobertura_reservas WHERE jornada=?)+?<=?')
   params.push(result.data.jornada_id,result.snapshot.jornada.importe_centavos,programBudget)
   }
  }
  const actualizarMarca=action==='ENVIAR'&&result.data.tipo==='CONTRATO'
  const marca=actualizarMarca?",snapshot=json_patch(snapshot,?)":""
  const valorMarca=actualizarMarca?[JSON.stringify({primerContrato:result.rules.primerContrato===true||null})]:[]
  const date=new Date().toISOString(),eventId=crypto.randomUUID(),statements=[run(env,'UPDATE contrataciones SET estado=?,version=version+1,updated_at=?'+marca+' WHERE uuid=? AND version=?'+guard.map(g=>' AND '+g).join(''),rule.to,date,...valorMarca,id,input.version,...params),run(env,'INSERT INTO contratacion_events SELECT ?,?,?,?,?,? WHERE changes()=1',eventId,id,user.matricula,action,date,JSON.stringify({comentario:comment,prioridad:actualizarMarca&&result.rules.pendientes.length?{motivo:result.data.motivo_prioridad,matriculas:result.rules.pendientes}:undefined,bolsa:action==='ENVIAR'&&result.rules.circular?{oficio:'00459_GD',base:result.rules.base,suplente:result.rules.cat,fecha:result.rules.fechaBolsa,reportados:result.data.motivo_prioridad==='REPORTADO'?result.rules.pendientes:[]}:undefined}))];
  if(action==='ENVIAR'){const d=result.data,j=result.snapshot.jornada;if(j&&!j.mes)statements.push(run(env,"INSERT INTO cobertura_reservas SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM contratacion_events WHERE id=?)",id,j.id,j.importe_centavos,eventId));statements.push(run(env,"INSERT INTO cobertura_firmantes SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM contratacion_events WHERE id=?) ON CONFLICT(owner,trabajador) DO UPDATE SET jefe=excluded.jefe,dependencia=excluded.dependencia",user.matricula,d.suplente,d.firmante_jefe,d.firmante_dependencia,eventId));}
  if(['REABRIR','DEVOLVER','CANCELAR'].includes(action))statements.push(run(env,'DELETE FROM cobertura_reservas WHERE solicitud=? AND EXISTS(SELECT 1 FROM contratacion_events WHERE id=?)',id,eventId));
  const datos=JSON.parse(row.payload);if(action!=='REABRIR')for(const mat of new Set([datos.suplente,datos.titular].filter(Boolean)))statements.push(avisoSQL(env,{key:'COB:'+eventId+':'+mat,matricula:mat,...estadoSolicitud({folio:'C-'+String(row.id).padStart(6,'0'),tipo:'Contratación',estado:rule.to}),gate:'EXISTS(SELECT 1 FROM contratacion_events WHERE id=?)',params:[eventId]}));
  let changed;try{changed=await env.DB.batch(statements);}catch(error){if(String(error.message).includes('Presupuesto'))assert(false,409,'Presupuesto insuficiente: otra solicitud pudo comprometer el saldo. Recarga el catálogo.');throw error;}
  if(!changed[0].meta.changes&&action==='ENVIAR'&&requierePago(result.data)){
   const pendiente=await bloqueoPago(db,result.data)
   assert(!pendiente,409,pendiente)
  }
  assert(changed[0].meta.changes===1,409,action==='REABRIR'?'La solicitud ya fue recibida o cambió. Actualiza la bandeja.':Number.isSafeInteger(programBudget)?'Verifica el saldo del programa, las horas disponibles y la versión de la solicitud.':guard.length&&result?.data?.tipo==='CONTRATO'?'El suplente ya tiene contrato en el periodo o cambió la solicitud. Actualiza la bandeja.':guard.length?avisoHoras:'La solicitud cambió mientras se procesaba.');
 }
 if(!canRead(row))return json({estado:action==='AUTORIZAR'?'AUTORIZADA':'DEVUELTA'})
 return json(unpack(await run(env,'SELECT * FROM contrataciones WHERE uuid=?',id).first()));
}
