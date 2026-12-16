import {esCancelado,tituloAura} from './inicio-domain.mjs'
const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
export function sinPasesPersonales(datos,range){
 if(!datos.completo)return false;
 for(const p of datos.pases){
  if(esCancelado(p)||['ANULADA','ANULADO','BORRADOR'].includes(normal(p.estado)))continue;
  const tipo=normal(p.tipoAsunto);
  if(['MEDICO','OFICIAL'].includes(tipo))continue;
  const fecha=String(p.fecha||p.inicio||'').slice(0,10);
  // Missing dates/types cannot be interpreted as zero personal passes.
  if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha))return false;
  if(fecha<range.inicio||fecha>range.fin)continue;
  return false;
 }
 return true;
}

export function mensajeFelicitacion({inicio,fin},avance=null){
 const fecha=d=>d.split('-').reverse().join('/')
 const periodo=fecha(inicio)+' al '+fecha(fin)
 const sinPases=avance?.sinPases??true
 const partes=[sinPases?
  '¡Felicidades! Del '+periodo+' no tuviste ausencias por pases personales, de acuerdo con los registros de SICIP.':
  '¡Felicidades! Tu constancia en la quincena del '+periodo+' te hizo subir de nivel en Aura Laboral.']
 let titulo=sinPases?'¡Gracias por tu compromiso esta quincena!':'¡Subiste de nivel en Aura Laboral!'
 if(avance){
  const {estado,anterior,resultado}=avance
  const subio=estado.nivel>anterior
  const puntos=resultado.puntos
  partes.push((resultado.sin_incidencias&&sinPases?'Completaste la quincena sin incidencias que reduzcan tu Aura. ':'')+
    'Sumaste '+puntos+' puntos y llevas '+estado.puntos+' en la temporada '+inicio.slice(0,4)+'. '+
    (subio?'Alcanzaste el nivel ':'Tu nivel actual es el ')+estado.nivel+'.')
  if(subio&&estado.titulo!==tituloAura(anterior)){
   titulo='Aura Laboral · ¡Nuevo título: '+estado.titulo+'!'
   partes.push('¡Desbloqueaste el título «'+estado.titulo+'»!'+(estado.proximoTitulo?' Tu próximo reto es alcanzar el nivel '+estado.proximoTitulo.nivel+' y convertirte en «'+estado.proximoTitulo.nombre+'».':' Alcanzaste el rango máximo de la temporada.'))
  }else partes.push('Tu título en Aura Laboral es «'+estado.titulo+'».')
 }
 partes.push('Tu constancia ayuda a tu equipo a mantener la atención a quienes nos necesitan. ¡Gracias por tu compromiso!')
 return {titulo,mensaje:partes.join('\n\n'),url:'/'}
}
