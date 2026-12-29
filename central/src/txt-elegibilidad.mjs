export const turnoTxt=codigo=>({1:'MATUTINO',2:'VESPERTINO',3:'NOCTURNO',5:'JORNADA ACUMULADA'})[Number(codigo)]
export function impedimentoTxt(a,b){
 for(const [p,rol] of [[a,'titular'],[b,'sustituto']]){
  if(!p)continue
  if(p.tc===1)return 'El '+rol+' es personal de confianza y no puede participar en TXT. Convenio TXT, numeral 4 (pág. 4).'
  if(![2,8].includes(p.tc))return 'Verifica la contratación del '+rol+'. El numeral 4 del Convenio TXT exige personal de base o suplente con contrato vigente.'
 }
 return ''
}
export const diasTxt=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']
export function reglaTurno(a,b,f,{descansa=false,velada=false,fijo=''}={}){
 if(!b?.turno||!f)return ''
 const dia=new Date(f+'T00:00:00Z').getUTCDay()
 const libre=b.dias?.length?b.dias.includes(dia):descansa
 if(b.turno==='JORNADA ACUMULADA'&&([1,5].includes(dia)||b.ciclo==='F'&&![2,3,4].includes(dia)))
  return 'Jornada acumulada. No se permite sustituir lunes ni viernes. Para sábado y domingo solo procede martes, miércoles o jueves (inciso F).'
 if(b.turno==='NOCTURNO'){
  const descanso=b.fijo??fijo
  if(!/^[0-6]$/.test(String(descanso)))return 'Indica el descanso semanal fijo del sustituto nocturno (inciso E).'
  if(Number(descanso)===dia)return 'El nocturno no puede sustituir en su descanso semanal fijo (inciso E).'
  if(b.dias?.length&&!b.dias.includes(Number(descanso)))return 'El descanso fijo coincide con una guardia programada. Verifica el rol.'
  if(a?.turno===b.turno&&(!velada||b.dias?.length&&!libre))return 'El mismo turno nocturno exige velada contraria verificada (inciso E).'
 }else if(a?.turno===b.turno&&!libre)return 'El mismo turno solo procede en descanso del sustituto (inciso E).'
 return ''
}

// Solo es justificable la coincidencia de turnos del padrón sin nivelación vigente.
export function bloqueoJustificable(a,b,f,d){
 if(!a?.turno||a.turno!==b?.turno||a.nivelacion||b.nivelacion)return false
 return !!reglaTurno(a,b,f,d)&&!reglaTurno(null,b,f,d)
}
export function validarTurnoTxt(a,b,f,d){
 if(d.excepcionTurno?.trim()&&bloqueoJustificable(a,b,f,d))return ''
 return reglaTurno(a,b,f,d)
}
