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
const reloj=n=>String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
function turno(datos,rangos){
 const codigo=Number(datos.turno_codigo)
 if(codigo)return codigo
 const [a,b]=rangos[0]
 return b>1440||a>=1200?3:a<720?1:2
}
export function validarTurnos(d,extra,turnos,es08,info={}){
 const ventanas=[]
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
  let libres=solicitados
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
    if(offset===0&&turno(extra,solicitados)===turno(h,h.tramos))
     return 'El tiempo extra del '+label+' corresponde al mismo turno que la jornada ordinaria. Solo procede en descanso.'
    for(const [a,b] of h.tramos){
     const desde=a+offset*1440,hasta=b+offset*1440
     libres=libres.flatMap(([x,y])=>[[x,Math.min(y,desde)],[Math.max(x,hasta),y]]).filter(([x,y])=>x<y)
    }
    if(!libres.length)return 'El tiempo extra del '+label+' se empalma por completo con la jornada ordinaria. Selecciona otro turno o un descanso.'
   }
  }
  const [a,b]=libres.sort(([x,y],[u,v])=>(v-u)-(y-x))[0]
  ventanas.push({fecha:label,inicio:a,fin:b,parcial:libres.length!==solicitados.length||!solicitados.some(([x,y])=>x===a&&y===b)})
 }
 if(ventanas.some(v=>v.parcial)){
  const menor=ventanas.reduce((a,b)=>a.fin-a.inicio<=b.fin-b.inicio?a:b)
  const max=Math.floor((menor.fin-menor.inicio)*100/60)/100
  const tramo=v=>reloj(v.inicio)+' a '+reloj(v.fin)
  const uniforme=ventanas.every(v=>tramo(v)===tramo(menor))
  info.disponibilidadTurno={max,detalle:uniforme?'Disponible de '+tramo(menor):ventanas.map(v=>v.fecha+' de '+tramo(v)).join(' · ')}
 }
 return ''
}
export async function bloqueoHorario(db,d,z,p,info){
 const start=dateValue(d.inicio),end=dateValue(d.fin)
 if(!start||!end||end<start)return ''
 const es08=Number(p.tipo_contratacion_codigo||p.tipo_contratacion_clave)===8
 const turnos=[]
 const {results}=await db("SELECT plaza,json FROM plazas WHERE corte=? AND ocupante=?",d.corte,d.suplente).all()
 for(const row of results){
  const plaza=JSON.parse(row.json)
  const j=await jornadaPersonal(null,(_,sql,...args)=>db(sql,...args),d.suplente,d.corte,row.plaza)
  turnos.push({...horarioPlaza(plaza),turno_codigo:plaza.turno_codigo,descansos:(j?.payload.descansos||[]).map(n=>(n+1)%7)})
 }
 if(es08){
  const contratos=await db(`SELECT payload,snapshot FROM contrataciones WHERE estado IN ('AUTORIZADA','RECIBIDA','PAGADA')
   AND json_extract(payload,'$.tipo')='CONTRATO' AND json_extract(payload,'$.suplente')=?
   AND json_extract(payload,'$.inicio')<=? AND json_extract(payload,'$.fin')>=?`,d.suplente,iso(end+dia),iso(start-dia)).all()
  for(const row of contratos.results){
   const c=JSON.parse(row.payload)
   turnos.push({...horarioPlaza(c),turno_codigo:JSON.parse(row.snapshot).plaza?.turno_codigo,contrato:true,inicio:c.inicio,fin:c.fin,sexto:c.motivo==='6TO_Y_7MO',descansos:c.descansos_titular||[]})
  }
 }
 return validarTurnos(d,z||d,turnos,es08,info)
}
