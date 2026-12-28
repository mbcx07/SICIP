import {leerFoto} from './foto-perfil.mjs'
import {cargarIndicador} from './indicador-ausencias.mjs'
import {puede,esAdmin} from './accesos.mjs'
import {displayName} from './domain.mjs'
import {extras,coincide,codigo,justificaciones,fechaValida,hoyLocal,coberturasDia,txtDia} from './asistencia-control.mjs'
import {afin} from './txt-reglas.mjs'
import {turnoTxt,reglaTurno} from './txt-elegibilidad.mjs'
import {ajustarRol} from './roles-madre.mjs'
import {tramo} from './txt-horarios.mjs'
const active="(SELECT value FROM settings WHERE key='active')"
const turnos=['1','2','3','4','5']
const dia=f=>new Date(f).getUTCDay()
const descanso=ciclo=>Array.from(ciclo||'',(v,i)=>v==='0'?(i+1)%7:-1).filter(i=>i>=0)
const plazaselect=`SELECT p.plaza,p.ocupante id,p.departamento dep,json_extract(p.json,'$.departamento_nombre') ads,
 json_extract(p.json,'$.servicio') servicio,json_extract(p.json,'$.categoria') categoria,json_extract(p.json,'$.localidad') localidad,
 json_extract(p.json,'$.horario') horario,CAST(json_extract(p.json,'$.turno_codigo') AS INTEGER) turno,
 json_extract(a.json,'$.nombre') nombre,d.ciclo,u.unidad,s.nombre unidadNombre
 FROM plazas p LEFT JOIN personas a ON a.corte=p.corte AND a.matricula=p.ocupante
 LEFT JOIN descansos_corte d ON d.corte=p.corte AND d.plaza=p.plaza AND d.matricula=p.ocupante
 LEFT JOIN personal_unidades u ON u.matricula=p.ocupante LEFT JOIN unidades_servicio s ON s.clave=u.unidad AND s.activo=1
 WHERE p.corte=${active}`
const lista=async(db,sql,...a)=>(await db(sql,...a).all()).results
async function perfiles(db,ids,cob){
 const map=new Map()
 if(!ids.length)return map
 const contratos=cob.filter(c=>c.tipo==='CONTRATO'&&ids.includes(c.suplente))
 const plazas=await lista(db,plazaselect+' AND (p.ocupante IN (SELECT value FROM json_each(?)) OR p.plaza IN (SELECT value FROM json_each(?)))',JSON.stringify(ids),JSON.stringify(contratos.map(c=>c.plaza)))
 const personas=await lista(db,`SELECT matricula id,json_extract(json,'$.nombre') nombre,tc, status,json_extract(json,'$.categoria_padron') categoria FROM personas WHERE corte=${active} AND matricula IN (SELECT value FROM json_each(?))`,JSON.stringify(ids))
 for(const p of personas){
  const tc=Number(p.tc),cs=contratos.filter(c=>c.suplente===p.id),c=cs[0]
  if(![2,8].includes(tc)||Number(p.status)!==1||tc===8&&cs.length!==1)continue
  const opciones=plazas.filter(z=>tc===8?z.plaza===String(c.plaza):z.id===p.id)
  if(opciones.length!==1)continue
  const z=opciones[0],dias=tc===8&&c.descansos_titular||descanso(z.ciclo)
  map.set(p.id,{id:p.id,nombre:displayName(p.nombre),categoria:tc===8?p.categoria||z.categoria:z.categoria,plaza:z.plaza,unidad:z.unidadNombre||c?.unidad||z.ads,ads:z.ads,localidad:z.localidad,turno:turnoTxt(z.turno),turnoId:String(z.turno),horario:tc===8&&c.horario||z.horario,dias,ciclo:dias.length===5?'F':'',tc})
 }
 return map
}
const firma=p=>JSON.stringify([p.plaza,p.horario,p.categoria,p.dias,p.unidad,p.localidad])
async function directorio(db,u,fecha,op,d,assert){
 const id=u.matricula
 if(op==='retirar'){
  await db('DELETE FROM txt_ofertas WHERE matricula=?',id).run()
  return {ok:true}
 }
 const cob=await coberturasDia(db,fecha)
 const yo=(await perfiles(db,[id],cob)).get(id)
 const actual=await db('SELECT datos FROM txt_ofertas WHERE matricula=?',id).first()
 const oferta=actual?JSON.parse(actual.datos):null
 if(op==='perfil'){
  const p=await db('SELECT payload FROM perfiles_personales WHERE matricula=?',id).first()
  const v=JSON.parse(p?.payload||'{}')
  return {yo,oferta,celular:v.celular||v.telefono||'',firma:yo&&firma(yo)}
 }
 assert(yo?.categoria&&yo.localidad,409,'Se requiere una plaza vigente identificada de base o un contrato de suplente para la fecha solicitada. Revisa tu adscripción con Personal.')
 assert(op==='foto'||d.firma===firma(yo)&&d.confirmo===true,409,'Verifica tu categoría y adscripción actuales.')
 if(op==='publicar'){
  assert(d.consentimiento===true&&d.contacto===true&&yo.horario&&yo.dias.length,400,'Confirma el horario, los descansos, el celular y la publicación voluntaria.')
  assert(/^\d{10}$/.test(d.celular)&&typeof d.celular==='string'&&Number.isFinite(d.precio)&&d.precio>=0&&d.precio<1000000,400,'Revisa el celular de 10 dígitos y la cotización en pesos.')
  assert(Array.isArray(d.dias)&&d.dias.length&&d.dias.every(x=>Number.isInteger(x)&&x>=0&&x<=6)&&Array.isArray(d.turnos)&&d.turnos.length&&d.turnos.every(x=>turnos.includes(x)),400,'Elige los días y turnos disponibles.')
  const datos={foto:d.foto===true,firma:firma(yo),dias:d.dias,turnos:d.turnos,celular:d.celular,precio:Math.round(d.precio*100)/100,nota:String(d.nota||'').slice(0,300)}
  await db("INSERT INTO txt_ofertas VALUES(?,?,'TXT-1',?) ON CONFLICT(matricula) DO UPDATE SET datos=excluded.datos,consentimiento=excluded.consentimiento,fecha=excluded.fecha",id,JSON.stringify(datos),new Date().toISOString()).run()
  return {ok:true}
 }
 assert(['buscar','foto'].includes(op)&&turnos.includes(d.turno),400,'Indica el turno solicitado.')
 const ofertas=await lista(db,`SELECT matricula id,datos FROM txt_ofertas WHERE consentimiento='TXT-1' AND matricula<>? AND EXISTS(SELECT 1 FROM json_each(datos,'$.dias') WHERE value=?) AND EXISTS(SELECT 1 FROM json_each(datos,'$.turnos') WHERE value=?)`,id,dia(fecha),d.turno)
 if(op==='foto'){
  const oferta=ofertas.find(x=>x.id===d.id&&JSON.parse(x.datos).foto===true)
  if(!oferta)return []
  ofertas.splice(0,ofertas.length,oferta)
 }
 const personas=await perfiles(db,ofertas.map(x=>x.id),cob)
 const ocupados=new Set((await txtDia(db,fecha)).flatMap(t=>[t.titular,t.sustituto]))
 for(const c of await extras(db,fecha))if(coincide({fecha,turno:d.turno,horario:yo.horario},c))ocupados.add(c.suplente)
 for(const x of await lista(db,justificaciones,fecha,fecha,fecha,fecha))if(codigo(x.tipo))ocupados.add(x.matricula)
 for(const x of await lista(db,"SELECT matricula FROM visita_diaria WHERE fecha=? GROUP BY matricula HAVING max(id) AND estado='F'",fecha))ocupados.add(x.matricula)
 const resultado=[]
 for(const x of ofertas){
  const p=personas.get(x.id),o=JSON.parse(x.datos)
  if(!p||ocupados.has(p.id)||o.firma!==firma(p)||!afin(yo.categoria,p.categoria))continue
  if(d.localidad&&d.localidad!==p.localidad)continue
  if(p.turno==='NOCTURNO'?p.turnoId===d.turno&&!p.dias.includes(dia(fecha)):reglaTurno({turno:turnoTxt(d.turno)},p,fecha))continue
  resultado.push({id:p.id,nombre:p.nombre,categoria:p.categoria,localidad:p.localidad,unidad:p.unidad,ads:p.ads,celular:o.celular,precio:o.precio,nota:o.nota,dias:o.dias,turnos:o.turnos,foto:o.foto===true})
 }
 return resultado.sort((a,b)=>a.precio-b.precio)
}
export function resumen(rows){
 const asignadas=new Set(rows.map(x=>x.plaza)).size
 const unicos=new Map()
 for(const r of rows)if(r.id&&r.trabaja){
  const ant=unicos.get(r.id)
  unicos.set(r.id,{ausente:!!(ant?.ausente||r.ausente),cubierta:!!(ant?.cubierta||r.ausente&&r.cobertura)})
 }
 const esperados=unicos.size,ausencias=[...unicos.values()].filter(x=>x.ausente).length,cubiertas=[...unicos.values()].filter(x=>x.cubierta).length
 return {plazas:asignadas,esperados,ausencias,cubiertas,pendientes:ausencias-cubiertas,sinRol:rows.filter(r=>r.id&&!r.ciclo).length,
  indice:esperados?100*ausencias/esperados:null,cobertura:ausencias?100*cubiertas/ausencias:null,
  color:!ausencias?'gris':cubiertas===ausencias?'verde':cubiertas?'amarillo':'rojo'}
}
async function incidencias(db,fecha){
 const eventos=new Map(),agregar=(id,tipo,clave=codigo(tipo))=>{
  if(!clave)return
  if(!eventos.has(id))eventos.set(id,new Map())
  eventos.get(id).set(clave,tipo)
 }
 for(const r of await lista(db,justificaciones,fecha,fecha,fecha,fecha))agregar(r.matricula,r.tipo)
 for(const r of await lista(db,"SELECT matricula,tipo FROM personal_incidencias WHERE fecha=? AND estado NOT IN ('CANCELADA','CANCELADO','ELIMINADO')",fecha))agregar(r.matricula,r.tipo)
 for(const r of await lista(db,"SELECT matricula,json_extract(payload,'$.tipoHorario') tipo FROM pases_registros WHERE estado<>'CANCELADO' AND json_extract(payload,'$.fecha')=?",fecha))agregar(r.matricula,'Pase '+r.tipo,'P')
 for(const r of await lista(db,`SELECT matricula,json_extract(datos,'$.tipo') tipo FROM licencias_sicip l WHERE json_extract(datos,'$.inicio')<=? AND json_extract(datos,'$.fin')>=? AND EXISTS (SELECT 1 FROM documentos_recibidos WHERE folio='LIC-'||l.id)`,fecha,fecha))agregar(r.matricula,r.tipo,'L')
 return eventos
}
async function reporte(db,fecha,unidad){
 const rows=await lista(db,plazaselect+(unidad?' AND u.unidad=?':''),...(unidad?[unidad]:[]))
 const unidades=await lista(db,'SELECT clave,nombre FROM unidades_servicio WHERE activo=1'+(unidad?' AND clave=?':''),...(unidad?[unidad]:[]))
 const eventos=await incidencias(db,fecha)
 const visitas=new Map((await lista(db,`SELECT v.* FROM visita_diaria v WHERE fecha=? AND id IN (SELECT max(id) FROM visita_diaria WHERE fecha=? GROUP BY matricula,plaza)`,fecha,fecha)).map(v=>[v.matricula+'-'+v.plaza,v]))
 const cob=await coberturasDia(db,fecha)
 const txt=await txtDia(db,fecha)
 const nombres=new Map((await lista(db,`SELECT matricula,json_extract(json,'$.nombre') nombre FROM personas WHERE corte=${active} AND matricula IN (SELECT value FROM json_each(?))`,JSON.stringify([...txt.map(t=>t.sustituto),...cob.map(c=>c.suplente)]))).map(x=>[x.matricula,displayName(x.nombre)]))
 const nombresTipo={TIEMPO_EXTRA:'Tiempo extra',CONTRATO:'Sustitución',NIVELACION:'Nivelación',GUARDIA_FESTIVA:'Guardia'}
 const suplencia=(tipo,id)=>tipo+' · '+(nombres.get(id)||id)
 const roles=new Map()
 for(const x of await lista(db,`SELECT matricula,inicio,fin,rol FROM vacaciones_roles_madre r WHERE carga=(SELECT value FROM settings WHERE key='roles_madre_2027') AND substr(periodo,4,2) NOT IN ('07','08') AND inicio<=? AND fin>=date(?,'-30 days') AND NOT EXISTS (SELECT 1 FROM vacaciones_registros v WHERE v.matricula=r.matricula AND v.estado IN ('AUTORIZADA','CAPTURADA_SIAP','SUSTITUIDA') AND coalesce(json_extract(v.plan,'$.madre.inicio'),json_extract(v.plan,'$.inicio'))=r.inicio) ORDER BY inicio`,fecha,fecha))roles.set(x.matricula,x)
 const ajustes=new Map(),unidadesDepto=new Map()
 for(const r of rows)if(r.unidad){
  if(!unidadesDepto.has(r.dep))unidadesDepto.set(r.dep,new Set())
  unidadesDepto.get(r.dep).add(r.unidad)
 }
 const grupos=new Map(unidades.map(x=>[x.clave,{...x,rows:[],lugares:new Map()}]))
 for(const r of rows){
  const alternativas=unidadesDepto.get(r.dep)
  if(!r.unidad&&r.dep&&alternativas?.size===1)r.unidad=[...alternativas][0]
  const key=grupos.has(r.unidad)?r.unidad:'?'
  if(!grupos.has(key))grupos.set(key,{clave:key,nombre:'Sin unidad homologada',rows:[],lugares:new Map()})
  const g=grupos.get(key)
  g.rows.push(r)
  if(r.localidad)g.lugares.set(r.localidad,(g.lugares.get(r.localidad)||0)+1)
  r.turno=String(r.turno||'0')
  r.servicio=r.servicio||r.ads||'Sin servicio'
  if(!r.id)continue
  r.nombre=displayName(r.nombre||r.id)
  const v=visitas.get(r.id+'-'+r.plaza)
  const motivos=new Map(eventos.get(r.id)||[])
  const t=txt.find(t=>t.titular===r.id)
  const c=cob.filter(c=>c.titular===r.id&&(!c.plaza||c.plaza===r.plaza))
  if(t)motivos.set('T','TXT')
  const rol=roles.get(r.id)
  if(rol){
   const k=[rol.rol,rol.fin,r.ciclo,r.turno,r.horario].join('/')
   if(!ajustes.has(k)){
    const horas=tramo(r.horario),hh=n=>String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
    const patron=['1','2'].includes(r.turno)?'SEMANAL':r.ciclo==='0000011'?'ACUMULADA_SD':null
    ajustes.set(k,horas&&ajustarRol(rol,{patron,ciclo:r.ciclo,ancla:'2027-01-04',hora_inicio:hh(horas[0]),hora_fin:hh(horas[1])}).ajustado||rol)
   }
   const real=ajustes.get(k)
   if(real.inicio<=fecha&&fecha<=real.fin&&!motivos.has('V'))motivos.set('V','Vacaciones programadas')
  }
  r.cobertura=[...new Set([...(t?[suplencia('TXT',t.sustituto)]:[]),...c.map(x=>suplencia(nombresTipo[x.tipo],x.suplente))])].join(' · ')
  for(const x of c)if(x.motivo!=='6TO_Y_7MO'&&x.titular!==x.suplente&&codigo(x.motivo))motivos.set(codigo(x.motivo),x.motivo)
  r.trabaja=!!(r.ciclo?.[(dia(fecha)+6)%7]==='1'||c.some(x=>x.tipo==='GUARDIA_FESTIVA'&&x.titular===x.suplente))
  r.falta=v?.estado==='F'&&![...motivos.keys()].some(k=>k!=='P')
  if(r.falta)motivos.set('F','Falta')
  r.claves=[...motivos.keys()]
  r.motivo=[...motivos.values()].join(' · ')
  r.ausente=r.claves.some(k=>k!=='P')
  r.nota=v?.nota||''
  r.version=v?.id||0
  r.revisado=v?.estado==='PRESENTE'
 }
 return [...grupos.values()].map(({rows,lugares,...g})=>({...g,localidad:[...lugares].sort((a,b)=>b[1]-a[1])[0]?.[0]||'',rows}))
}
export async function asistenciaAPI(request,env,{session,body,run,json,assert,account,cleanUser}){
 const auth=await session(request,env),raw=await account(auth.matricula)
 assert(raw?.activo,403,'Cuenta inactiva.')
 const u=cleanUser(raw,auth.matricula),db=(s,...a)=>run(env,s,...a)
 const url=new URL(request.url),modo=url.pathname.split('/').pop()
 if(modo==='foto'&&request.method==='GET'){
  const {fecha,turno,id}=Object.fromEntries(url.searchParams)
  assert(fechaValida(fecha)&&fecha>=hoyLocal()&&id,400,'Fecha o perfil inválido.')
  const [r]=await directorio(db,u,fecha,'foto',{id,turno},assert)
  assert(r?.foto,404,'Foto no disponible.')
  const p=await db('SELECT json FROM personas WHERE corte='+active+' AND matricula=?',id).first()
  return leerFoto(env,run,account,id,JSON.parse(p?.json||'{}'))
 }
 assert(request.method==='POST',405,'Acción no permitida.')
 const d=await body(request,6000),fecha=d.fecha||hoyLocal()
 assert(fechaValida(fecha),400,'Fecha inválida.')
 if(modo==='directorio'){
  assert(['perfil','buscar','publicar','retirar'].includes(d.op),400,'Acción inválida.')
  if(d.op==='buscar'||d.op==='publicar')assert(fecha>=hoyLocal(),400,'Selecciona hoy o una fecha futura.')
  return json(await directorio(db,u,fecha,d.op,d,assert))
 }
 const admin=esAdmin(u),personal=['AREA_PERSONAL','FUERZA_TRABAJO'].includes(u.rol)
 const monitor=modo==='monitor'
 assert(monitor||modo==='visita',404,'Módulo no disponible.')
 assert(admin||(monitor?personal&&puede(u,'personal.faltas'):(personal||u.rol==='JEFE_SERVICIO')&&puede(u,'jefe.historial')),403,'No tienes acceso al reporte solicitado.')
 const propia=await db('SELECT unidad FROM personal_unidades p JOIN unidades_servicio s ON s.clave=p.unidad AND s.activo=1 WHERE matricula=?',u.matricula).first()
 const unidad=monitor?'':admin&&d.unidad?d.unidad:propia?.unidad
 if(!monitor)assert(unidad,409,'Falta asignar tu unidad en Personal.')
 const grupos=await reporte(db,fecha,unidad)
 const filtrar=rows=>rows.filter(x=>!d.turno||d.turno===x.turno)
 if(monitor){
  const indicador=await cargarIndicador(db,fecha),metricas=rows=>({...resumen(rows),indicador:indicador(rows)})
  const general=filtrar(grupos.flatMap(x=>x.rows))
  return json({global:metricas(general),unidades:grupos.map(({rows,...g})=>{
   const list=filtrar(rows)
   return {...g,...metricas(list),turnos:[...new Set(list.map(r=>r.turno))].sort().map(turno=>({turno,...metricas(list.filter(x=>x.turno===turno))}))}
  })})
 }
 const g=grupos.find(x=>x.clave===unidad)
 assert(g,403,'Verifica la unidad asignada.')
 const personas=g.rows.filter(x=>x.id).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'))
 if(d.estado){
  const r=personas.find(x=>x.plaza===d.plaza&&x.id===d.id)
  assert(r&&r.id!==u.matricula&&r.unidad===unidad&&fecha<=hoyLocal(),403,'No puedes modificar esta asistencia.')
  assert(['F','PRESENTE','RETIRO'].includes(d.estado)&&typeof d.nota==='string'&&d.nota.length<=500,400,'Verifica el registro.')
  assert(d.version===r.version,409,'La asistencia cambió. Actualiza la lista.')
  if(d.estado==='RETIRO'){
   const autor=await db('SELECT actor FROM visita_diaria WHERE id=?',r.version).first()
   assert(r.falta&&(admin||autor?.actor===u.matricula),403,'Solo el jefe que registró la falta o Administración puede retirarla.')
  }else assert(r.trabaja&&!r.motivo&&!r.falta,409,'Solo procede para personal programado sin incidencia.')
  const guardado=await db(`INSERT INTO visita_diaria(fecha,matricula,plaza,unidad,turno,actor,estado,nota,registro)
  SELECT ?,?,?,?,?,?,?,?,? WHERE coalesce((SELECT max(id) FROM visita_diaria WHERE fecha=? AND matricula=? AND plaza=?),0)=?`,fecha,r.id,r.plaza,unidad,r.turno,u.matricula,d.estado,d.nota.trim(),new Date().toISOString(),fecha,r.id,r.plaza,r.version).run()
  assert(guardado.meta.changes,409,'La asistencia cambió. Actualiza la lista.')
  return json({ok:true})
 }
 return json({unidad:g.nombre,fecha,personas:filtrar(personas),jefe:u.nombre})
}
