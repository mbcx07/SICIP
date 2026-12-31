export function limitePECV(periodo,patron){if(periodo.modalidad==='EXTRA20')return patron==='SEMANAL'?2:0;if(periodo.modalidad==='CUATRIMESTRAL')return patron==='SEMANAL'?3:2;return patron==='SEMANAL'?5:patron==='NOCTURNO_3'?3:2;}
export const CAL_KEYS=['patron','ciclo','ancla','hora_inicio','hora_fin','descanso_fijo','festivos_adicionales','calendario_confirmado','turnos_ciclo','ciclo_dias'];
export function validarContinuidadPECV(fechas,anteriores=[]){const days=[...new Set([...fechas,...anteriores])].sort();let run=0,last=null;for(const d of days){const t=Date.parse(d+'T12:00:00Z');run=last!==null&&t-last===86400000?run+1:1;if(run>4)throw Error('PECV: máximo cuatro días consecutivos. Para solicitar el quinto debes dejar al menos un día de separación.');last=t;}return true;}

// Procedimiento 1A74-003-034, apartado 5.7 y anexo 14.
export function impedimentoPECV(persona,periodo,hoy,inicio){
 const tc=String(persona?.tc??'').trim()
 if(/^0?8$/.test(tc))return 'El personal suplente (TC 08) disfruta sus vacaciones mediante contrato. No puede fraccionarlas en permisos económicos.'
 if(!/^0?[012]$/.test(tc)||Number(persona.estado)!==1)return 'El PECV requiere personal vigente de Estatuto, Confianza o Base (TC 00, 01 o 02). Consulta al Departamento de Personal.'
 const estatuto=Number(tc)===0
 if(periodo){
  if(estatuto!==(periodo.regimen==='ESTATUTO')||Number(periodo.snapshot?.tc??tc)!==Number(tc))return 'La contratación del periodo difiere del padrón vigente. Solicita a Personal que verifique tu programación.'
  if(estatuto&&!(Number(persona.anios??periodo.payload?.antiguedad)>=1))return 'Estatuto requiere acreditar un año de servicio efectivo para solicitar PECV (5.7.3.2).'
  if(inicio?.slice(0,4)!==hoy.slice(0,4)||periodo.anio&&String(periodo.anio)!==hoy.slice(0,4))return 'Solo puedes solicitar PECV de vacaciones programadas para el año en curso.'
 }
 return ''
}
export function errorFechaPECV(f,hoy,inicio,festivos,roles=[]){
 if(!f)return ''
 if(f.slice(0,4)!==inicio.slice(0,4))return 'El permiso y las vacaciones programadas deben corresponder al mismo año.'
 if(['08','12'].includes(f.slice(5,7)))return 'No se autorizan permisos económicos en agosto ni diciembre.'
 if(f<hoy||f>=inicio)return 'El PECV debe ser previo al periodo y no retroactivo.'
 const t=Date.parse(f),dia=86400000
 const feriado=festivos.find(x=>Math.abs(Date.parse(x)-t)<=dia)
 if(feriado)return 'No se permite PECV en el descanso obligatorio del '+feriado.split('-').reverse().join('/')+' ni el día anterior o posterior.'
 if(roles.some(r=>t>=Date.parse(r.inicio)-dia&&t<=Date.parse(r.fin)+dia)||Date.parse(inicio)-t===dia)return 'El PECV no puede coincidir con un rol vacacional ni prolongarlo (5.7.1.9).'
 return ''
}
