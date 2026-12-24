import {jornadaPersonal} from './personal-jornadas.mjs'
import {calendarioLaboral,jornadasEquivalentes} from './vacaciones-2027.mjs'
import {calendarioVacaciones} from './vacaciones-domain.mjs'
import {calendarioMixto,completarReal} from './vacaciones-calendarios.mjs'
import tabla from './vacaciones-roles-2027.json' with {type:'json'}

export function ajustarRol(r,jornada){
 const fila=tabla.roles.find(x=>x.numero===Number(r.rol)&&x.inicio===r.inicio)
 const dias=Number(Object.keys(fila?.terminos||{}).find(n=>fila.terminos[n]===r.fin))
 if(!dias)return {revision:'Revisar duración del periodo con Personal.'}
 if(!jornada?.patron)return {revision:'Verificar plaza, horario y descansos.'}
 const d={...jornada,inicio:r.inicio,calendario_confirmado:true}
 if(d.patron==='NOCTURNO_3'&&(d.descanso_fijo==null||d.descanso_fijo===''))return {revision:'Falta confirmar el descanso fijo nocturno.'}
 try{
  const jornadas=jornadasEquivalentes(dias,d.patron,'CCT')
  const calendario=calendarioLaboral(d)
  const inicio=calendario.find(x=>x.laborable&&!x.descanso_obligatorio)?.fecha
  const plan=d.patron==='MIXTO'?calendarioMixto(inicio,dias,calendario):calendarioVacaciones({inicio,jornadas,calendario})
  const real=completarReal(plan,d)
  return {ajustado:{inicio:real.inicio,fin:real.salida.fecha_salida,regreso:real.regreso,jornadas:real.jornadas}}
 }catch(error){return {revision:error.message}}
}
// El calendario de origen es independiente del flujo de autorización VAC-06.
export async function rolesMadre(db,matricula){
 const {results}=await db(`SELECT inicio,fin,periodo,pago,rol,pagina,(SELECT value FROM settings WHERE key='roles_madre_corte_'||carga) corte FROM vacaciones_roles_madre
 WHERE carga=(SELECT value FROM settings WHERE key='roles_madre_2027') AND matricula=?
 ORDER BY inicio,fin DESC`,matricula).all()
 if(!results.length)return []
 const planes=(await db(`SELECT plan FROM vacaciones_registros WHERE matricula=? AND tipo IN ('PROGRAMACION','DIFERIMIENTO') AND estado IN ('AUTORIZADA','CAPTURADA_SIAP') ORDER BY updated_at DESC`,matricula).all()).results.map(x=>JSON.parse(x.plan))
 const jornada=await jornadaPersonal(null,(_,sql,...args)=>db(sql,...args),matricula)
 return results.map(r=>{
  const marca=r.periodo.slice(3,5),ausencia=!['07','08'].includes(marca)
  if(!ausencia)return {...r,marca,ausencia}
  const plan=planes.find(x=>(x.madre?.inicio||x.inicio)===r.inicio)
  const v=plan?.real||plan
  const ajuste=v?.inicio&&v.fin?{autorizado:true,ajustado:{inicio:v.inicio,fin:v.salida?.fecha_salida||v.fin,regreso:v.regreso}}:ajustarRol(r,jornada?.payload)
  return {...r,marca,ausencia,...ajuste}
 })
}
export function agregarProgramacion(roles,registros,out,add){
 const reemplazadas=new Set()
 for(const r of registros){
  if(!['AUTORIZADA','CAPTURADA_SIAP','SUSTITUIDA'].includes(r.estado)||!['PROGRAMACION','DIFERIMIENTO'].includes(r.tipo))continue
  const plan=JSON.parse(r.plan)
  reemplazadas.add(plan.madre?.inicio||plan.inicio)
 }
 for(const r of roles){
  if(!r.ausencia||reemplazadas.has(r.inicio))continue
  const {inicio,fin}=r.ajustado||r
  const coincide=[...out.values()].some(x=>/vacaci|vac.?06/i.test(x.tipo)&&x.inicio===inicio&&x.fin===fin)
  if(!coincide)add('Vacaciones · Rol madre '+r.rol+(r.ajustado?' · Ajustado por descansos (madre '+r.inicio+' al '+r.fin+')':' · Por verificar'),inicio,fin,'PROGRAMADA')
 }
}
