import {consultaHistorica} from './tramites-datos.mjs'
import {leerHistorial,clasificarHecho} from './historial-domain.mjs'
import {dateValue} from './contratacion-domain.mjs'
import {quincenaDe} from './contratacion-config.mjs'

export const horasSQL=`SELECT COALESCE(sum(round(100*json_extract(plan,'$.total_horas'))),0) total
 FROM contrataciones WHERE estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA')
 AND quincena=? AND json_extract(payload,'$.tipo')='TIEMPO_EXTRA' AND json_extract(payload,'$.suplente')=?
 AND coalesce(json_extract(payload,'$.excepcion'),'')='' AND json_extract(payload,'$.motivo')!='TRASLADO'`
export async function criterios(db,d,z,p){
 const config=JSON.parse((await db("SELECT value FROM settings WHERE key='cobertura_reglas'").first())?.value||'{}')
 const usadas=d.tipo==='TIEMPO_EXTRA'&&d.suplente?(await db(horasSQL,quincenaDe(d.inicio),d.suplente).first()).total/100:0
 const directivo=!!p&&d.motivo==='GUARDIA_NO_FESTIVA'&&!!await db(`SELECT 1 FROM plazas WHERE corte=? AND ocupante=? AND CAST(json_extract(json,'$.tipo_contratacion_codigo') AS INTEGER)=1 AND trim(json_extract(json,'$.clasificacion')) IN ('OTROS MÉDICOS','OTROS MEDICOS') LIMIT 1`,d.corte,p.matricula).first()
 const limite=Number(config.estrategias?.[d.jornada_id])||19.5
 const info={directivo,limite,programa:config.programas?.[d.jornada_id],usadas,sobrantes:config.sobrantes||[],pendientes:[]}
 if(d.tipo!=='CONTRATO'||!z||!p)return info
 const lista=config.bolsa?.[z.departamento]?.[z.puesto]
 if(!lista)return info
 const pos=lista.indexOf(d.suplente)
 if(pos<0)return {...info,fuera:true}
 const rows=(await db(`SELECT l.key+1 posicion,l.value matricula,json_extract(p.json,'$.nombre') nombre,
 group_concat(json_extract(c.payload,'$.inicio')||' al '||json_extract(c.payload,'$.fin'),', ') contratos
 FROM json_each(?) l LEFT JOIN personas p ON p.corte=? AND p.matricula=l.value
 LEFT JOIN contrataciones c ON json_extract(c.payload,'$.suplente')=l.value AND json_extract(c.payload,'$.tipo')='CONTRATO'
 AND c.estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA') AND json_extract(c.payload,'$.inicio')<=? AND json_extract(c.payload,'$.fin')>=?
 GROUP BY l.key ORDER BY l.key`,JSON.stringify(lista.slice(0,pos+1)),d.corte,d.fin,d.inicio).all()).results
 return {...info,lista:rows,pendientes:rows.slice(0,-1).filter(r=>!r.contratos).map(r=>r.matricula)}
}
export async function consulta(url,db,assert){
 const d=Object.fromEntries(url.searchParams),mat=d.matricula
 assert(mat&&d.corte&&dateValue(d.inicio)&&dateValue(d.fin)&&d.fin>=d.inicio&&dateValue(d.fin)-dateValue(d.inicio)<=366*86400000,400,'Revisa la matrícula y el periodo.')
 const person=await db('SELECT json FROM personas WHERE corte=? AND matricula=?',d.corte,mat).first()
 assert(person,404,'La matrícula no está en el corte seleccionado.')
 const z=d.plaza?await db('SELECT json FROM plazas WHERE corte=? AND plaza=?',d.corte,d.plaza).first():null
 const suplente=d.rol==='suplente',desde=suplente?d.inicio:d.inicio.slice(0,7)+'-01',hasta=suplente?d.fin:d.fin.slice(0,7)+'-31'
 const info=await criterios(db,{...d,suplente:suplente?mat:''},z&&JSON.parse(z.json),suplente?JSON.parse(person.json):null)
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
 for(const r of await rows('SELECT id,tipo,estado,plan,payload FROM vacaciones_registros WHERE matricula=?')){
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
 delete info.programa
 return {...info,incompleto:!!warnings.length,ausencias:[...out.values()].sort((a,b)=>a.inicio.localeCompare(b.inicio))}
}
