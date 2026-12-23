import {programa,periodoQ,validarCobertura} from './cobertura-reglas.mjs';
import catalog from './contratacion-catalogo.json' with {type:'json'};
export {catalog};
export const TYPES={CONTRATO:'Contrato / sustitución',TIEMPO_EXTRA:'Tiempo extra',NIVELACION:'Nivelación',GUARDIA_FESTIVA:'Guardia festiva'};
export const DAYS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
export const ordenSemana=[1,2,3,4,5,6,0]
const listaDias=new Intl.ListFormat('es-MX',{type:'conjunction'})
export const textoDescansos=(dias=[])=>listaDias.format(ordenSemana.filter(i=>dias.includes(i)).map(i=>DAYS[i]))
export const DESK=new Set(['ADMIN','ADMINISTRADOR','AREA_PERSONAL','FUERZA_TRABAJO']);
export const STAFF=new Set([...DESK,'JEFE_SERVICIO']);
export function dateValue(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const n=Date.parse(value+'T12:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value?n:null;}
const weekdays=v=>Array.isArray(v)?[...new Set(v.filter(n=>Number.isInteger(n)&&n>=0&&n<=6))].sort():[];
export const cubreDescansos=d=>d.tipo==='CONTRATO'&&d.motivo==='6TO_Y_7MO'
export function bloqueoInicio(d){
 const inicio=dateValue(d.inicio)
 if(inicio===null||programa(d)||d.motivo==='6TO_Y_7MO')return ''
 const dia=new Date(inicio).getUTCDay()
 return d.descansos_titular?.includes(dia)
  ?'El '+DAYS[dia].toLowerCase()+' es descanso del titular. Elige un día laborable para iniciar. Solo el motivo de 6.º y 7.º día permite iniciar en descanso.'
  :''
}
export function sanitize(input={}){
 const out={};for(const key of ['tipo','motivo','titular','suplente','plaza','inicio','fin','horario_codigo','horario','unidad','servicio','jefe','jefe_dependencia','firmante_jefe','firmante_dependencia','jornada_id','metodo_jornadas','observaciones','observaciones_extra'])out[key]=String(input[key]??'').trim().slice(0,['observaciones','observaciones_extra'].includes(key)?2000:250);
 out.excepcion=String(input.excepcion||'').trim();out.validado=input.validado===true;out.motivo_prioridad=out.tipo==='CONTRATO'&&['REPORTADO','HORARIO'].includes(input.motivo_prioridad)?input.motivo_prioridad:'';
 out.reportado=out.motivo_prioridad==='REPORTADO';out.precedentes=String(input.precedentes||'').slice(0,5000);
 if(out.tipo==='NIVELACION'){
  out.nivelacion={}
  for(const k of ['antiguedad','turno','dias','titular_61','suplente_61','crm','titular_50','titular_20','suplente_50','suplente_20']){
   if(input.nivelacion?.[k]!=null)out.nivelacion[k]=String(input.nivelacion[k]).trim().slice(0,20)
  }
 }
 out.horas_dia=input.horas_dia===''||input.horas_dia==null?null:Number(input.horas_dia);out.descansos_titular=weekdays(input.descansos_titular);out.descansos_suplente=cubreDescansos(out)?[]:out.tipo==='CONTRATO'?[...out.descansos_titular]:weekdays(input.descansos_suplente);out.descansos_confirmados=input.descansos_confirmados===true;out.infectocontagiosidad=input.infectocontagiosidad===true;out.emanaciones=input.emanaciones===true;out.dias_seleccionados=Array.isArray(input.dias_seleccionados)?[...new Set(input.dias_seleccionados.filter(v=>dateValue(v)!=null))].sort():null;return out;
}
export function horarioPlaza(plaza){
 const raw=String(plaza?.horario_codigo??'').trim()
 const codigo=raw.replace(/^0+(?=\d)/,'')
 const entrada=catalog.horarios.find(h=>String(h.codigo)===codigo)
 const horario=String(plaza?.horario||entrada?.descripcion||'').trim()
 return {horario,horario_codigo:codigo,horas_dia:entrada?.minutos?Math.round(entrada.minutos/60*100)/100:null}
}
export function maximoJornada(z){
 const h=horarioPlaza(z)
 if(h.horas_dia)return h.horas_dia
 const texto=h.horario.toUpperCase()
 const rangos=[...texto.matchAll(/(\d{1,2})[.:](\d{2})\s*(?:A|-)\s*(\d{1,2})[.:](\d{2})/g)]
 if(rangos.length>1){
  const minutos=rangos.map(([,a,b,c,d])=>(60*(c-a)+Number(d)-Number(b)+1440)%1440||1440)
  return Math.min(24,Math.round(minutos.reduce((a,b)=>a+b,0)*100/60)/100)
 }
 if(rangos.length){
  const [,a,b,c,d]=rangos[0]
  return Math.round(((60*(c-a)+Number(d)-Number(b)+1440)%1440||1440)*100/60)/100
 }
 const movil=texto.match(/(\d{1,2})(?:([.:])(\d{1,2}))?\s*HRS?\b/)
 if(movil){
  const horas=Number(movil[1])+(movil[2]===':'?Number(movil[3])/60:Number('0.'+(movil[3]||0)))
  if(horas>0&&horas<=24)return Math.round(horas*100)/100
 }
 return null
}
export function horasPrograma(d){
 if(d.horario_codigo)return horarioPlaza({horario_codigo:d.horario_codigo}).horas_dia
 const m=d.horario?.match(/^([01]?\d|2[0-3])[.:]([0-5]\d)\s*(?:AL?|[-–])\s*([01]?\d|2[0-3])[.:]([0-5]\d)$/i)
 if(!m)return null
 const minutos=(60*(m[3]-m[1])+Number(m[4])-Number(m[2])+1440)%1440
 return minutos?Math.round(minutos*100/60)/100:null
}
export function controlHoras(d,ctx,plan){
 if(d.tipo!=='TIEMPO_EXTRA')return {error:'',max:24}
 const jornada=programa(d)?null:maximoJornada(ctx.plaza)
 const tramo=ctx.disponibilidadTurno
 const exento=d.motivo==='TRASLADO'||['ART24','ART25'].includes(d.excepcion)
 const limite=ctx.limite||19.5,usadas=ctx.usadas||0
 const disponible=Math.max(0,Math.round((limite-usadas)*100)/100)
 const total=Math.round((usadas+plan.total_horas)*100)/100
 let error=''
 if(!programa(d)&&ctx.plaza&&!jornada)error='No se pudo verificar la duración del horario de la plaza. Consulta a Personal.'
 else if(tramo&&d.horas_dia>tramo.max)error='Solo puedes solicitar hasta '+tramo.max+' h por jornada sin empalme. '+tramo.detalle+'.'
 else if(jornada&&d.horas_dia>jornada)error='El horario de la plaza permite hasta '+jornada+' h por jornada. Reduce las horas solicitadas.'
 else if(!exento&&total>limite)error='La papeleta suma '+plan.total_horas+' h y el total quincenal sería de '+total+' h. El límite es '+limite+' h. Quedan '+disponible+' h disponibles.'
 return {error,max:Math.min(jornada||24,tramo?.max??24),jornada,exento,limite,disponible,usadas,total}
}
export function salidaPendiente(d,z){
 if(d.tipo!=='CONTRATO'||!d.inicio||!d.fin||d.fin<d.inicio)return ''
 const h=horarioPlaza(z)
 const horas=h.horario.match(/(\d{1,2})[.:](\d\d).*?(\d{1,2})[.:](\d\d)/)
 const nocturno=horas?Number(horas[1])*60+Number(horas[2])>=Number(horas[3])*60+Number(horas[4]):
  Number(z?.turno_codigo)===3||catalog.horarios.some(x=>x.codigo===h.horario_codigo&&x.ciclo_dias===2)
 if(!nocturno)return ''
 const fin=dateValue(d.fin),inicio=dateValue(d.inicio)
 if(fin===null||inicio===null)return ''
 const descansos=d.descansos_titular||[]
 const entrada=descansos.length?descansos.includes(new Date(fin).getUTCDay())===cubreDescansos(d):((fin-inicio)/86400000)%2===0
 if(fin!==inicio&&!entrada)return ''
 const salida=new Date(fin+86400000).toISOString().slice(0,10)
 return 'Falta incluir la salida de guardia del '+salida.split('-').reverse().join('/')+'. La solicitud debe abarcar la entrada y la salida.'+
  (periodoQ(salida)!==periodoQ(d.fin)?' La salida cruza de quincena. Consulta a Personal.':'')
}
export function buildPlan(input){
 const d=sanitize(input),start=dateValue(d.inicio),end=dateValue(d.fin);if(start==null||end==null||end<start||end-start>3660*86400000)return {dias:[],jornadas:0,total_horas:0};const selected=d.dias_seleccionados===null?null:new Set(d.dias_seleccionados);const dias=[];
 for(let t=start;t<=end;t+=86400000){const fecha=new Date(t).toISOString().slice(0,10),weekday=new Date(t).getUTCDay(),restTitular=d.descansos_titular.includes(weekday),restSuplente=d.descansos_suplente.includes(weekday);const cubrir=cubreDescansos(d)?restTitular&&(!selected||selected.has(fecha)):selected?selected.has(fecha):(d.motivo==='6TO_Y_7MO'?restTitular:!restSuplente);dias.push({fecha,weekday,descanso_titular:restTitular,descanso_suplente:restSuplente,cubrir,horas:cubrir&&Number.isFinite(d.horas_dia)?d.horas_dia:0});}
 if(d.tipo==='NIVELACION'){
  const jornadas=Number(d.nivelacion.dias||dias.filter(x=>!x.descanso_titular).length)
  return {dias,jornadas:Number.isFinite(jornadas)?jornadas:0,total_horas:Number.isFinite(jornadas)?Math.round(jornadas*(d.horas_dia||0)*100)/100:0}
 }
 const excel=d.metodo_jornadas==='EXCEL'&&!cubreDescansos(d);const jornadas=excel?dias.length/(catalog.horarios.find(h=>h.codigo===d.horario_codigo)?.ciclo_dias||1):dias.filter(x=>x.cubrir).length;return {dias,jornadas,total_horas:Math.round((excel?jornadas*(d.horas_dia||0):dias.reduce((n,r)=>n+r.horas,0))*100)/100};
}
export const permiteMismoTitular=d=>d.tipo==='GUARDIA_FESTIVA'&&d.motivo==='GUARDIA_FESTIVA';
export function check(input,context={},draft=false){
 const d=sanitize(input),errors=[],warnings=[],plaza=context.plaza;const need=(ok,msg)=>{if(!ok)errors.push(msg);};
 if(d.tipo)need(!!TYPES[d.tipo],'Tipo de cobertura inválido.');if(d.motivo)need(d.motivo==='GUARDIA_NO_FESTIVA'||catalog.motivos.some(m=>m.id===d.motivo),'Motivo no reconocido.');if(d.inicio)need(dateValue(d.inicio)!=null,'Fecha inicial inválida.');if(d.fin)need(dateValue(d.fin)!=null,'Fecha final inválida.');if(d.inicio&&d.fin)need(dateValue(d.inicio)<=dateValue(d.fin),'La fecha final no puede ser anterior al inicio.');
 if(dateValue(d.inicio)!=null&&dateValue(d.fin)!=null)need(dateValue(d.fin)-dateValue(d.inicio)<=3660*86400000,'El periodo supera el límite de calendario de esta captura.');
 if(d.horas_dia!==null)need(Number.isFinite(d.horas_dia)&&d.horas_dia>0&&d.horas_dia<=24,'Las horas diarias deben ser mayores de cero y no superar 24.');
 if(d.titular&&d.suplente)need(d.titular!==d.suplente||permiteMismoTitular(d),'El titular y el suplente deben ser personas distintas.');
 if(plaza&&d.titular)need([plaza.ocupante_matricula,plaza.titular_matricula].includes(d.titular),'El titular seleccionado no corresponde a esta plaza en el corte.');
 if(d.tipo==='CONTRATO'&&Number(plaza?.tipo_plaza_codigo)===17)need(false,'Esta plaza sobrante no cuenta con presupuesto de cobertura.');
 if(d.tipo==='CONTRATO'&&Number(plaza?.tipo_plaza_codigo)===14)need(false,'La plaza Cubre Vacaciones se destina a cubrir ausencias y no admite sustitución.');
 const bloqueo=bloqueoInicio(d);if(bloqueo)errors.push(bloqueo)
 if(d.inicio&&d.fin)need(periodoQ(d.inicio)===periodoQ(d.fin),'El periodo debe quedar dentro de la misma quincena. Divide la solicitud al día 15 o al cierre de mes.');
 const horario=catalog.horarios.find(h=>String(h.codigo)===d.horario_codigo);
 if(!['GUARDIA_FESTIVA','TIEMPO_EXTRA'].includes(d.tipo)&&horario?.minutos&&d.horas_dia!==null&&d.horas_dia>Math.round(horario.minutos/60*100)/100+.000001)need(false,'Las horas solicitadas superan la jornada del horario seleccionado.');
 const plan=buildPlan(d);
 if(d.tipo==='TIEMPO_EXTRA'&&d.horas_dia!=null){
  const limite=controlHoras(d,context,plan)
  if(limite.error)errors.push(limite.error)
 }
 if(d.dias_seleccionados)need(d.dias_seleccionados.every(day=>day>=d.inicio&&day<=d.fin),'Hay jornadas seleccionadas fuera del periodo.');
 if(!draft&&plaza){
  const falta=salidaPendiente(d,plaza)
  if(falta)errors.push(falta)
 }
 if(!draft){if(d.motivo==='PLAZA_VACANTE')need(!d.titular&&!plaza?.ocupante_matricula,'Selecciona una plaza vacante sin ocupante.');errors.push(...validarCobertura(d,context,plan));need(!!d.tipo,'Selecciona el tipo de contratación.');need(!!d.motivo,'Selecciona el motivo de sustitución.');need(programa(d)||!!d.plaza,'Selecciona la plaza que se cubrirá.');need(!!d.suplente,'Selecciona al suplente.');need(programa(d)||!!d.titular||d.motivo==='PLAZA_VACANTE','Selecciona al titular; sólo Plaza vacante permite dejarlo vacío.');if(!d.titular&&plaza)need(!plaza.ocupante_matricula,'La plaza tiene ocupante y requiere identificar a la persona cubierta.');need(!!d.inicio&&!!d.fin,'Captura inicio y término del periodo.');need(!!d.horario,'Captura o selecciona el horario.');need(!!d.unidad&&!!d.servicio,'Indica unidad y servicio solicitante.');if(d.tipo==='TIEMPO_EXTRA')need(d.horas_dia!==null,'Captura las horas por jornada.');need(plan.jornadas>0,cubreDescansos(d)?'El periodo debe incluir un descanso del titular.':'Selecciona al menos una jornada de cobertura.');}
 if(d.tipo!=='NIVELACION'&&horario?.ciclo_dias>1&&!cubreDescansos(d))warnings.push('Horario acumulado o nocturno: el programa original divide los días del periodo entre el ciclo del horario; revisa las jornadas resultantes.');
 if(d.tipo!=='CONTRATO'&&plan.dias.some(day=>day.cubrir&&day.descanso_suplente))warnings.push('Se solicita cobertura en un descanso del suplente. Debe revisarse al autorizar.');
 if(plaza?.restriccion_origen)warnings.push('La plaza tiene una marca de restricción en el corte. Personal debe revisar su procedencia.');
 if(d.tipo==='NIVELACION'&&plaza&&context.suplente?.puesto_padron===plaza.puesto)warnings.push('El puesto del suplente coincide con el de la plaza a cubrir; revisa la procedencia de la nivelación.');
 return {data:d,plan,errors:[...new Set(errors)],warnings};
}
