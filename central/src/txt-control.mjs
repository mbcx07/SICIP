import {nivelacionTxt} from './txt-nivelacion.mjs'
import {validarDiaTxt} from './asistencia-control.mjs'
import {jornadaPersonal} from './personal-jornadas.mjs'
import {validarSemana} from './txt-semana.mjs'
import {turnoTxt,bloqueoJustificable,impedimentoTxt,validarTurnoTxt} from './txt-elegibilidad.mjs'
import {topes} from './txt-reglas.mjs'
import {displayName} from './domain.mjs'
import {esAdmin} from './accesos.mjs'

export const esTxt=tipo=>/(\bT\s*X\s*T\b|TRABAJADOR [AX] TRABAJADOR)/i.test(tipo)
// Los acuses anteriores al control dual sólo identifican al titular.
const registros=`(SELECT folio,fecha,titular,sustituto FROM txt_control WHERE cancelado IS NULL
 UNION ALL SELECT r.folio,r.inicio,r.matricula,NULL FROM recepcion_documentos r
 WHERE (upper(r.tipo) LIKE 'TXT%' OR upper(r.tipo) LIKE 'TRABAJADOR _ TRABAJADOR%')
 AND r.estado NOT IN ('CANCELADO','ELIMINADO')
 AND NOT EXISTS(SELECT 1 FROM txt_control c WHERE c.folio=r.folio))`
const filtro="fecha BETWEEN ? AND ? AND (titular=? OR sustituto=?)"
const rango=(f,id)=>[f.slice(0,7)+'-01',f.slice(0,7)+'-31',id,id]
export async function contador(db,id,f,ciclo){
 const filas=(await db('SELECT folio,fecha,titular FROM '+registros+' WHERE '+filtro+' ORDER BY fecha',...rango(f,id)).all()).results
 return {id,ciclo,tope:topes(f)[ciclo],total:new Set(filas.map(r=>r.fecha)).size,folios:filas.map(r=>({folio:r.folio,fecha:r.fecha,rol:r.titular===id?'Sustituido':'Sustituto'}))}
}
async function perfilTxt(db,t,assert,administrativo,rol){
  const id=t['MAT'+rol],fecha=t.DIATXT
  const r=await db("SELECT corte,json FROM personas WHERE matricula=? AND corte=(SELECT value FROM settings WHERE key='active')",id).first()
  assert(r,400,'Verifica la matrícula '+id+' en el padrón vigente.')
  const persona=JSON.parse(r.json),tc=Number(persona.tipo_contratacion_codigo??persona.tipo_contratacion_clave)
  const rechazo=impedimentoTxt(rol==='TITULAR'?{tc}:null,rol==='SUST'?{tc}:null)
  assert(!rechazo,400,rechazo)
  let plaza=t['PLAZA'+rol]
  const nivel=tc===2?await nivelacionTxt(db,id,fecha,r.corte,assert):null
  if(administrativo){
   assert((t['nivelacion'+rol]||null)===(nivel?.solicitud||null),409,'La nivelación cambió. Verifica la cédula antes de recibirla.')
   if(nivel){
    assert(plaza===nivel.z.plaza&&t['TURN'+rol]===nivel.turno&&(!nivel.horario||nivel.horario===t['HOR'+rol]),409,'La plaza o el turno de nivelación cambió. Verifica el TXT.')
   }
  }
  if(nivel){
   const ciclo=({2:'O',4:'D',5:'F'})[nivel.dias?.length]||t['CICLO'+rol]
   if(!administrativo)Object.assign(t,{['nivelacion'+rol]:nivel.solicitud,['TURN'+rol]:nivel.turno,['HOR'+rol]:nivel.horario,['PLAZA'+rol]:nivel.z.plaza,['DESC'+rol]:nivel.dias,['CAT'+rol]:JSON.parse(nivel.z.json).categoria,['CICLO'+rol]:ciclo})
   return {turno:nivel.turno,tc,dias:nivel.dias,ciclo,nivelacion:nivel.solicitud}
  }
  let contrato
  if(tc===8){
   const contratos=await db(`SELECT payload,json_extract(payload,'$.plaza') plaza FROM contrataciones
    WHERE estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA') AND json_extract(payload,'$.tipo')='CONTRATO'
    AND json_extract(payload,'$.suplente')=? AND json_extract(payload,'$.inicio')<=? AND json_extract(payload,'$.fin')>=? LIMIT 2`,id,fecha,fecha).all()
   assert(contratos.results.length===1||(!contratos.results.length&&t.contratoExterno&&t.fundamento),400,'Verifica el contrato vigente de '+id+'. Convenio TXT, numeral 4.')
   contrato=JSON.parse(contratos.results[0]?.payload||'{}')
   plaza=contratos.results[0]?.plaza||plaza
  }
  const filas=await db('SELECT json FROM plazas WHERE corte=? AND '+(plaza?'plaza=?':'ocupante=?')+' LIMIT 2',r.corte,plaza||id).all()
  const turno=(filas.results.length===1&&turnoTxt(JSON.parse(filas.results[0].json).turno_codigo))||t['TURN'+rol]
  const j=(await jornadaPersonal(null,(_,sql,...args)=>db(sql,...args),id,r.corte,plaza||''))?.payload
  const dias=contrato?.descansos_titular??j?.descansos?.map(n=>(n+1)%7)
  return {turno,tc,dias,fijo:j?.descanso_fijo,ciclo:t['CICLO'+rol]}
}
async function verificarParticipantes(db,t,assert,administrativo=false){
 const perfiles=await Promise.all(['TITULAR','SUST'].map(rol=>perfilTxt(db,t,assert,administrativo,rol)))
 const [a,b]=perfiles
 if(!administrativo){
  if(bloqueoJustificable(a,b,t.DIATXT,t)){
   const motivo=typeof t.excepcionTurno==='string'?t.excepcionTurno.trim():''
   assert(motivo.length>=10&&motivo.length<=1000,400,'Bloqueo por mismo turno. Explica la nivelación, el turno y los descansos efectivos en la justificación (10 a 1000 caracteres).')
   t.excepcionTurno=motivo
  }else delete t.excepcionTurno
 }
 const bloqueo=impedimentoTxt(a,b)||validarTurnoTxt(a,b,t.DIATXT,t)
 t.descansa=b.turno!=='NOCTURNO'&&!!b.dias?.includes(new Date(t.DIATXT).getUTCDay())
 assert(!bloqueo,400,bloqueo)
 assert(perfiles.every(p=>p.turno),400,'No se pudo verificar el turno de ambas plazas. Revisa el padrón antes de recibir el TXT.')
 await validarDiaTxt(db,t,assert)
 return validarSemana(db,t,b,assert)
}
export async function fichaTxt(db,folio,assert){
 const nacional=folio.startsWith('TXN-')
 const r=await(nacional?db('SELECT datos FROM txt_nacional WHERE folio=?',folio):db('SELECT datos,cancelacion FROM txt_administrativo WHERE id=?',Number(folio.slice(4)))).first()
 if(!r)return null
 assert(!r.cancelacion&&!(await db('SELECT cancelado FROM txt_control WHERE folio=?',folio).first())?.cancelado,409,'TXT cancelado. No procede su recepción.')
 const t=JSON.parse(r.datos),f=t.DIATXT
 const incompatibles=await verificarParticipantes(db,t,assert,!nacional)
 const control=await Promise.all([contador(db,t.MATTITULAR,f,t.CICLOTITULAR),contador(db,t.MATSUST,f,t.CICLOSUST)])
 return {folio,incompatibles,tipo:nacional?'TXT nacional':'TXT Administrativo',registro:folio,matricula:t.MATTITULAR,nombre:t.NOMTITULAR,inicio:f,fin:f,estado:'VIGENTE',control}
}
export function reservarTxt(db,d,actor,now,assert){
 const [a,b]=d.control
 for(const c of d.control)assert(c.total<c.tope,409,'No se puede recibir el TXT. La matrícula '+c.id+' ya tiene '+c.total+' de '+c.tope+' en '+d.inicio.slice(0,7)+'. Revisa y cancela únicamente un TXT que no se realizó.')
 for(const c of d.control)assert(!c.folios.some(x=>x.fecha===d.inicio),409,'La matrícula '+c.id+' ya tiene un TXT el '+d.inicio+'.')
 const origen=d.folio.startsWith('TXT-')?"EXISTS(SELECT 1 FROM txt_administrativo WHERE id=CAST(substr(?,5) AS INTEGER) AND cancelacion IS NULL)":"EXISTS(SELECT 1 FROM txt_nacional WHERE folio=? AND json_extract(datos,'$.MATTITULAR')=? AND json_extract(datos,'$.MATSUST')=? AND json_extract(datos,'$.DIATXT')=? AND json_extract(datos,'$.CICLOTITULAR')=? AND json_extract(datos,'$.CICLOSUST')=?)"
 return db(`INSERT INTO txt_control(folio,fecha,titular,sustituto,ciclo_t,ciclo_s,actor,registrado)
 SELECT ?,?,?,?,?,?,?,? WHERE ${origen}
 AND (SELECT count(DISTINCT fecha) FROM ${registros} WHERE ${filtro})<?
 AND (SELECT count(DISTINCT fecha) FROM ${registros} WHERE ${filtro})<?
 AND NOT EXISTS(SELECT 1 FROM ${registros} WHERE fecha=? AND (titular IN (?,?) OR sustituto IN (?,?)))
 AND NOT EXISTS(SELECT 1 FROM txt_control WHERE cancelado IS NULL AND sustituto=? AND fecha IN (SELECT value FROM json_each(?)))
 ON CONFLICT(folio) DO NOTHING`,d.folio,d.inicio,a.id,b.id,a.ciclo,b.ciclo,actor,now,d.folio,...(d.folio.startsWith('TXN-')?[a.id,b.id,d.inicio,a.ciclo,b.ciclo]:[]),...rango(d.inicio,a.id),a.tope,...rango(d.inicio,b.id),b.tope,d.inicio,a.id,b.id,a.id,b.id,b.id,JSON.stringify(d.incompatibles||[]))
}
export async function controlAPI(req,env,{run,body,json,assert},u,persona){
 const db=(s,...a)=>run(env,s,...a)
 const d=req.method==='GET'?Object.fromEntries(new URL(req.url).searchParams):await body(req,4000)
 const now=new Date().toISOString()
 if(req.method==='POST'&&d.cancelar){
  const motivo=String(d.motivo||'').trim()
  assert(motivo.length>=5&&motivo.length<=500,400,'Justifica por qué no se realizó el TXT.')
  const anterior=!await db('SELECT 1 FROM txt_control WHERE folio=?',d.cancelar).first()
  const guard=crypto.randomUUID()
  await env.DB.batch([
   anterior
    ?db(`UPDATE recepcion_documentos SET estado='CANCELADO' WHERE folio=? AND estado='RECIBIDO'
       AND (upper(tipo) LIKE 'TXT%' OR upper(tipo) LIKE 'TRABAJADOR _ TRABAJADOR%')
       AND (recibido_por=? OR ?=1) AND NOT EXISTS(SELECT 1 FROM txt_control WHERE folio=?)`,
       d.cancelar,u.matricula,esAdmin(u)?1:0,d.cancelar)
    :db('UPDATE txt_control SET cancelado=?,motivo=?,cancela=? WHERE folio=? AND cancelado IS NULL AND (actor=? OR ?=1) AND NOT EXISTS(SELECT 1 FROM recepcion_documentos WHERE folio=? AND estado IN (\'TRABAJADO\',\'EN_TRANSITO\'))',now,motivo,u.matricula,d.cancelar,u.matricula,esAdmin(u)?1:0,d.cancelar),
   db('INSERT INTO recepcion_guardas VALUES(?,changes())',guard),
   db('DELETE FROM recepcion_guardas WHERE id=?',guard),
   db("UPDATE recepcion_documentos SET estado='CANCELADO',version=version+1 WHERE folio=?",d.cancelar),
   db("INSERT INTO recepcion_eventos SELECT ?,id,NULL,?,'CANCELAR_TXT',?,? FROM recepcion_documentos WHERE folio=?",guard,u.matricula,now,JSON.stringify({motivo})),
   db("UPDATE txt_administrativo SET cancelacion=?,cancelado_por=?,cancelado_en=? WHERE 'TXT-'||id=?",motivo,u.matricula,now,d.cancelar)
  ]).catch(()=>assert(false,409,'Solo quien recibió o Administración puede cancelar un TXT pendiente que no se realizó y no está en tránsito.'))
  return json({ok:true})
 }
 const f=d.fecha
 let perfil
 if(req.method==='GET'&&d.perfil==='1'){
  assert(/^\d{4}-\d\d-\d\d$/.test(f)&&Number.isFinite(Date.parse(f)),400,'Verifica la fecha.')
  perfil=await perfilTxt(db,{MATTITULAR:d.titular,DIATXT:f},assert,false,'TITULAR')
  if(perfil.nivelacion&&perfil.ciclo)d.ciclo=perfil.ciclo
 }
 if(req.method==='GET'&&!d.ciclo){
  const rows=await db("SELECT ciclo FROM descansos_corte WHERE corte=(SELECT value FROM settings WHERE key='active') AND matricula=? LIMIT 2",d.titular).all()
  if(rows.results.length===1)d.ciclo=frecuencia(rows.results[0].ciclo)
  if(!d.ciclo)return json({elegir:true,perfil})
 }
 assert(/^\d{4}-\d\d-\d\d$/.test(f)&&Number.isFinite(Date.parse(f))&&new Date(f).toISOString().startsWith(f)&&Object.hasOwn(topes(f),d.ciclo),400,'Verifica fecha y frecuencia.')
 const a=await persona(d.titular)
 assert(a,400,'Selecciona al titular.')
 if(req.method==='GET')return json({...await contador(db,d.titular,f,d.ciclo),perfil})
 assert(req.method==='POST',405,'Método inválido.')
 return json({folio:await registrarNacional(db,d,u,persona,now,assert)})
}
export async function registrarNacional(db,d,u,persona,now,assert,pendientes=null){
 const f=d.fecha
 assert(/^\d{4}-\d\d-\d\d$/.test(f)&&Number.isFinite(Date.parse(f))&&new Date(f).toISOString().startsWith(f)&&Object.hasOwn(topes(f),d.ciclo),400,'Verifica fecha y frecuencia del titular.')
 const a=await persona(d.titular)
 assert(a&&d.sustituto,400,'Selecciona al titular y al sustituto.')
 const b=await persona(d.sustituto)
 assert(b&&d.titular!==d.sustituto&&Object.hasOwn(topes(f),d.cicloS),400,'Verifica al sustituto y su frecuencia.')
 const n=String(d.numero||'').trim().toUpperCase()
 assert(/^[A-Z0-9]{5,40}$/.test(n),400,'Captura el folio nacional alfanumérico.')
 const folio='TXN-'+n
 assert(!await db('SELECT 1 FROM recepcion_documentos WHERE folio=?',n).first(),409,'Este folio nacional ya fue recibido.')

 const validacion={excepcionTurno:d.excepcionTurno,CICLOTITULAR:d.ciclo,MATTITULAR:d.titular,MATSUST:d.sustituto,DIATXT:f,CICLOSUST:d.cicloS,fijo:d.fijo??'',velada:d.velada===true}
 const incompatibles=await verificarParticipantes(db,validacion,assert)
 d={...d,ciclo:validacion.CICLOTITULAR,cicloS:validacion.CICLOSUST}
 await verificarFrecuencia(db,d,assert,validacion)
 const datos=JSON.stringify({...validacion,NOMTITULAR:displayName(a.nombre),NOMSUST:displayName(b.nombre),DIATXT:f,CICLOTITULAR:d.ciclo,CICLOSUST:d.cicloS})
 const alta=db(`INSERT INTO txt_nacional VALUES(?,?,?,?) ON CONFLICT(folio) DO UPDATE SET datos=excluded.datos,fecha=excluded.fecha
  WHERE actor=excluded.actor AND NOT EXISTS(SELECT 1 FROM txt_control WHERE folio=excluded.folio)`,folio,datos,u.matricula,now)
 if(pendientes){
  pendientes.push(alta)
  return {folio,incompatibles,inicio:f,control:await Promise.all([contador(db,d.titular,f,d.ciclo),contador(db,d.sustituto,f,d.cicloS)])}
 }
 await alta.run()
 assert((await db('SELECT datos FROM txt_nacional WHERE folio=?',folio).first()).datos===datos,409,'Folio nacional ya registrado con datos diferentes.')
 return folio
}

async function verificarFrecuencia(db,d,assert,t){
 for(const [id,ciclo] of [[d.titular,d.ciclo],[d.sustituto,d.cicloS]]){
  if(t[id===d.titular?'nivelacionTITULAR':'nivelacionSUST'])continue
  const c=await db("SELECT ciclo FROM descansos_corte WHERE corte=(SELECT value FROM settings WHERE key='active') AND matricula=? LIMIT 2",id).all()
  if(c.results.length===1){
   const fija=frecuencia(c.results[0].ciclo)
   assert(!fija||fija===ciclo,400,'La frecuencia de '+id+' no coincide con el rol de descansos registrado.')
  }
 }
}

const frecuencia=ciclo=>({5:'O',3:'D',2:'F'})[String(ciclo).split('').filter(v=>v!=='0').length]
