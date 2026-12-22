export const turnoTxt=codigo=>({1:'MATUTINO',2:'VESPERTINO',3:'NOCTURNO',5:'JORNADA ACUMULADA'})[Number(codigo)]
export function impedimentoTxt(a,b){
 for(const [p,rol] of [[a,'titular'],[b,'sustituto']]){
  if(!p)continue
  if(p.tc===1)return 'El '+rol+' es personal de confianza y no puede participar en TXT. Convenio TXT, numeral 4 (pág. 4).'
  if(![2,8].includes(p.tc))return 'Verifica la contratación del '+rol+'. El numeral 4 del Convenio TXT exige personal de base o suplente con contrato vigente.'
 }
 return choqueTxt(a?.turno,b?.turno)
}
export function choqueTxt(turno,otro){
 return turno&&turno===otro?'Ambos trabajadores tienen el mismo turno ('+turno+'). SICIP exige turnos distintos. Consulta el inciso E del Convenio TXT (pág. 5).':''
}
