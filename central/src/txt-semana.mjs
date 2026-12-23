import {FESTIVOS} from './vacaciones-2027.mjs'
const dia=86400000
const iso=t=>new Date(t).toISOString().slice(0,10)
const inhabil=f=>FESTIVOS.includes(f)
export function restricciones(f,dias,libre){
 const t=Date.parse(f),lunes=t-((new Date(t).getUTCDay()+6)%7)*dia
 const fechas=new Map()
 for(let i=-1;i<=1;i+=2){
  const otra=iso(t+i*dia)
  if(inhabil(f)&&inhabil(otra))fechas.set(otra,'No se permiten dos sustituciones consecutivas en días festivos o inhábiles.')
 }
 if(libre)for(let i=-1;i<=7;i++){
  const fecha=iso(lunes+i*dia)
  if(fecha!==f&&dias?.includes(new Date(fecha).getUTCDay())&&((i>=0&&i<7)||Math.abs(Date.parse(fecha)-t)===dia))
   fechas.set(fecha,'Solo se permite utilizar un descanso semanal. No se pueden cubrir ambos descansos consecutivos.')
 }
 return fechas
}
export async function validarSemana(db,t,b,assert){
 const fechas=restricciones(t.DIATXT,b.dias,b.turno!=='NOCTURNO'&&t.descansa)
 if(fechas.size){
  const r=await db(`SELECT fecha FROM (
    SELECT fecha FROM txt_control WHERE cancelado IS NULL AND sustituto=?
    UNION ALL SELECT json_extract(datos,'$.DIATXT') FROM txt_administrativo
      WHERE cancelacion IS NULL AND json_extract(datos,'$.MATSUST')=?
    ) WHERE fecha IN (SELECT value FROM json_each(?)) LIMIT 1`,t.MATSUST,t.MATSUST,JSON.stringify([...fechas.keys()])).first()
  if(r)assert(false,409,fechas.get(r.fecha)+' Ya existe un TXT el '+r.fecha+'.')
 }
 return [...fechas.keys()]
}
