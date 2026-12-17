import {dateValue,horarioPlaza} from './contratacion-domain.mjs'
import {jornadaPersonal} from './personal-jornadas.mjs'
const dia=86400000
const iso=t=>new Date(t).toISOString().slice(0,10)
function tramos(datos){
 const h=horarioPlaza(datos)
 for(const text of [h.horario,horarioPlaza({horario_codigo:h.horario_codigo}).horario]){
  const horas=[]
  for(const m of text.matchAll(/(\d{1,2})[.:]([0-5]\d)\s*(?:A|AL|[-–])\s*(\d{1,2})[.:]([0-5]\d)/gi)){
   let a=Number(m[1])*60+Number(m[2]),b=Number(m[3])*60+Number(m[4])
   if(a>=1440||b>1440)continue
   if(b<=a)b+=1440
   horas.push([a,b])
  }
  if(horas.length)return horas
 }
 return []
}
export function validarTurnos(d,extra,turnos,es08){
 const start=dateValue(d.inicio),end=dateValue(d.fin)
 if(!start||!end||end<start||end-start>366*dia)return ''
 const solicitados=tramos(extra)
 const horarios=turnos.map(t=>({...t,tramos:tramos(t)}))
 for(let t=start;t<=end;t+=dia){
  const fecha=iso(t),label=fecha.split('-').reverse().join('/')
  if(es08&&!horarios.some(h=>h.contrato&&h.inicio<=fecha&&fecha<=h.fin))
   return 'El suplente TC 08 no tiene contrato autorizado vigente el '+label+'. Verifica la contratación con Personal.'
  if(!horarios.length)return 'No hay horario ordinario registrado. Solicita su verificación a Personal.'
  if(!solicitados.length)return 'Indica un horario de tiempo extra con entrada y salida para comprobar que no se empalme.'
  for(const h of horarios){
   for(const offset of [-1,0,1]){
    const base=t+offset*dia,f=iso(base)
    if(h.contrato&&(f<h.inicio||f>h.fin))continue
    const descanso=h.descansos.includes(new Date(base).getUTCDay())
    if(h.sexto?!descanso:descanso)continue
    if(!h.tramos.length){
     if(offset===0)return 'Falta un horario ordinario verificable el '+label+'. Consulta a Personal.'
     continue
    }
    for(const [a,b] of h.tramos)if(solicitados.some(([x,y])=>x<b+offset*1440&&a+offset*1440<y))
     return 'El tiempo extra del '+label+' se empalma con '+(h.contrato?'el contrato':'la jornada ordinaria')+' de '+h.horario+'. Elige un horario compatible o un día de descanso sin empalmes.'
   }
  }
 }
 return ''
}
export async function bloqueoHorario(db,d,z,p){
 const start=dateValue(d.inicio),end=dateValue(d.fin)
 if(!start||!end||end<start)return ''
 const es08=Number(p.tipo_contratacion_codigo||p.tipo_contratacion_clave)===8
 const turnos=[]
 const {results}=await db("SELECT plaza,json FROM plazas WHERE corte=? AND ocupante=?",d.corte,d.suplente).all()
 for(const row of results){
  const plaza=JSON.parse(row.json)
  const j=await jornadaPersonal(null,(_,sql,...args)=>db(sql,...args),d.suplente,d.corte,row.plaza)
  turnos.push({...horarioPlaza(plaza),descansos:(j?.payload.descansos||[]).map(n=>(n+1)%7)})
 }
 if(es08){
  const contratos=await db(`SELECT payload FROM contrataciones WHERE estado IN ('AUTORIZADA','RECIBIDA','PAGADA')
   AND json_extract(payload,'$.tipo')='CONTRATO' AND json_extract(payload,'$.suplente')=?
   AND json_extract(payload,'$.inicio')<=? AND json_extract(payload,'$.fin')>=?`,d.suplente,iso(end+dia),iso(start-dia)).all()
  for(const row of contratos.results){
   const c=JSON.parse(row.payload)
   turnos.push({...horarioPlaza(c),contrato:true,inicio:c.inicio,fin:c.fin,sexto:c.motivo==='6TO_Y_7MO',descansos:c.descansos_titular||[]})
  }
 }
 return validarTurnos(d,z||d,turnos,es08)
}
