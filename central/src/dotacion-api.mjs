import {movimientos} from './dotacion.mjs';
import {displayName} from './domain.mjs';
export async function dotacion(request,env,{run,json,assert,body,account,persona,actorNombre,u,now,admin}){
 const sql=(q,...args)=>run(env,q,...args), mat=u.matricula;
 const url=new URL(request.url), rel=url.searchParams.get('relacion');
 if(request.method==='GET'&&url.searchParams.get('recibidas')==='1'){
  if(rel)return json((await sql('SELECT * FROM dotacion_recepciones WHERE destino=? AND relacion=? ORDER BY id',mat,rel).all()).results);
  const before=Number(url.searchParams.get('antes')||0);
  assert(Number.isSafeInteger(before)&&before>=0,400,'Página inválida.');
  return json((await sql(`SELECT relacion,min(id) id,derivado,emisor_nombre,count(*) cantidad FROM dotacion_recepciones
    WHERE destino=? AND relacion IS NOT NULL GROUP BY relacion HAVING ?=0 OR min(id)<? ORDER BY min(id) DESC LIMIT 50`,mat,before,before).all()).results);
 }
 const acceso=admin?'1':'emisor=?', params=admin?[]:[mat];
 const consulta=async key=>(await sql('SELECT * FROM dotacion_recepciones WHERE '+acceso+' AND relacion=? ORDER BY id',...params,key).all()).results;
 if(request.method==='GET'){
  if(rel)return json(await consulta(rel));
  const antes=Number(url.searchParams.get('antes')||0);
  assert(Number.isSafeInteger(antes)&&antes>=0,400,'Página inválida.');
  return json((await sql('SELECT * FROM dotacion_recepciones WHERE '+acceso+' AND (?=0 OR id<?) ORDER BY id DESC LIMIT 100',...params,antes,antes).all()).results);
 }
 assert(request.method==='POST',405,'Método inválido.');
 const d=await body(request,12000),key=d.request_key;
 assert(typeof key==='string'&&/^[a-f0-9-]{36}$/.test(key),400,'Falta el identificador de captura.');
 if(d.ids){
  const ids=d.ids;
  assert(Array.isArray(ids)&&ids.length&&ids.length<=100&&ids.every(Number.isSafeInteger)&&new Set(ids).size===ids.length,400,'Selecciona de 1 a 100 movimientos.');
  const lista=JSON.stringify(ids);
  // Una sola actualización condicionada evita relaciones parciales aun con capturas simultáneas.
  await sql(`UPDATE dotacion_recepciones SET relacion=?,derivado=? WHERE id IN (SELECT value FROM json_each(?))
   AND NOT EXISTS(SELECT 1 FROM dotacion_recepciones WHERE relacion=?)
   AND (SELECT count(*)=? AND count(DISTINCT destino)=1 FROM dotacion_recepciones
        WHERE id IN (SELECT value FROM json_each(?)) AND emisor=? AND relacion IS NULL)`,key,now,lista,key,ids.length,lista,mat).run();
  const rows=await consulta(key);
  assert(rows.length===ids.length&&rows.every(r=>r.emisor===mat&&ids.includes(r.id)),409,'Selecciona movimientos propios pendientes de un mismo destinatario. Actualiza la lista.');
  return json(rows);
 }
 const {subcomision,movimiento,matricula,destino}=d;
 assert(Object.hasOwn(movimientos,subcomision)&&movimientos[subcomision].includes(movimiento),400,'Selecciona un movimiento válido de la subcomisión.');
 const tipo=String(d.tipo||'').trim(),obs=String(d.observaciones||'').trim();
 assert(tipo&&tipo.length<=150&&obs.length<=2000,400,'Revisa el tipo de documento y las observaciones.');
 assert(typeof matricula==='string'&&typeof destino==='string'&&matricula&&destino,400,'Selecciona trabajador y destinatario.');
 const worker=await persona(matricula),receiver=await persona(destino);
 assert(worker&&receiver&&destino!==mat&&(await account(destino))?.activo===true,400,'Elige al trabajador y a otra persona con cuenta activa para recibir la derivación.');
 const registro=sql(`INSERT INTO dotacion_recepciones(solicitud,subcomision,movimiento,tipo,observaciones,matricula,nombre,fecha,emisor,emisor_nombre,destino,destino_nombre)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(solicitud) DO NOTHING`,key,subcomision,movimiento,tipo,obs,matricula,displayName(worker.nombre),now,mat,actorNombre,destino,displayName(receiver.nombre));
 const aviso=sql(`INSERT INTO notificaciones(id,event_key,matricula,titulo,mensaje,url,fecha)
  SELECT ?, 'DOTACION_RECIBIDA:' || solicitud, matricula, 'Trámite recibido en Dotación de Recursos Humanos',
   'La Oficina de Dotación de Recursos Humanos recibió tu trámite de ' || subcomision || ' · ' || movimiento ||
   '. Folio MD-' || printf('%06d',id) || '. Recepción: ' || strftime('%d/%m/%Y a las %H:%M',fecha,'-7 hours') || ' (hora de La Paz).',
   '/mis-tramites',fecha
  FROM dotacion_recepciones WHERE solicitud=? AND changes()=1
  ON CONFLICT(event_key) DO NOTHING`,crypto.randomUUID(),key);
 await env.DB.batch([registro,aviso]);
 const row=await sql('SELECT * FROM dotacion_recepciones WHERE solicitud=?',key).first();
 assert(row.emisor===mat&&row.matricula===matricula&&row.destino===destino&&row.movimiento===movimiento&&row.tipo===tipo&&row.observaciones===obs,409,'Captura ya utilizada con otros datos. Actualiza el historial.');
 return json(row);
}
