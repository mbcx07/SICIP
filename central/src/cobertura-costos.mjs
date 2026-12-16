import tarifas from './cobertura-costos.json' with {type:'json'}

export const pesos=n=>n.toLocaleString('es-MX',{style:'currency',currency:'MXN'})
export const tarifaHora=puesto=>tarifas[puesto]?.hora
// Preserve the workbook's precision until the entire request is priced.
function centavos(base,cantidad,divisor){
 const [enteros,decimales='']=String(base).split('.')
 const den=BigInt(divisor)*10n**BigInt(decimales.length)
 const num=BigInt(enteros+decimales)*BigInt(Math.round(cantidad*100))
 return Number((num+den/2n)/den)
}
export function costoCobertura(d,plan,ctx){
 const contrato=d.tipo==='CONTRATO'
 if(!contrato&&d.tipo!=='TIEMPO_EXTRA')return null
 const puesto=String((contrato?ctx.plaza?.puesto:ctx.suplente?.puesto_padron)??'').trim()
 const cantidad=contrato?plan.jornadas:plan.total_horas
 if(!puesto||!(cantidad>0)||!Number.isFinite(cantidad))return null
 const tarifa=tarifas[puesto],base=contrato?tarifa?.quincenal:tarifa?.hora
 if(!(base>0))return null
 const divisor=contrato?15:1
 // A cycle can yield fractional jornadas. Preserve the original period/cycle ratio.
 const ciclo=contrato&&plan.dias?.length?plan.dias.length/cantidad:1
 const exacto=Number.isInteger(Math.round(ciclo))&&Math.abs(ciclo-Math.round(ciclo))<1e-9&&Math.round(ciclo)>0
 const importe_centavos=contrato&&exacto&&plan.dias?.length?
  centavos(base,plan.dias.length,divisor*Math.round(ciclo)):centavos(base,cantidad,divisor)
 return {tabulador:'2026–2027',puesto,categoria:tarifa.categoria,base,divisor,cantidad,importe_centavos}
}
export function detalleCosto(c){
 if(!c)return ''
 const unidades=c.cantidad.toLocaleString('es-MX',{maximumFractionDigits:4})
 return c.categoria+' · '+c.puesto+' · '+pesos(c.base)+(c.divisor===15?' quincenales ÷ 15 × '+unidades+' jornadas':' por hora × '+unidades+' h')+' · Gasto estimado '+pesos(c.importe_centavos/100)+' · Tabulador '+c.tabulador
}
