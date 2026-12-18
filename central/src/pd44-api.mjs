import {buscarDirectorio} from './trabajadores-busqueda.mjs';
import {contextoPD44,alcancePD44,flujoPD44} from './pd44-flujo.mjs';
import {tarifasPD44} from './pd44-tabuladores-api.mjs';
import {displayName,searchKey} from './domain.mjs';
import {avisoSQL,estadoSolicitud} from './notificaciones-core.mjs';
import {validarPD44,validarSeguimientoPD44,folioPD44,ESTADOS,OPERACIONES,conceptosPD44} from './pd44-domain.mjs';
const DESK=new Set(['ADMIN','ADMINISTRADOR','AREA_PERSONAL','FUERZA_TRABAJO']);
export async function pd44API(request,env,h){
 const {session,account,cleanUser,body,current,run,json,assert}=h,url=new URL(request.url),path=url.pathname,method=request.method;let u=await session(request,env);
 if(method!=='GET'){const raw=await account(u.matricula);assert(raw?.activo===true,403,'Cuenta inactiva.');u=cleanUser(raw,u.matricula);}
 const desk=DESK.has(u.rol),admin=['ADMIN','ADMINISTRADOR'].includes(u.rol),can=perm=>admin||u.permisos?.includes('pd44_'+perm),date=new Date().toISOString();
 const decode=r=>({...r,folio:folioPD44(r.id),payload:JSON.parse(r.payload),snapshot:JSON.parse(r.snapshot),analisis:JSON.parse(r.payload).calculos?.length?{estado:'PREPARADO_SIAP',mensaje:'Renglón SIAP preparado con tabulador y parámetros conservados. No representa autorización ni pago neto.',calculos:JSON.parse(r.payload).calculos}:{estado:'SIN_ANALISIS',mensaje:'Genera la propuesta con el tabulador de la quincena de incidencia. Se requieren parámetros según el concepto.'}});
 const ctx=await contextoPD44(env,run,u),[scope,params]=alcancePD44(ctx,u);
 if(desk)assert(ctx.staff,403,'Se requiere acceso a Reclamaciones o Recepción.');
 const flow=await flujoPD44(request,env,h,u,ctx,decode);if(flow)return flow;
 const get=async id=>{
  const r=await run(env,'SELECT * FROM pd44_solicitudes WHERE uuid=? AND ('+scope+')',id,...params).first();
  assert(r,404,'Reclamación no encontrada.');return decode(r);
 };
 if(path==='/api/pd44/historico'){
  assert(admin&&method==='GET',403,'Histórico reservado a Administración.');
  const q=searchKey(url.searchParams.get('q')||''),offset=Number(url.searchParams.get('offset')||0);
  assert(q.length<=100&&Number.isSafeInteger(offset)&&offset>=0,400,'Consulta inválida.');
  const where=q?' WHERE folio=? OR instr(busca,?)>0':'',params=q?[q,q]:[];
  const {total}=await run(env,'SELECT count(*) total FROM pd44_historico'+where,...params).first();
  const {results}=await run(env,'SELECT datos FROM pd44_historico'+where+' ORDER BY folio DESC LIMIT 25 OFFSET ?',...params,offset).all();
  return json({total,registros:results.map(r=>JSON.parse(r.datos))});
 }
 const rates=await tarifasPD44(request,env,h,{u,admin,desk,can:k=>can(k)||k==='analista'&&ctx.analiza,get:async id=>{
  const r=await get(id);
  if(r.payload.original)assert(ctx.analiza&&r.estado==='EN_REVISION'&&r.payload.asignacion?.matricula===u.matricula,403,'El análisis corresponde al analista asignado.');
  return r;
 }});if(rates)return rates;
 if(path==='/api/pd44/config'&&method==='GET')return json({corte:(await run(env,"SELECT value FROM settings WHERE key='active'").first())?.value,estados:ESTADOS,operaciones:OPERACIONES,conceptos:conceptosPD44,permisos:{...ctx,capturar:desk&&(ctx.admin||!!ctx.unidad),analista:can('analista'),autorizar:can('autorizar'),siap:can('siap')},tabulador_disponible:!!(await run(env,'SELECT id FROM pd44_tabuladores LIMIT 1').first())});
 if(path==='/api/pd44/personas'&&method==='GET'){assert(desk,403,'Consulta reservada a Personal.');const c=await current(env,url.searchParams.get('corte')||undefined),q=searchKey(url.searchParams.get('q')||'');assert(q.length>=1&&q.length<=100,400,'Escribe nombre, matrícula o plaza.');return json((await buscarDirectorio(env,run,c,q)).map(p=>({matricula:p.matricula,nombre:p.nombre}))); }
 if(path==='/api/pd44/trabajador'&&method==='GET'){
  assert(desk,403,'Consulta reservada a Personal.');const mat=url.searchParams.get('matricula')||'',q=url.searchParams.get('quincena')||'',requested=url.searchParams.get('corte');
  let c=requested?await current(env,requested):await run(env,"SELECT * FROM cortes WHERE quincena=? AND status='VALIDADO' ORDER BY created_at DESC LIMIT 1",q).first();
  if(!c)return json({sin_corte:true,quincena:q,mensaje:'No existe una base validada para esa quincena. Carga la base histórica o selecciona explícitamente otro corte y justifica la diferencia.'});
  const p=await run(env,'SELECT json FROM personas WHERE corte=? AND matricula=?',c.id,mat).first();assert(p,404,'Trabajador no encontrado en el corte seleccionado.');const person=JSON.parse(p.json),z=(await run(env,'SELECT json FROM plazas WHERE corte=? AND ocupante=?',c.id,mat).all()).results.map(r=>JSON.parse(r.json));
  return json({persona:{matricula:mat,nombre:displayName(person.nombre),nombre_original:person.nombre,categoria:person.categoria_padron||z[0]?.categoria||'',adscripcion:person.departamento_nombre_padron||z[0]?.departamento_nombre||''},corte:{id:c.id,quincena:c.quincena,archivo:c.source_name},fuente_distinta:c.quincena!==q});
 }
 if(path==='/api/pd44'&&method==='POST'){
  assert(desk,403,'Sólo Personal puede elaborar reclamaciones.');const b=await body(request,18000);assert(/^[a-f0-9-]{36}$/.test(b.request_key||''),400,'Identificador de solicitud inválido.');const prior=await run(env,'SELECT uuid,creator FROM pd44_solicitudes WHERE request_key=?',b.request_key).first();if(prior){assert(prior.creator===u.matricula,409,'Identificador ya utilizado.');return json(await get(prior.uuid));}
  let d;try{d=validarPD44(b);}catch(e){assert(false,400,e.message);}const c=await current(env,b.corte);if(d.original)assert(c.id===(await current(env)).id,409,"Cambió el padrón. Vuelve a buscar al trabajador.");assert(c.quincena===d.quincena_incidencia||d.motivo_fuente,400,'Justifica explícitamente usar una base distinta de la quincena de incidencia.');
  const p=await run(env,'SELECT json FROM personas WHERE corte=? AND matricula=?',c.id,b.matricula).first(),boss=await run(env,'SELECT json FROM personas WHERE corte=? AND matricula=?',c.id,d.jefe).first();assert(p&&boss,400,'Trabajador o firmante no encontrados en el corte.');const person=JSON.parse(p.json),z=await run(env,'SELECT json FROM plazas WHERE corte=? AND ocupante=?',c.id,b.matricula).first(),plaza=z?JSON.parse(z.json):{};
  if(d.original)assert(d.levanta===u.matricula,400,'El registro debe corresponder a tu sesión.');
  const unit=admin&&b.unidad?await run(env,'SELECT clave,nombre FROM unidades_servicio WHERE activo=1 AND clave=?',b.unidad).first():{clave:ctx.unidad,nombre:ctx.nombre};
  assert(unit&&(unit.clave||admin&&!d.original||admin&&!await run(env,'SELECT clave FROM unidades_servicio WHERE activo=1 LIMIT 1').first()),400,'Se requiere una unidad de origen asignada en SICIP.');
  const snap={unidad_clave:unit.clave,unidad_nombre:unit.nombre||d.dependencia,elaboro:u.nombre,
   busca:searchKey([b.matricula,person.nombre,d.motivo,d.concepto].join(' ')),tipo_contratacion:person.tipo_contratacion_clave||String(person.tipo_contratacion_codigo||'').padStart(2,'0'),matricula:b.matricula,nombre:displayName(person.nombre),nombre_original:person.nombre,categoria:person.categoria_padron||plaza.categoria||'',adscripcion:d.original?d.dependencia:person.departamento_nombre_padron||plaza.departamento_nombre||'',jefe:displayName(JSON.parse(boss.json).nombre),jefe_matricula:d.jefe,quincena:c.quincena,archivo:c.source_name};
  assert(snap.categoria&&snap.adscripcion,400,'El corte no tiene categoría o adscripción del trabajador. Actualiza la base central para completar esos datos.');const id=crypto.randomUUID();
  await env.DB.batch([run(env,'INSERT INTO pd44_solicitudes(uuid,request_key,matricula,corte,quincena,payload,snapshot,creator,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)',id,b.request_key,b.matricula,c.id,c.quincena,JSON.stringify(d),JSON.stringify(snap),u.matricula,date,date),run(env,'INSERT INTO pd44_eventos VALUES(?,?,?,?,?,?)',crypto.randomUUID(),id,'REGISTRAR',u.matricula,date,JSON.stringify({corte:c.id,quincena:c.quincena}))]);return json(await get(id),201);
 }
 const match=path.match(/^\/api\/pd44\/([a-f0-9-]{36})(?:\/(eventos|accion|adjuntos))?$/);if(match){const r=await get(match[1]);
  if(!match[2]&&method==='GET')return json(r);
  if(match[2]==='eventos'&&method==='GET')return json((await run(env,'SELECT * FROM pd44_eventos WHERE solicitud=? ORDER BY fecha DESC,rowid DESC',r.uuid).all()).results);
  if(match[2]==='accion'&&method==='POST'){
   assert(desk,403,'Sólo Personal puede modificar el expediente.');const b=await body(request,40000);assert(Number.isSafeInteger(b.version)&&b.version===r.version,409,'Otra sesión actualizó este folio. Abre la versión vigente.');let d=r.payload,next=r.estado;const action=b.accion;
   if(d.original){
    const assigned=ctx.analiza&&d.asignacion?.matricula===u.matricula;
    assert(['EDITAR','ENVIAR','CANCELAR'].includes(action)&&(admin||u.matricula===r.creator)&&!d.historico||
     action==='REPORTES'&&assigned&&r.estado==='EN_REVISION',403,'Utiliza la bandeja para la derivación o la respuesta del analista.');
   }assert(!b.reportes||action==='REPORTES',400,'Los reportes sólo se guardan mediante la función de analista.');
   const transitions={ENVIAR:[['BORRADOR','DEVUELTA'],'ENVIADA'],REVISAR:[['RECIBIDA_PERSONAL'],'EN_REVISION'],PROCEDENTE:[['EN_REVISION'],'PROCEDENTE'],IMPROCEDENTE:[['EN_REVISION'],'IMPROCEDENTE'],ACTUALIZAR_SIAP:[['PROCEDENTE'],'ACTUALIZADA_SIAP'],CONCLUIR:[['IMPROCEDENTE','ACTUALIZADA_SIAP'],'CONCLUIDA'],DEVOLVER:[['ENVIADA','RECIBIDA_PERSONAL','EN_REVISION'],'DEVUELTA'],CANCELAR:[['BORRADOR','DEVUELTA','ENVIADA'],'CANCELADA']};
   if(action==='EDITAR'){assert(b.payload?.matricula===r.matricula&&b.payload?.corte===r.corte,400,'No se puede cambiar el trabajador ni la base de un expediente existente.');assert(['BORRADOR','DEVUELTA'].includes(r.estado),409,'Sólo puedes editar un borrador o devolución.');try{d={...r.payload,...validarPD44(b.payload)};}catch(e){assert(false,400,e.message);}if(d.original)d.levanta=r.creator;assert(!!d.original===!!r.payload.original,400,"Formato incorrecto.");assert(d.jefe===r.payload.jefe,400,'El firmante del expediente es inmutable; cancela y crea uno nuevo si cambió.');assert(r.quincena===d.quincena_incidencia||d.motivo_fuente,400,'Justifica la diferencia de fuente.');}
   else if(action==='ASIGNAR'){
    assert(can('analista'),403,'Se requiere permiso de analista PD44.')
    assert(['RECIBIDA_PERSONAL','EN_REVISION'].includes(r.estado),409,'Sólo se asignan reclamaciones recibidas o en revisión.')
    const mat=String(b.analista||'').trim(),fecha=String(b.derivacion||'')
    assert(/^[A-Za-z0-9._-]{1,80}$/.test(mat)&&/^\d{4}-\d{2}-\d{2}$/.test(fecha)&&Number.isFinite(Date.parse(fecha))&&new Date(fecha).toISOString().startsWith(fecha),400,'Selecciona analista y fecha de derivación válidos.')
    const raw=await account(mat),a=raw?.activo===true&&cleanUser(raw,mat)
    assert(a&&DESK.has(a.rol)&&(['ADMIN','ADMINISTRADOR'].includes(a.rol)||a.permisos?.includes('pd44_analista')),400,'Selecciona una cuenta activa con permiso de analista PD44.')
    d={...d,asignacion:{matricula:mat,nombre:a.nombre,fecha}}
   }
   else if(action==='REPORTES'){assert(can('analista')||ctx.analiza,403,'Se requiere permiso de analista PD44.');assert(['BORRADOR','DEVUELTA','ENVIADA','RECIBIDA_PERSONAL','EN_REVISION'].includes(r.estado),409,'Los reportes ya tienen resolución y no se pueden alterar.');try{d=validarSeguimientoPD44({reportes:b.reportes,observaciones:b.observaciones},r.payload);}catch(e){assert(false,400,e.message);}}
   else{const t=transitions[action];assert(t&&t[0].includes(r.estado),409,'La acción no corresponde al estado actual.');next=t[1];if(['REVISAR','DEVOLVER'].includes(action))assert(can('analista'),403,'Se requiere permiso de analista PD44.');if(['PROCEDENTE','IMPROCEDENTE','CONCLUIR'].includes(action))assert(can('autorizar'),403,'Se requiere permiso de autorización PD44.');if(action==='ACTUALIZAR_SIAP')assert(can('siap'),403,'Se requiere permiso para registrar SIAP.');
    const allowed={PROCEDENTE:['resolucion','atencion'],IMPROCEDENTE:['resolucion','atencion'],ACTUALIZAR_SIAP:['referencia_siap'],CONCLUIR:['conclusion']}[action]||[];try{d=validarSeguimientoPD44(Object.fromEntries(allowed.filter(k=>b[k]!=null).map(k=>[k,b[k]])),r.payload);}catch(e){assert(false,400,e.message);}if(['PROCEDENTE','IMPROCEDENTE'].includes(action))assert(d.resolucion&&d.atencion,400,'Indica resolución y fecha de atención.');if(['DEVOLVER','CANCELAR'].includes(action))assert(typeof b.motivo==='string'&&b.motivo.trim().length>=3&&b.motivo.length<=1000,400,'Indica el motivo.');if(action==='ACTUALIZAR_SIAP')assert(d.referencia_siap&&b.confirmado===true,400,'Confirma la captura efectiva y registra su referencia SIAP.');if(action==='CONCLUIR')assert(d.conclusion,400,'Indica la conclusión.');
   }
   if(action==='EDITAR'){for(const calc of d.calculos||[])if(d.reportes?.una_vez)d.reportes.una_vez[calc.indice]={};d.calculos=[];}if(action==='REPORTES')d.calculos=[];
   if(action==='REPORTES')d.elaboro=u.nombre;if(['PROCEDENTE','IMPROCEDENTE'].includes(action))d.autorizo=u.nombre;if(action==='ACTUALIZAR_SIAP')d.actualizo=u.nombre;
   const event=crypto.randomUUID(),rows=[run(env,'UPDATE pd44_solicitudes SET payload=?,estado=?,version=version+1,updated_at=? WHERE uuid=? AND version=?',JSON.stringify(d),next,date,r.uuid,r.version),run(env,'INSERT INTO pd44_eventos SELECT ?,?,?,?,?,? WHERE changes()=1',event,r.uuid,action,u.matricula,date,JSON.stringify({anterior:r.estado,nuevo:next,motivo:b.motivo||'',payload:d}))];
   if(action==='DEVOLVER')rows.push(run(env,'DELETE FROM documentos_recibidos WHERE folio=? AND EXISTS(SELECT 1 FROM pd44_eventos WHERE id=?)',r.folio,event));
   if(action!=='ASIGNAR'&&action!=='EDITAR'&&action!=='REPORTES')rows.push(avisoSQL(env,{key:'PD44:'+event,matricula:r.matricula,...(action==='ENVIAR'&&d.original?{titulo:'Reclamación '+r.folio,mensaje:'Personal de '+r.snapshot.unidad_nombre+' registró tu reclamación. Pendiente de recepción en el OOAD.'}:estadoSolicitud({folio:r.folio,tipo:'Reclamación PD44',estado:next})),gate:'EXISTS(SELECT 1 FROM pd44_eventos WHERE id=?)',params:[event]}));await env.DB.batch(rows);assert(await run(env,'SELECT id FROM pd44_eventos WHERE id=?',event).first(),409,'Otra sesión modificó el expediente. Actualiza.');return json(await get(r.uuid));
  }
  if(match[2]==='adjuntos'&&method==='GET')return json((await run(env,'SELECT * FROM pd44_adjuntos WHERE solicitud=? ORDER BY fecha',r.uuid).all()).results);
  if(match[2]==='adjuntos'&&method==='POST'){
   assert(desk&&!['ATENDIDA','EN_UNIDAD','CONCLUIDA','CANCELADA','VALIDAR'].includes(r.estado),403,'No puedes adjuntar en este expediente.');const b=await body(request,7200000);assert(typeof b.nombre==='string'&&b.nombre.length<=180&&b.nombre.toLowerCase().endsWith('.pdf')&&typeof b.data==='string'&&b.data.length<=7000000,400,'Adjunta un PDF de hasta 5 MB.');let raw;try{raw=atob(b.data);}catch{assert(false,400,'Archivo inválido.');}assert(raw.startsWith('%PDF-')&&raw.length<=5*1024*1024,400,'PDF inválido o mayor de 5 MB.');const count=await run(env,'SELECT COUNT(*) n FROM pd44_adjuntos WHERE solicitud=?',r.uuid).first();assert(count.n<30,400,'Máximo 30 documentos por expediente.');const id=crypto.randomUUID(),stmts=[run(env,'INSERT INTO pd44_adjuntos VALUES(?,?,?,?,?,?,?)',id,r.uuid,b.nombre,raw.length,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(raw,c=>c.charCodeAt(0))))).map(b=>b.toString(16).padStart(2,'0')).join(''),u.matricula,date)];for(let i=0;i<raw.length;i+=49152)stmts.push(run(env,'INSERT INTO pd44_archivos VALUES(?,?,?)',id,i/49152,btoa(raw.slice(i,i+49152))));stmts.push(run(env,'INSERT INTO pd44_eventos VALUES(?,?,?,?,?,?)',crypto.randomUUID(),r.uuid,'ADJUNTAR',u.matricula,date,JSON.stringify({id,nombre:b.nombre})));await env.DB.batch(stmts);return json({id},201);
  }
 }
 const file=path.match(/^\/api\/pd44\/adjuntos\/([a-f0-9-]{36})$/);if(file&&method==='GET'){const a=await run(env,'SELECT * FROM pd44_adjuntos WHERE id=?',file[1]).first();assert(a,404,'Archivo no encontrado.');await get(a.solicitud);const chunks=(await run(env,'SELECT data FROM pd44_archivos WHERE adjunto=? ORDER BY numero',a.id).all()).results,bytes=new Uint8Array(a.bytes);let offset=0;for(const c of chunks){const raw=atob(c.data);bytes.set(Uint8Array.from(raw,x=>x.charCodeAt(0)),offset);offset+=raw.length;}return new Response(bytes,{headers:{'Content-Type':'application/pdf','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(a.nombre),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}
 assert(false,404,'Ruta PD44 no encontrada.');
}
