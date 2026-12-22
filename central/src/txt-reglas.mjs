import {diasInhabilesRecepcion} from './recordatorios-quincena.mjs'
import {revisarEscalafon,claveEscalafon} from './nivelacion-escalafones.mjs'
import {consulta} from './cobertura-consulta.mjs'
const iso=n=>new Date(n).toISOString().slice(0,10)
const dia=86400000
const dow=f=>new Date(f).getUTCDay()
export function previo(f){
 let t=Date.parse(f)
 do{t-=dia}while([0,6].includes(dow(iso(t)))||diasInhabilesRecepcion(new Date(t).getUTCFullYear()).has(iso(t)))
 return iso(t)
}
export const topes=f=>f>='2026-12-16'&&f<='2027-01-31'?{O:10,D:6,F:3}:{O:6,D:4,F:2}
import {tramo,minutos} from './txt-horarios.mjs'
export {minutos}
export function siguienteTxt(hoy){
 for(let n=1;n<=14;n++){
  const f=iso(Date.parse(hoy)+n*dia)
  if(previo(f)!==hoy)break
  if(previo(iso(Date.parse(f)+dia))===f)return f
 }
 return ''
}
const normal=v=>claveEscalafon(v).replace(/(65|80)$/,'')
export function afin(a,b){
 const x=normal(a),y=normal(b),pair=[x,y]
 if(x&&x===y)return 'Misma categoría'
 if(pair.includes('ENFERMERAGENERAL')&&pair.includes('ENFERMERAGENERALCLINICA'))return 'Enfermería general y clínica'
 if(pair.includes('ENFERMERAGENERALHR')&&pair.some(c=>c.startsWith('ENFERMERAGENERALCLINICAENUNIDADDELPROGRAMA')))return 'Enfermería HR y clínica del programa'
 if(pair.some(c=>/^AUX(ILIAR)?LIMPIEZAEHIGIENE/.test(c))&&pair.some(c=>/^(AUX(ILIAR)?(DE)?SERV(ICIOS)?(DE)?INTENDENCIA|OPERADORDESERVICIOSINTERNOSDECENTROVACACIONAL)/.test(c)))return 'Limpieza e intendencia'
 const niveles=[revisarEscalafon(a,b),revisarEscalafon(b,a)]
 if(niveles.some(n=>n.aplica&&n.permitido))return 'Categoría inmediata en atención directa'
 return ''
}
export function validarTxt(d,hoy,filas,assert){
 const f=d.DIATXT
 assert(f>='2026-01-01'&&f<='2027-01-31',400,'La fecha está fuera de la vigencia documentada del convenio y del oficio decembrino.')
 assert(previo(f)===hoy,400,'El convenio exige presentación el día hábil previo. Para esta fecha corresponde el '+previo(f)+'.')
 const semana=Date.parse(f)-((dow(f)+6)%7)*dia
 for(const role of ['TITULAR','SUST'])assert(topes(f)[d['CICLO'+role]],400,'Revisa la frecuencia de ambas personas.')
 const noct=d.TURNSUST==='NOCTURNO'&&d.TURNTITULAR==='NOCTURNO'
 if(d.TURNSUST===d.TURNTITULAR)assert(noct?d.velada&&!d.descansa:d.descansa,400,noct?'Se requiere velada contraria fuera del descanso semanal.':'El mismo turno solo procede en descanso del sustituto.')
 if(d.TURNSUST==='JORNADA ACUMULADA'&&d.CICLOSUST==='F')assert([2,3,4].includes(dow(f)),400,'La jornada acumulada de sábado y domingo solo permite sustituir martes, miércoles o jueves.')
 if(d.descansa)assert(!filas.some(r=>r.MATSUST===d.MATSUST&&r.descansa&&Date.parse(r.DIATXT)>=semana&&Date.parse(r.DIATXT)<semana+7*dia),409,'El sustituto ya usó un descanso de esta semana.')
 const a=tramo(d.HORTITULAR),b=tramo(d.HORSUST)
 if(!d.descansa&&!noct){
  const real=minutos(a,b)
  if(!a||!b)assert(d.fundamento,400,'Horario especial. Describe la revisión de entrada, salida y traslape en el campo de referencia.')
  assert(Number.isInteger(d.traslape)&&d.traslape>=real,400,'Verifica el traslape de horarios. Se detectaron '+real+' minutos.')
  const max=/ENFERM|AUXDEENF|ENFESPEC/.test(normal(d.CATSUST))?60:30
  assert(d.traslape<=max,400,'El traslape excede los '+max+' minutos permitidos.')
  assert(!d.traslape||d.retiro,400,'Se requiere el documento de continuidad del servicio por traslape.')
 }
 assert(d.faltas<=1&&Number.isInteger(d.faltas)&&d.faltas>=0,400,'El titular no puede tener más de una falta en la quincena.')
 assert(d.jornadas>=0&&Number.isInteger(d.jornadas)&&d.jornadas<2,400,'El sustituto no puede superar dos jornadas en 24 horas.')
 assert(['Licencia sin goce autorizada','Rol de guardias'].includes(d.soporte)&&d.verificado&&d.asistencia&&d.sancion&&d.nacional,400,'Completa las comprobaciones del convenio y del error nacional.')
}
export async function validarPadron(db,personas,d,assert){
 const fecha=d.DIATXT
 const regla=afin(d.CATITULAR,d.CATSUST)||(d.autonoma?'Categorías autónomas acreditadas':'')
 const base=personas.every(p=>p.tc===2)
 assert(regla==='Misma categoría'||base&&regla&&d.certifica&&d.fundamento,400,'Se requiere la misma categoría o una excepción de base documentada de los numerales 5 y 6.')
 d.regla=regla
 for(const [i,p] of personas.entries()){
  const rol=i?'SUST':'TITULAR',matricula=d['MAT'+rol]
  assert(p.activo&&[2,8].includes(p.tc),400,'Ambos trabajadores deben estar activos y ser de base o sustitutos con contrato vigente.')
  if(p.tc===8){
   const contrato=await db(`SELECT payload FROM contrataciones WHERE estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA') AND json_extract(payload,'$.tipo')='CONTRATO' AND json_extract(payload,'$.suplente')=? AND json_extract(payload,'$.inicio')<=? AND json_extract(payload,'$.fin')>=? LIMIT 1`,matricula,fecha,fecha).first()
   assert(contrato||d.contratoExterno&&d.fundamento,400,'Verifica el contrato vigente del suplente y documenta su folio si es externo.')
   if(contrato)p.dias=JSON.parse(contrato.payload).descansos_titular
  }
  if(p.turno)assert(p.turno===d['TURN'+rol],400,'El turno no coincide con la plaza.')
  if(p.ciclo)assert(p.ciclo===d['CICLO'+rol],400,'La frecuencia no coincide con el horario registrado.')
  if(p.dias?.length){
   const libre=p.dias.includes(dow(fecha))
   if(!i)assert(!libre,400,'El titular descansa en la fecha solicitada.')
   else if(p.turno!=='NOCTURNO')assert(libre===d.descansa,400,'Verifica el descanso del sustituto en la fecha solicitada.')
  }
  const {ausencias,faltas}=await ausenciasTxt(db,matricula,p.corte,fecha,assert)
  for(const r of ausencias){
   if(r.inicio<=fecha&&r.fin>=fecha&&/FALTA|INCAPACIDAD|VACACI|VAC-?06|PECV|BECA|PERMISO|PCDS|COMISI|AUSENT|LICENCIA/i.test(r.tipo)){
    if(!i&&/LICENCIA.*SIN (GOCE|SUELDO)/i.test(r.tipo)&&d.soporte==='Licencia sin goce autorizada')continue
    assert(false,409,'Existe ausentismo registrado para el '+(i?'sustituto':'titular')+' en la fecha seleccionada.')
   }
  }
  if(!i)assert(faltas.size<=1,409,'El titular acumula más de una falta esta quincena.')
 }
}

export async function ausenciasTxt(db,matricula,corte,fecha,assert){
  const url=new URL('https://local/')
  url.search=new URLSearchParams({matricula,corte,inicio:fecha,fin:fecha,rol:'titular',tipo:'TXT'})
  const {ausencias,incompleto}=await consulta(url,db,assert)
  const faltas=new Set()
  for(const r of ausencias){
   if(/FALTA/i.test(r.tipo))for(let t=Date.parse(r.inicio);t<=Date.parse(r.fin)&&t<=Date.parse(fecha.slice(0,7)+'-01')+31*dia;t+=dia){
    const x=iso(t)
    if(x.slice(0,7)===fecha.slice(0,7)&&(x.slice(8)<='15')===(fecha.slice(8)<='15'))faltas.add(x)
   }
  }
  return {ausencias,faltas,incompleto}
}
