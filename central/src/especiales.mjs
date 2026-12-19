import {nombresPrograma} from './programas-unidades.mjs'
export const vigenteEspecial="estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA') AND json_extract(payload,'$.motivo')='JORNADA_AUTORIZADA'"
export const gastoEspecial="SELECT coalesce(sum(json_extract(snapshot,'$.costo.importe_centavos')),0) FROM contrataciones WHERE "+vigenteEspecial+" AND json_extract(payload,'$.jornada_id')=? AND substr(json_extract(payload,'$.inicio'),1,7)=?"
export async function especiales(env,run){
 const row=await run(env,"SELECT value FROM settings WHERE key='especiales:calendario:2027'").first()
 if(!row)return []
 const nombre=await nombresPrograma(env,run)
 const gasto=(await run(env,`SELECT json_extract(payload,'$.jornada_id') id,substr(json_extract(payload,'$.inicio'),6,2) mes,sum(json_extract(snapshot,'$.costo.importe_centavos')) costo FROM contrataciones WHERE ${vigenteEspecial} AND substr(json_extract(payload,'$.inicio'),1,4)='2027' GROUP BY 1,2`).all()).results
 const {filas,categorias}=JSON.parse(row.value)
 return filas.map(f=>{
  const id='CAL27-'+f.adscripcion+'-'+f.id
  const reservado=Array(12).fill(0)
  for(const g of gasto)if(g.id===id)reservado[Number(g.mes)-1]=g.costo
  return {...f,id,unidad:nombre(f.adscripcion),categorias:categorias[f.id]??[],reservas:reservado,estado:'AUTORIZADA',version:1}
 })
}
export function saldoMes(j,fecha){
 const i=fecha?.startsWith('2027-')?Number(fecha.slice(5,7))-1:-1
 const suma=a=>a.reduce((x,y)=>x+y,0)
 const presupuesto_centavos=i<0?suma(j.meses):j.meses[i],reservado=i<0?suma(j.reservas):j.reservas[i]
 return {...j,presupuesto_centavos,reservado,disponible:presupuesto_centavos-reservado}
}
