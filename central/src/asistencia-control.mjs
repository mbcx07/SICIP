import {tramo} from './txt-horarios.mjs'
export const vigente="estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA')"
export const fechaValida=f=>/^\d{4}-\d\d-\d\d$/.test(f)&&Number.isFinite(Date.parse(f))&&new Date(f).toISOString().startsWith(f)
export const hoyLocal=()=>new Date(Date.now()-7*3600000).toISOString().slice(0,10)
export const turnoHora=h=>{
 const s=tramo(h)
 return !s?'':s[1]>1440||s[0]>=1140?'3':s[0]>=720?'2':'1'
}
export const codigo=tipo=>{
 const t=String(tipo).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()
 if(/DIFERIMIENTO|CANCELACI/.test(t))return ''
 if(/^TXT\b/.test(t))return 'T'
 if(/INCAPACIDAD/.test(t))return 'I'
 if(/VACACION|VAC[- ]?06|PECV/.test(t))return 'V'
 if(/LICENCIA|PERMISO|PCDS/.test(t))return 'L'
 if(/COMISION/.test(t))return 'C'
 if(/BECA/.test(t))return 'B'
 if(/PASE/.test(t))return 'P'
 return ''
}
export const justificaciones=`SELECT matricula,tipo FROM recepcion_documentos WHERE inicio<=? AND fin>=? AND estado NOT IN ('CANCELADO','ELIMINADO','RECHAZADO','DEVUELTO')
 AND NOT EXISTS(SELECT 1 FROM licencias_sicip l WHERE l.id=CAST(substr(recepcion_documentos.folio,5) AS INTEGER)
 AND recepcion_documentos.folio='LIC-'||l.id AND json_type(l.datos,'$.laborales')='array'
 AND NOT EXISTS(SELECT 1 FROM json_each(l.datos,'$.laborales') WHERE value=?))
 UNION ALL SELECT matricula,'VACACIONES' FROM vacaciones_registros WHERE estado IN ('AUTORIZADA','CAPTURADA_SIAP') AND
 (EXISTS(SELECT 1 FROM json_each(plan,'$.disfrute') WHERE value=?) OR (tipo='PECV' AND EXISTS(SELECT 1 FROM json_each(payload,'$.fechas') WHERE value=?)))`
export async function verificarFalta(db,mat,f,assert){
 const falta=await db("SELECT estado FROM visita_diaria WHERE id IN (SELECT max(id) FROM visita_diaria WHERE fecha=? AND matricula=? GROUP BY plaza) AND estado='F' LIMIT 1",f,mat).first()
 if(falta?.estado!=='F')return
 const docs=(await db('SELECT tipo FROM ('+justificaciones+') WHERE matricula=?',f,f,f,f,f,mat).all()).results
 const lic=await db("SELECT 1 FROM licencias_sicip l WHERE matricula=? AND json_extract(datos,'$.inicio')<=? AND json_extract(datos,'$.fin')>=? AND (coalesce(json_type(l.datos,'$.laborales'),'')!='array' OR EXISTS(SELECT 1 FROM json_each(l.datos,'$.laborales') WHERE value=?)) AND EXISTS (SELECT 1 FROM documentos_recibidos WHERE folio='LIC-'||l.id)",mat,f,f,f).first()
 if(lic)return
 if(docs.some(r=>'ILCVB'.split('').includes(codigo(r.tipo))))return
 assert(false,409,'Tu jefe inmediato registró una falta el '+f+'. Solicita que revise y desbloquee la falta antes de tramitar un pase de entrada o un TXT.')
}
export async function coberturasDia(db,f){
 const rows=await db(`SELECT payload,plan FROM contrataciones WHERE ${vigente} AND json_extract(payload,'$.inicio')<=? AND json_extract(payload,'$.fin')>=?`,f,f).all()
 return rows.results.flatMap(r=>{
  const dias=JSON.parse(r.plan)?.dias
  return !dias?.length||dias.some(x=>x.fecha===f&&x.cubrir!==false)?[JSON.parse(r.payload)]:[]
 })
}
export async function txtDia(db,f){
 return (await db(`SELECT titular,sustituto FROM txt_control WHERE fecha=? AND cancelado IS NULL
 UNION SELECT json_extract(datos,'$.MATTITULAR') titular,json_extract(datos,'$.MATSUST') sustituto FROM txt_administrativo WHERE cancelacion IS NULL AND json_extract(datos,'$.DIATXT')=?`,f,f).all()).results
}
const clave=(t,h)=>({MATUTINO:'1',VESPERTINO:'2',NOCTURNO:'3','JORNADA ACUMULADA':'5'})[t]||String(Number(t)||turnoHora(h))
export function coincide(a,b){
 const x=tramo(a.horario),y=tramo(b.horario),k=(Date.parse(b.fecha)-Date.parse(a.fecha))/60000
 const ta=clave(a.turno,a.horario),tb=clave(b.turno,b.horario)
 if(!k&&ta&&ta===tb)return true
 return !!(x&&y&&x[0]<k+y[1]&&k+y[0]<x[1])
}
const mover=(f,n)=>new Date(Date.parse(f)+86400000*n).toISOString().slice(0,10)
export async function extras(db,f){
 const rows=await db(`SELECT payload,plan,json_extract(p.json,'$.turno_codigo') turno FROM contrataciones c LEFT JOIN plazas p ON p.corte=(SELECT value FROM settings WHERE key='active') AND p.plaza=json_extract(payload,'$.plaza') WHERE c.${vigente} AND json_extract(payload,'$.tipo')='TIEMPO_EXTRA' AND json_extract(payload,'$.inicio')<=? AND json_extract(payload,'$.fin')>=?`,mover(f,1),mover(f,-1)).all()
 return rows.results.flatMap(r=>JSON.parse(r.plan).dias.filter(d=>d.cubrir).map(d=>({...JSON.parse(r.payload),turno:r.turno,fecha:d.fecha})))
}
async function jornada(db,t){
 let horario=t.HORTITULAR,turno=t.TURNTITULAR
 if(!tramo(horario)||!turno){
  const c=(await coberturasDia(db,t.DIATXT)).find(c=>c.tipo==='CONTRATO'&&c.suplente===t.MATTITULAR)
  const p=await db("SELECT json FROM plazas WHERE corte=(SELECT value FROM settings WHERE key='active') AND "+(c?'plaza':'ocupante')+'=? LIMIT 1',c?.plaza||t.MATTITULAR).first()
  const z=JSON.parse(p?.json||'{}')
  horario=c?.horario||z.horario||horario
  turno=z.turno_codigo||turno
 }
 return {horario,turno,fecha:t.DIATXT}
}
export async function validarDiaTxt(db,t,assert){
 for(const id of [t.MATTITULAR,t.MATSUST])await verificarFalta(db,id,t.DIATXT,assert)
 const lista=(await extras(db,t.DIATXT)).filter(c=>[t.MATTITULAR,t.MATSUST].includes(c.suplente))
 if(!lista.length)return
 const j=await jornada(db,t)
 assert(!lista.some(c=>coincide(j,c)),409,'El TXT coincide en turno o se empalma con tiempo extra el '+t.DIATXT+'.')
}
export async function validarExtra(db,d,plan,assert,turno){
 if(d.tipo!=='TIEMPO_EXTRA'||!d.suplente)return
 const dias=(plan?.dias||[]).filter(x=>x.cubrir)
 if(!dias.length)return
 const rows=await db(`SELECT datos FROM txt_administrativo WHERE cancelacion IS NULL AND (json_extract(datos,'$.MATTITULAR')=? OR json_extract(datos,'$.MATSUST')=?) AND json_extract(datos,'$.DIATXT') BETWEEN ? AND ?
 UNION SELECT json_object('DIATXT',fecha,'MATTITULAR',titular) FROM txt_control WHERE cancelado IS NULL AND folio NOT LIKE 'TXT-%' AND (titular=? OR sustituto=?) AND fecha BETWEEN ? AND ?`,...Array(2).fill([d.suplente,d.suplente,mover(d.inicio,-1),mover(d.fin,1)]).flat()).all()
 for(const r of rows.results){
  const j=await jornada(db,JSON.parse(r.datos))
  assert(!dias.some(x=>coincide(j,{fecha:x.fecha,horario:d.horario,turno})),409,'El tiempo extra coincide en turno o se empalma con un TXT del '+j.fecha+'.')
 }
}
