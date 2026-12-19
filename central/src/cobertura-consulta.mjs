import {rolesMadre,agregarProgramacion} from './roles-madre.mjs'
import {bloqueoHorario} from './tiempo-extra-turnos.mjs'
import {compatibles} from './categorias-afines.mjs'
import {consultaHistorica} from './tramites-datos.mjs'
import {leerHistorial,clasificarHecho} from './historial-domain.mjs'
import {dateValue} from './contratacion-domain.mjs'
import {quincenaDe} from './contratacion-config.mjs'

// La persona que deja su plaza para nivelarse figura como suplente en la papeleta de pago.
export const pagoNivelacionSQL=`SELECT 1 FROM contrataciones
 WHERE estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA')
 AND json_extract(payload,'$.tipo')='NIVELACION'
 AND json_extract(payload,'$.suplente')=?
 AND json_extract(payload,'$.inicio')<=? AND json_extract(payload,'$.fin')>=? LIMIT 1`
export const requierePago=d=>d.tipo==='CONTRATO'&&d.motivo==='NIVELACION'
export const avisoPago='No se puede generar el contrato porque el titular no tiene una solicitud vigente de pago de nivelación que cubra todo el periodo solicitado. Registra primero la nivelación o corrige las fechas.'
export async function bloqueoPago(db,d){
 if(!requierePago(d))return ''
 if(!d.titular||!d.inicio||!d.fin)return 'Selecciona al titular y completa las fechas para validar su nivelación.'
 return await db(pagoNivelacionSQL,d.titular,d.inicio,d.fin).first()?'':avisoPago
}
export const horasSQL=`SELECT COALESCE(sum(round(100*json_extract(plan,'$.total_horas'))),0) total
 FROM contrataciones WHERE estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA')
 AND quincena=? AND json_extract(payload,'$.tipo')='TIEMPO_EXTRA' AND json_extract(payload,'$.suplente')=?
 AND coalesce(json_extract(payload,'$.excepcion'),'')='' AND json_extract(payload,'$.motivo')!='TRASLADO'`
const zonas=[
 ['GRO NGO.','STA ROSALIA','LA BOCANA','BAHIA TORTUGAS','BAHIA ASUNCION','ISLA CEDROS PUEBLO'],
 ['CD. CONST.','LORETO','PTO SN CARLOS','INSURGENTES','PTO LOPEZ MATEOS'],
 ['LA PAZ','LOS PLANES'],
 ['CABO SN LUCAS','SN JOSE CABO','LA RIVERA','MIRAFLORES']
]
function grupoPlaza(z){
 const zona=1+zonas.findIndex(l=>l.includes(String(z.localidad).trim().toUpperCase()))
 const categoria=String(z.puesto).slice(0,6)
 const area=String(z.area_responsabilidad||'')
 if(!zona||categoria==='203601'&&!/^2\d\d$/.test(area))return ''
 return zona+':'+categoria+(categoria==='203601'?':'+area.slice(1):'')
}
async function ordenBolsa(db,d,z,config,p){
 const corte=await db("SELECT value FROM settings WHERE key GLOB 'bolsa08:???????' AND key<=? ORDER BY key DESC LIMIT 1",'bolsa08:'+quincenaDe(d.inicio)).first()
 const base=String(z.puesto).slice(0,6)
 if(!corte){
  const anterior=config.bolsa?.[z.departamento]?.[z.puesto]
  const cat=String(p.puesto_padron||'').slice(0,6)
  if(cat!==base)return {circular:true,cat,base,bloqueo:'Sin listado de Bolsa del periodo no se puede validar una categoría distinta.'}
  return {grupo:anterior?.map(mat=>[mat,''])}
 }
 const {grupos,fecha,diasLaborados}=JSON.parse(corte.value)
 const clave=grupoPlaza(z)
 const seleccion=Object.keys(grupos).find(k=>grupos[k].some(([mat])=>mat===d.suplente))
 if(!seleccion)return {bloqueo:'La matrícula no figura en el listado de Bolsa de Trabajo.'}
 const [zona,cat]=seleccion.split(':')
 const circular=cat!==base
 const meta={circular,base,cat,fechaBolsa:fecha,zonaBolsa:zona,primerContrato:diasLaborados?.[d.suplente]===0}
 const grupo=grupos[seleccion]
 if(grupo.some(([mat,tc])=>mat===d.suplente&&tc==='02')&&clave!==seleccion)return {...meta,bloqueo:interina}
 if(!clave||zona!==clave[0]||(!circular&&clave!==seleccion))
  return {...meta,bloqueo:'Verifica la zona y la especialidad de la plaza en Bolsa de Trabajo.'}
 if(!compatibles(base,cat))return {...meta,bloqueo:'La circular 00459_GD no permite cubrir la categoría '+base+' con la '+cat+'.'}
 return {...meta,grupo,prioridad:circular?(grupos[clave]||[]):[]}
}
export const cruceSQL=`SELECT json_extract(payload,'$.inicio') inicio,json_extract(payload,'$.fin') fin
 FROM contrataciones WHERE estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA')
 AND json_extract(payload,'$.tipo')='CONTRATO' AND json_extract(payload,'$.suplente')=?
 AND json_extract(payload,'$.inicio')<=? AND json_extract(payload,'$.fin')>=? LIMIT 1`
const interina='TC 02 · Interina vigente. No se puede contratar hasta que termine la interina y Bolsa confirme la disponibilidad.'
// Concepto 37. El bloqueo de captura es un control interno; 5.2.13
// también contempla el pago con tope para niveles superiores.
export async function restriccionTiempoExtra(db,d,p){
 if(d.tipo!=='TIEMPO_EXTRA'||!p||!d.suplente)return ''
 const plazas=(await db(`SELECT json FROM plazas WHERE corte=? AND ocupante=?`,d.corte,d.suplente).all()).results.map(r=>JSON.parse(r.json))
 const niveles=plazas.length?plazas:[p]
 for(const plaza of niveles){
  if(Number(plaza.tipo_contratacion_codigo??plaza.tipo_contratacion_clave)!==1)continue
  const categoria=plaza.categoria||plaza.categoria_padron||p.categoria_padron||''
  const nivel=Number(/^\s*N\s*[-.]?\s*(\d{2})(?!\d)/i.exec(categoria)?.[1])
  if(nivel>41)return 'No procede la solicitud de tiempo extraordinario. La persona seleccionada es de confianza N'+nivel+' y el límite de captura en SICIP es N41. Selecciona a otra persona o consulta a Personal.'
 }
 return ''
}
export async function criterios(db,d,z,p){
 const config=JSON.parse((await db("SELECT value FROM settings WHERE key='cobertura_reglas'").first())?.value||'{}')
 const usadas=d.tipo==='TIEMPO_EXTRA'&&d.suplente?(await db(horasSQL,quincenaDe(d.inicio),d.suplente).first()).total/100:0
 const directivo=!!p&&d.motivo==='GUARDIA_NO_FESTIVA'&&!!await db(`SELECT 1 FROM plazas WHERE corte=? AND ocupante=? AND CAST(json_extract(json,'$.tipo_contratacion_codigo') AS INTEGER)=1 AND trim(json_extract(json,'$.clasificacion')) IN ('OTROS MÉDICOS','OTROS MEDICOS') LIMIT 1`,d.corte,p.matricula).first()
 const limite=d.motivo==='JORNADA_AUTORIZADA'&&d.jornada_id?Number(config.estrategias?.[d.jornada_id])||19.5:19.5
 const info={directivo,limite,programa:config.programas?.[d.jornada_id],usadas,sobrantes:config.sobrantes||[],pendientes:[]}
 if(d.tipo==='TIEMPO_EXTRA'&&p)info.bloqueoNivel=await restriccionTiempoExtra(db,d,p)
 if(d.tipo==='TIEMPO_EXTRA'&&p&&!info.bloqueoNivel)info.bloqueoHorario=await bloqueoHorario(db,d,z,p,info)
 if(d.tipo!=='CONTRATO'||!z||!p)return info
 const cruce=await db(cruceSQL,d.suplente,d.fin,d.inicio).first()
 if(cruce)return {...info,bloqueo:'El suplente ya tiene contrato en el periodo solicitado. Selecciona fechas sin empalme.'}
 const {grupo,prioridad=[],...meta}=await ordenBolsa(db,d,z,config,p)
 if(!grupo)return {...info,...meta}
 const pos=grupo.findIndex(([mat])=>mat===d.suplente)
 if(pos<0)return {...info,fuera:true}
 const tramo=[...prioridad,...grupo.slice(0,pos+1)]
 const ids=JSON.stringify(tramo.map(([mat])=>mat))
 const vigentes=meta.fechaBolsa?(await db(`SELECT DISTINCT ocupante FROM plazas WHERE corte=?
 AND ocupante IN (SELECT value FROM json_each(?))
 AND coalesce(nullif(json_extract(json,'$.fecha_inicio'),''),'0000-01-01')<=?
 AND coalesce(nullif(json_extract(json,'$.fecha_termino'),''),'9999-12-31')>=?`,d.corte,ids,d.fin,d.inicio).all()).results:[]
 const ocupados=new Set(vigentes.map(r=>r.ocupante))
 const rows=(await db(`SELECT l.key+1 posicion,l.value matricula,json_extract(p.json,'$.nombre') nombre,
 group_concat(json_extract(c.payload,'$.inicio')||' al '||json_extract(c.payload,'$.fin'),', ') contratos
 FROM json_each(?) l LEFT JOIN personas p ON p.corte=? AND p.matricula=l.value
 LEFT JOIN contrataciones c ON json_extract(c.payload,'$.suplente')=l.value AND json_extract(c.payload,'$.tipo')='CONTRATO'
 AND c.estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA') AND json_extract(c.payload,'$.inicio')<=? AND json_extract(c.payload,'$.fin')>=?
 GROUP BY l.key ORDER BY l.key`,ids,d.corte,d.fin,d.inicio).all()).results
 for(const r of rows){
  r.tc=tramo[r.posicion-1][1]
  r.ocupado=ocupados.has(r.matricula)
 }
 const impedimento=grupo[pos][1]==='02'?interina:ocupados.has(d.suplente)?
  'Esta persona ocupa una plaza vigente durante el periodo solicitado. Selecciona otro suplente.':''
 const pendientes=impedimento?[]:rows.slice(0,-1).filter(r=>!r.contratos&&!r.ocupado&&r.tc!=='02').map(r=>r.matricula)
 return {...info,...meta,lista:rows.slice(prioridad.length),original:rows.slice(0,prioridad.length),bloqueo:impedimento,pendientes}
}
export async function consulta(url,db,assert,admin=false){
 const d=Object.fromEntries(url.searchParams),mat=d.matricula
 assert(mat&&d.corte&&dateValue(d.inicio)&&dateValue(d.fin)&&d.fin>=d.inicio&&dateValue(d.fin)-dateValue(d.inicio)<=366*86400000,400,'Revisa la matrícula y el periodo.')
 const person=await db('SELECT json FROM personas WHERE corte=? AND matricula=?',d.corte,mat).first()
 assert(person,404,'La matrícula no está en el corte seleccionado.')
 const z=d.plaza?await db('SELECT json FROM plazas WHERE corte=? AND plaza=?',d.corte,d.plaza).first():null
 const suplente=d.rol==='suplente',desde=suplente?d.inicio:d.inicio.slice(0,7)+'-01',hasta=suplente?d.fin:d.fin.slice(0,7)+'-31'
 const info=await criterios(db,{...d,suplente:suplente?mat:''},z&&JSON.parse(z.json),suplente?JSON.parse(person.json):null)
 if(!admin){
  for(const r of [...(info.lista||[]),...(info.original||[])]){
   if(r.contratos)r.contratos='Con contrato en el periodo'
  }
 }
 if(!suplente&&requierePago(d))info.bloqueoPago=await bloqueoPago(db,{...d,titular:mat})
 if(suplente&&d.tipo==='NIVELACION'){
  info.anios=(await db("SELECT json_extract(json,'$.anios') anios FROM antiguedad WHERE corte=? AND matricula=?",d.corte,mat).first())?.anios
 }
 const {warnings,fetchOwn}=consultaHistorica({matricula:mat},(url,args)=>fetch(url,{...args,signal:AbortSignal.timeout(3500)}))
 const legacy=Promise.all([fetchOwn('tramites','trabajadorMatricula'),fetchOwn('recepcionesDocumentos','trabajadorMatricula')])
 const out=new Map()
 function add(tipo,inicio,fin,estado,folio=''){
  inicio=String(inicio||'').slice(0,10);fin=String(fin||inicio).slice(0,10)
  if(!inicio||inicio>hasta||fin<desde||/CANCEL|ELIMIN|RECHAZ|BORRADOR|ANULAD/.test(estado))return
  out.set(folio?folio+'|'+inicio:[tipo,inicio,fin].join('|'),{tipo,inicio,fin,estado,folio})
 }
 const rows=async(sql,...args)=>(await db(sql,mat,...args).all()).results
 for(const r of await rows("SELECT folio,estado,json_extract(payload,'$.fecha') fecha,json_extract(payload,'$.tipoAsunto') asunto FROM pases_registros WHERE matricula=? AND json_extract(payload,'$.fecha') BETWEEN ? AND ?",desde,hasta))add('Pase · '+(r.asunto||''),r.fecha,r.fecha,r.estado,r.folio)
 for(const r of await rows("SELECT tipo,inicio,fin,estado,folio FROM recepcion_documentos WHERE matricula=? AND inicio<=? AND COALESCE(fin,inicio)>=?",hasta,desde))
  if(!/contrata|tiempo extra|nivelaci|guardia/i.test(r.tipo))add(r.tipo,r.inicio,r.fin,r.estado,r.folio)
 for(const r of await rows("SELECT tipo,fecha,estado FROM personal_incidencias WHERE matricula=? AND fecha BETWEEN ? AND ?",desde,hasta))add(r.tipo,r.fecha,r.fecha,r.estado)
 const vacaciones=await rows('SELECT id,tipo,estado,plan,payload FROM vacaciones_registros WHERE matricula=?')
 for(const r of vacaciones){
  const plan=JSON.parse(r.plan),v=plan.real||plan
  if(r.tipo==='PECV'){for(const f of JSON.parse(r.payload).fechas||[])add('PECV',f,f,r.estado)}
  else add('VAC-06 · '+r.tipo,v.inicio,v.fin,r.estado)
 }
 for(const row of await rows("SELECT payload FROM historial_nomina WHERE matricula=? AND carga=(SELECT value FROM settings WHERE key='historial_nomina_activa') AND anio BETWEEN ? AND ?",desde.slice(0,4),hasta.slice(0,4))){
  for(const raw of await leerHistorial(row.payload)){
   const r=clasificarHecho(raw)
   if(/FALTA|LICENCIA|INCAPACIDAD|VACACION|COMISI|BECA|PERMISO|PCDS/i.test(r.descripcion)&&r.valor>=0)add(r.descripcion,r.inicio,r.fin,'Nómina')
  }
 }
 const [tramites,documentos]=await legacy
 const folios=new Set([...out.values()].map(x=>x.folio).filter(Boolean))
 for(const r of [...tramites,...documentos]){
  const tipo=String(r.tipoDocumento||r.tipo||r.categoria||''),folio=r.folioReferencia||r.folio||r.id
  if(!folios.has(folio)&&/licencia|permiso|PCDS|incapacidad|vacaci|vac.?06|comisi|ausencia|PECV|falta|beca/i.test(tipo))
   add(tipo,r.fechaInicio||r.fechaIncidencia,r.fechaTermino||r.fechaFin,r.estatus||r.estado||'Registrada',folio)
 }
 agregarProgramacion(await rolesMadre(db,mat),vacaciones,out,add)
 delete info.programa
 return {...info,incompleto:!!warnings.length,ausencias:[...out.values()].sort((a,b)=>a.inicio.localeCompare(b.inicio))}
}
