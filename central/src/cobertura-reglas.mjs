export const motivosExtra={NIVELACION:'NIVELACIÓN',GUARDIA_NO_FESTIVA:'GUARDIA NO FESTIVA',JORNADA_AUTORIZADA:'PROGRAMA ESPECIAL',TRASLADO:'TRASLADO DE PACIENTES · CLÁUSULA 100'}
export const fundamentos={
 ART24:'Art. 24 RIT · Labores continuadas sin relevo oportuno',
 ART25:'Art. 25 RIT · Continuación por peligro para personas, equipo o instalaciones',
 TRASLADO:'Cláusula 100 CCT · Traslado de paciente en comisión'
}
export const periodoQ=fecha=>fecha.slice(0,7)+(Number(fecha.slice(8))<=15?'A':'B')
export const programa=d=>d.tipo==='TIEMPO_EXTRA'&&d.motivo==='JORNADA_AUTORIZADA'
export const tc=p=>Number(p?.tipo_contratacion_codigo??p?.tipo_contratacion_clave)
export const avisoHoras='Se excede el límite quincenal. Ofrece la cobertura a otra persona de la unidad o zona, o consulta a Personal.'
export function motivoValido(tipo,id){
 if(tipo==='GUARDIA_FESTIVA')return ['GUARDIA_FESTIVA','GUARDIA_NO_FESTIVA'].includes(id)
 if(id.startsWith('GUARDIA_'))return false
 if(id==='NIVELACION')return tipo==='CONTRATO'
 if(id==='TRASLADO')return tipo==='TIEMPO_EXTRA'
 return true
}
export function impedimento(z,sobrantes=[]){
 if(!z)return ''
 const tp=String(z.tipo_plaza_codigo)
 if(tp==='14')return 'La plaza Cubre Vacaciones se destina a cubrir ausencias y no admite sustitución.'
 if(tp==='17'||sobrantes.includes(tp)||/sobrante/i.test(z.tipo_plaza_nombre||tp))return 'Esta plaza sobrante no cuenta con presupuesto de cobertura.'
 if(![2,3].includes(tc(z))||!/^2[01]\d{6}$/.test(z.puesto))return 'Solo se admiten plazas de contratación 02 o 03, de categoría única o pie de rama. Verifica la clave de puesto.'
 return ''
}
export function validarCobertura(d,ctx,plan){
 const errors=[],te=d.tipo==='TIEMPO_EXTRA'
 if(te&&ctx.bloqueoHorario)errors.push(ctx.bloqueoHorario)
 if(te&&ctx.bloqueoNivel)errors.push(ctx.bloqueoNivel)
 if(!motivoValido(d.tipo,d.motivo))errors.push('El motivo no corresponde a la solicitud.')
 if(d.tipo==='CONTRATO'&&ctx.plaza){
  const msg=impedimento(ctx.plaza,ctx.sobrantes)
  if(msg)errors.push(msg)
 }
 if(d.tipo==='NIVELACION'&&tc(ctx.suplente)===8)errors.push('La nivelación no admite suplentes 08.')
 if(d.motivo==='GUARDIA_NO_FESTIVA'&&!ctx.directivo)errors.push('La guardia no festiva requiere un puesto directivo acreditado.')
 if(!d.validado)errors.push('Valida los datos del motivo y periodo.')
 if(d.excepcion&&(!te||programa(d)||!d.titular||!['ART24','ART25'].includes(d.excepcion)||['TRASLADO','PLAZA_VACANTE'].includes(d.motivo)))errors.push('La excepción requiere una ausencia de titular en tiempo extraordinario.')
 if(te&&(d.excepcion||d.motivo==='TRASLADO')){
  if(!d.observaciones_extra)errors.push('Justifica la excepción en observaciones.')
 }else if(te&&Math.round(((ctx.usadas||0)+plan.total_horas)*100)>Math.round((ctx.limite||19.5)*100))errors.push(avisoHoras)
 if(d.tipo==='CONTRATO'&&ctx.bloqueo)errors.push(ctx.bloqueo)
 if(ctx.fuera)errors.push('La persona no figura en la lista de Bolsa para esta plaza.')
 if(d.tipo==='CONTRATO'&&ctx.pendientes?.length&&(!['REPORTADO','HORARIO'].includes(d.motivo_prioridad)||ctx.pendientes.join(',')!==d.precedentes))errors.push('Verifica a las personas con prioridad y selecciona el motivo por el que no se les contrata.')
 return errors
}
