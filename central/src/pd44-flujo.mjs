import {filtroUnidades,unidadExpr} from './unidades.mjs';
import {puede} from './accesos.mjs';
import {searchKey} from './domain.mjs';
import {quincenaPD44} from './pd44-domain.mjs';

export async function contextoPD44(env,run,u){
 const admin=['ADMIN','ADMINISTRADOR'].includes(u.rol);
 const staff=admin||(['AREA_PERSONAL','FUERZA_TRABAJO'].includes(u.rol)&&puede(u,'personal.reclamaciones','personal.recepcion'));
 if(!staff)return {admin:false,central:false,unidad:'',staff:false};
 const row=await run(env,`SELECT p.unidad,s.nombre,
 (SELECT json_extract(json,'$.departamento_padron') FROM personas WHERE corte=(SELECT value FROM settings WHERE key='active') AND matricula=?) dep,
 (SELECT departamento FROM plazas WHERE corte=(SELECT value FROM settings WHERE key='active') AND ocupante=? LIMIT 1) plaza
 FROM (SELECT ? matricula) a LEFT JOIN personal_unidades p ON p.matricula=a.matricula
 LEFT JOIN unidades_servicio s ON s.clave=p.unidad AND s.activo=1`,u.matricula,u.matricula,u.matricula).first();
 const central=admin||String(row.plaza||row.dep||u.departamento||'').trim().toUpperCase().startsWith('03DL');
 return {admin,staff,central,unidad:row.nombre?row.unidad:u.unidadClave||'',nombre:row.nombre||u.unidadNombre||'',
  recibe:central&&puede(u,'personal.recepcion','personal.reclamaciones'),analiza:central&&puede(u,'personal.reclamaciones')};
}
export function alcancePD44(ctx,u){
 if(ctx.admin)return ['1',[]];
 if(ctx.central)return ["(estado NOT IN ('BORRADOR','DEVUELTA') OR creator=?)",[u.matricula]];
 if(ctx.staff&&!ctx.unidad)return ['creator=?',[u.matricula]];
 if(!ctx.staff)return ['matricula=?',[u.matricula]];
 return ["json_extract(snapshot,'$.unidad_clave')=?",[ctx.unidad]];
}
export async function flujoPD44(request,env,h,user,ctx,decode){
 const {body,run,assert,json,account,cleanUser}=h;
 const url=new URL(request.url),path=url.pathname,q=url.searchParams;
 const db=(sql,...args)=>run(env,sql,...args);
 const [scope,args]=alcancePD44(ctx,user);
 if(path==='/api/pd44'&&request.method==='GET'){
  const page=Number(q.get('page')||0);
  assert(Number.isSafeInteger(page)&&page>=0&&page<100000,400,'Página inválida.');
  const where=[scope],params=[...args];
  if(!q.get('unidad')&&ctx.central){
   const pref=await filtroUnidades(env,run,user,unidadExpr('snapshot','pd44_solicitudes.matricula'));
   where.push('1'+pref.sql);params.push(...pref.params);
  }
  const search=searchKey(q.get('q')||''),analyst=searchKey(q.get('analista')||'');
  if(search){
   where.push("(id=? OR instr(json_extract(snapshot,'$.busca'),?)>0 OR instr(lower(json_extract(snapshot,'$.nombre')||' '||matricula||' '||json_extract(payload,'$.motivo')),?)>0)");
   params.push(search.replace(/^r-0*/,''),search,search);
  }
  if(analyst){
   where.push("(instr(json_extract(snapshot,'$.analista_busca'),?)>0 OR instr(json_extract(payload,'$.asignacion.busca'),?)>0 OR instr(json_extract(payload,'$.respondio.busca'),?)>0)");
   params.push(analyst,analyst,analyst);
  }
  if(q.get('unidad')==='pendiente')where.push("coalesce(json_extract(snapshot,'$.unidad_clave'),'')=''");
  else if(q.get('unidad')&&q.get('unidad')!=='todas'){where.push("json_extract(snapshot,'$.unidad_clave')=?");params.push(q.get('unidad'));}
  if(q.get('estado')){where.push('estado=?');params.push(q.get('estado'));}
  if(q.get('mias')==='1'){where.push("json_extract(payload,'$.asignacion.matricula')=?");params.push(user.matricula);}
  const from=' FROM pd44_solicitudes WHERE '+where.join(' AND ');
  const {total}=await db('SELECT count(*) total'+from,...params).first();
  const rows=(await db('SELECT *'+from+' ORDER BY id DESC LIMIT 100 OFFSET ?',...params,page*100).all()).results;
  return json({reclamaciones:rows.map(decode),total,mas:(page+1)*100<total});
 }
 if(!path.startsWith('/api/pd44/flujo'))return;
 assert(ctx.staff,403,'Acceso exclusivo de Personal.');
 const action=path.split('/')[4],now=new Date().toISOString(),actor=user.matricula;
 const local=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mazatlan'}).format(new Date(now));
 const read=async code=>{
  const batch=await db('SELECT * FROM pd44_envios WHERE codigo=?',code).first();
  assert(batch&&(ctx.central||ctx.unidad&&[batch.origen,batch.destino].includes(ctx.unidad)),404,'Relación no disponible para esta unidad.');
  return {...batch,casos:JSON.parse(batch.casos)};
 };
 if(request.method==='GET'&&action==='relacion')return json(await read(q.get('codigo')));
 assert(request.method==='POST',405,'Método inválido.');
 const b=await body(request,80000);
 let items=b.casos,patch={},state,expected,notice='',relation=null,receipt=null;
 if(action==='recibir'&&b.codigo){
  receipt=await read(b.codigo);
  assert(receipt.accion==='OOAD'?ctx.recibe:receipt.accion==='UNIDAD'&&(ctx.admin||ctx.unidad===receipt.destino),403,'El envío pertenece a otro destino.');
  if(receipt.recibido)return json({cantidad:receipt.casos.length,repetida:true});
  items=receipt.casos.map(x=>({id:x.id,version:x.version+1}));
 }else if(action==='manual'){
  assert(ctx.recibe,403,'La recepción corresponde al OOAD.');
  const id=Number(String(b.folio).trim().replace(/^R-/i,''));
  const r=await db('SELECT * FROM pd44_solicitudes WHERE id=?',id).first();
  assert(r&&r.matricula===String(b.matricula).trim()&&String(JSON.parse(r.payload).concepto).trim()===String(b.concepto).trim(),400,'Verifica el folio, la matrícula y el concepto en la reclamación original.');
  items=[{id,version:r.version}];
 }
 assert(Array.isArray(items)&&items.length&&items.length<=500&&items.every(x=>Number.isSafeInteger(x.id)&&Number.isSafeInteger(x.version)),400,'Selecciona entre 1 y 500 reclamaciones.');
 if(receipt?.accion==='OOAD'){
  const pending=(await db("SELECT id FROM pd44_solicitudes WHERE json_extract(payload,'$.OOAD')=? AND estado='EN_OOAD'",receipt.codigo).all()).results;
  items=items.filter(x=>pending.some(y=>y.id===x.id));
  if(!items.length)return json({cantidad:0,repetida:true});
 }
 const ids=JSON.stringify(items.map(x=>x.id));
 const rows=(await db('SELECT * FROM pd44_solicitudes WHERE '+scope+' AND id IN (SELECT value FROM json_each(?)) ORDER BY id',...args,ids).all()).results.map(decode);
 assert(rows.length===items.length&&rows.every(r=>items.some(x=>x.id===r.id&&x.version===r.version)),409,'La selección cambió o incluye folios fuera de tu unidad. Actualiza la bandeja.');
 const row=rows[0],unit=row.snapshot.unidad_clave;
 const person={matricula:actor,nombre:user.nombre,busca:searchKey(actor+' '+user.nombre),fecha:local};
 const code='PD-'+crypto.randomUUID().replaceAll('-','').toUpperCase();
 if(action==='vincular'){
  assert(ctx.admin&&rows.every(r=>r.payload.historico&&!r.snapshot.unidad_clave&&r.snapshot.adscripcion===row.snapshot.adscripcion),403,'Selecciona registros de la misma adscripción sin unidad vinculada.');
  const dest=await db('SELECT clave,nombre FROM unidades_servicio WHERE activo=1 AND clave=?',b.unidad).first();
  assert(dest,400,'Selecciona la unidad de origen.');
  const link=JSON.stringify({unidad_clave:dest.clave,unidad_nombre:dest.nombre});
  const updates=await env.DB.batch([
   db(`UPDATE pd44_solicitudes SET snapshot=json_patch(snapshot,?),version=version+1 WHERE id IN (SELECT value FROM json_each(?))
    AND (SELECT count(*) FROM pd44_solicitudes WHERE id IN (SELECT value FROM json_each(?)) AND json_extract(snapshot,'$.unidad_clave')='')=?`,link,ids,ids,rows.length),
   db(`INSERT INTO pd44_eventos SELECT ?||':'||id,uuid,'VINCULAR',?,?,? FROM pd44_solicitudes WHERE id IN (SELECT value FROM json_each(?)) AND changes()=?`,code,actor,now,link,ids,rows.length)]);
  assert(updates[0].meta.changes===rows.length,409,'Verifica la unidad asignada.');
  return json({cantidad:rows.length});
 }
 if(action==='OOAD'||action==='UNIDAD'||action==='ASIGNAR'){
  let origen='OOAD',destino='OOAD',nombreDestino='Órgano de Operación Administrativa Desconcentrada · Baja California Sur';
  if(action==='ASIGNAR'){
   assert(ctx.recibe,403,'La asignación corresponde al OOAD.');
   const mat=String(b.analista||'').trim();
   assert(/^[a-z0-9._-]{1,80}$/i.test(mat),400,'Selecciona un analista.');
   const raw=await account(mat),a=raw?.activo&&cleanUser(raw,mat);
   assert(a&&(await contextoPD44(env,run,a)).analiza,400,'Selecciona una cuenta activa del OOAD con acceso a Reclamaciones.');
   expected=['RECIBIDA_PERSONAL'];state='EN_REVISION';destino=mat;nombreDestino=a.nombre;
   patch.asignacion={matricula:mat,nombre:a.nombre,fecha:local,busca:searchKey(mat+' '+a.nombre),asigno:actor};
  }else{
   assert(unit&&rows.every(r=>r.snapshot.unidad_clave===unit),400,'Selecciona folios de una misma unidad identificada.');
   if(action==='OOAD'){
    assert(ctx.admin||unit===ctx.unidad,403,'Solo la unidad de origen puede enviar sus folios.');
    origen=unit;expected=['ENVIADA'];state='EN_OOAD';
   }else{
    assert(ctx.analiza,403,'El retorno corresponde al OOAD.');
    expected=['ATENDIDA'];state='EN_UNIDAD';destino=unit;nombreDestino=row.snapshot.unidad_nombre;
   }
  }
  patch[action]=code;
  relation={codigo:code,accion:action,origen,destino,actor,nombre:user.nombre,fecha:now,casos:rows.map(r=>({
   id:r.id,version:r.version,folio:r.folio,matricula:r.matricula,nombre:r.snapshot.nombre,unidad:r.snapshot.unidad_nombre,
   concepto:r.payload.concepto,del:r.payload.del,al:r.payload.al,destino:nombreDestino,
   respuesta:r.payload.resolucion,detalle:r.payload.conclusion,quincena:r.payload.quincena_proceso
  }))};
 }else if(action==='manual'||receipt){
  if(receipt?.accion==='UNIDAD'){
   expected=['EN_UNIDAD'];state='CONCLUIDA';patch.cierre=person;
  }else{
   expected=receipt?['EN_OOAD']:['ENVIADA','EN_OOAD'];state='RECIBIDA_PERSONAL';patch.recepcion=local;patch.recibio=person;
   notice='El OOAD recibió tu reclamación. Está pendiente de respuesta.';
  }
 }else if(action==='resolver'){
  assert(rows.length===1&&ctx.analiza&&row.payload.asignacion?.matricula===actor,403,'Solo el analista asignado puede responder.');
  expected=['EN_REVISION'];state='ATENDIDA';
  const result=String(b.resultado),detail=String(b.respuesta||'').trim(),pay=String(b.quincena||'').trim();
  assert(['Procedente','Improcedente','Previamente pagada'].includes(result)&&detail&&detail.length<=2000&&(!pay||quincenaPD44(pay))&&(result!=='Procedente'||pay),400,'Indica la respuesta y, si procede, la quincena de pago (AAAAQQQ).');
  patch={respondio:person,resolucion:result,conclusion:detail,quincena_proceso:pay,atencion:local};
  notice=result+'. '+detail+(pay?' Quincena de pago '+pay+'.':'');
 }else assert(false,400,'Acción no reconocida.');
 assert(rows.every(r=>expected.includes(r.estado)&&r.matricula&&(!receipt||r.payload[receipt.accion]===receipt.codigo)),409,'Hay folios en otra etapa. Revisa la selección antes de continuar.');
 const sql=[],data=JSON.stringify(rows.map(r=>({id:r.id,v:r.version})));
 // A single version guard covers the entire set, including concurrent scans.
 sql.push(db(`WITH lote AS (SELECT json_extract(value,'$.id') id,json_extract(value,'$.v') v FROM json_each(?))
 UPDATE pd44_solicitudes SET estado=?,payload=json_patch(payload,?),updated_at=?,version=version+1
 WHERE id IN (SELECT id FROM lote) AND (SELECT count(*) FROM lote JOIN pd44_solicitudes s ON s.id=lote.id AND s.version=lote.v)=?`,data,state,JSON.stringify(patch),now,rows.length));
 sql.push(db(`INSERT INTO pd44_eventos SELECT ?||':'||id,uuid,?,?,?,? FROM pd44_solicitudes WHERE id IN (SELECT value FROM json_each(?)) AND changes()=?`,
 code,action,actor,now,JSON.stringify({estado:state,...patch}),ids,rows.length));
 const gate='EXISTS(SELECT 1 FROM pd44_eventos WHERE id=?)',event=code+':'+row.id;
 if(relation)sql.push(db('INSERT INTO pd44_envios(codigo,accion,origen,destino,actor,nombre,fecha,casos) SELECT ?,?,?,?,?,?,?,? WHERE '+gate,
 code,action,relation.origen,relation.destino,actor,user.nombre,now,JSON.stringify(relation.casos),event));
 if(receipt)sql.push(db('UPDATE pd44_envios SET recibido=?,receptor=? WHERE codigo=? AND '+gate,now,actor,b.codigo,event));
 if(state==='RECIBIDA_PERSONAL')sql.push(db(`INSERT INTO documentos_recibidos SELECT 'R-'||printf('%06d',id),'RECLAMACIÓN PD44',uuid,matricula,?,? FROM pd44_solicitudes WHERE id IN (SELECT value FROM json_each(?)) AND `+gate,actor,now,ids,event));
 if(notice)sql.push(db(`INSERT INTO notificaciones(id,event_key,matricula,titulo,mensaje,url,fecha)
 SELECT lower(hex(randomblob(16))),?||':'||id,matricula,'Reclamación R-'||printf('%06d',id),?,'/mis-tramites',?
 FROM pd44_solicitudes WHERE id IN (SELECT value FROM json_each(?)) AND `+gate,'PD44:'+code,notice,now,ids,event));
 const result=await env.DB.batch(sql);
 assert(result[0].meta.changes===rows.length,409,'Otro usuario ya modificó estos folios. Actualiza la bandeja.');
 return json({cantidad:rows.length,relacion:relation,casos:state==='RECIBIDA_PERSONAL'?rows.map(r=>({id:r.id,version:r.version+1})):undefined});
}
