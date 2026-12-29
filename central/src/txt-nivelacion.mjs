import {turnoTxt} from './txt-elegibilidad.mjs'

// La matrícula que desempeña el puesto superior figura como suplente en la papeleta.
export async function nivelacionTxt(db,id,fecha,corte,assert){
 const {results}=await db(`SELECT id,payload,plan FROM contrataciones
  WHERE estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA')
  AND json_extract(payload,'$.tipo')='NIVELACION'
  AND json_extract(payload,'$.suplente')=?
  AND json_extract(payload,'$.inicio')<=? AND json_extract(payload,'$.fin')>=?`,id,fecha,fecha).all()
 const activas=results.filter(r=>{
  const dias=JSON.parse(r.plan||'{}')?.dias
  if(dias?.length)return dias.some(x=>x.fecha===fecha&&x.cubrir!==false)
  const seleccion=JSON.parse(r.payload).dias_seleccionados
  return !Array.isArray(seleccion)||seleccion.includes(fecha)
 })
 if(!activas.length)return null
 assert(activas.length===1,409,'Hay varias nivelaciones para ese día. Verifica la plaza con Personal.')
 const solicitud=activas[0],d=JSON.parse(solicitud.payload)
 const z=await db('SELECT plaza,departamento,json FROM plazas WHERE corte=? AND plaza=?',corte,d.plaza||'').first()
 assert(z,409,'La plaza de nivelación no se encuentra en el corte vigente. Verifica la solicitud.')
 const p=JSON.parse(z.json)
 const turno=turnoTxt(p.turno_codigo)
 assert(turno&&p.categoria,409,'Verifica el turno y la categoría de la plaza de nivelación.')
 let dias=d.descansos_titular
 if(!dias?.length){
  const rol=await db('SELECT ciclo FROM descansos_corte WHERE corte=? AND plaza=? AND matricula=?',corte,z.plaza,d.titular||'').first()
  dias=rol?.ciclo?Array.from(rol.ciclo,(v,i)=>v==='0'?(i+1)%7:-1).filter(x=>x>=0):undefined
 }
 return {solicitud:solicitud.id,z,turno,dias,horario:String(d.horario||p.horario||'').trim()}
}
