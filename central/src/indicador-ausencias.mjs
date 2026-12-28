// RESUMEN C13:H16. El libro toma 15 días por quincena, incluso del 16 al 31.
const metas=[['Licencia sin sueldo > 3 días',0.43],['Licencia sin sueldo ≤ 3 días',0.13],['Licencia con sueldo',0.26],['Falta injustificada',0.52],['Enfermedad general',1.39],['Riesgo de trabajo',0.15]]
export function clase(tipo,dias){
 const t=String(tipo).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 if(/FALTA INJUSTIFICADA|^72$/.test(t))return 3
 if(/RIESGO DE TRABAJO|^69$/.test(t))return 5
 if(/ENFERMEDAD GENERAL|^67[AR]?$/.test(t))return 4
 if(/LICENCIA SIN|^39$|^71$/.test(t))return t==='39'||t!=='71'&&dias>3?0:1
 if(/LICENCIA CON|^6[2456]$/.test(t))return 2
 return -1
}
export async function cargarIndicador(db,fecha){
 const inicio=fecha.slice(0,8)+(Number(fecha.slice(-2))<16?'01':'16')
 const sql=`SELECT matricula,tipo,inicio,fin,dias FROM recepcion_documentos WHERE inicio<=? AND fin>=? AND estado NOT IN ('CANCELADO','ELIMINADO','RECHAZADO','DEVUELTO')
 UNION ALL SELECT matricula,tipo,fecha,fecha,1 FROM personal_incidencias WHERE fecha BETWEEN ? AND ? AND estado NOT IN ('CANCELADA','CANCELADO','ELIMINADO')
 UNION ALL SELECT matricula,'72',fecha,fecha,1 FROM visita_diaria WHERE estado='F' AND id IN (SELECT max(id) FROM visita_diaria WHERE fecha BETWEEN ? AND ? GROUP BY fecha,matricula,plaza)`
 const porPersona=new Map()
 for(const r of (await db(sql,fecha,inicio,inicio,fecha,inicio,fecha).all()).results){
  const k=clase(r.tipo,r.dias)
  if(k<0&&!/vacaciones|maternidad|comisi[oó]n|beca/i.test(r.tipo))continue
  if(!porPersona.has(r.matricula))porPersona.set(r.matricula,new Map())
  const dias=porPersona.get(r.matricula)
  for(let n=+inicio.slice(-2);n<=+fecha.slice(-2);n++){
   const f=inicio.slice(0,8)+String(n).padStart(2,'0')
   if(f>=r.inicio&&f<=r.fin&&(!dias.has(n)||dias.get(n)===3||k!==3&&k>=0))dias.set(n,k)
  }
 }
 return rows=>{
  const ocupadas=rows.filter(r=>r.id).length,base=ocupadas*15
  const totales=metas.map(()=>0)
  for(const id of new Set(rows.map(r=>r.id)))for(const k of porPersona.get(id)?.values()||[])if(k>=0)totales[k]++
  const rubros=metas.map(([nombre,meta],i)=>{
   const dias=totales[i],valor=base?dias*100/base:null
   return {nombre,meta,dias,valor,color:!base?'gris':valor>meta?'rojo':valor>=meta*.8?'amarillo':'verde'}
  })
  return {inicio,ocupadas,rubros,color:['rojo','amarillo','verde','gris'].find(c=>rubros.some(r=>r.color===c))}
 }
}
