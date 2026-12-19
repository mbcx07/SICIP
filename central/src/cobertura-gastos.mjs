import {especiales} from './especiales.mjs'
import {esAdmin,puede} from './accesos.mjs'
import {unidadTrabajador} from './unidades.mjs'

// La unidad del creador se fija al capturar. Para solicitudes antiguas sólo
// está disponible la adscripción actual del creador.
export async function gastosUnidad(env,run,user,assert){
 const global=esAdmin(user)
 assert(global||puede(user,'jefe.cobertura.nueva','jefe.cobertura.historial'),403,'Se requiere acceso a coberturas.')
 const propia=global?null:await unidadTrabajador(env,run,user.matricula)
 if(!global&&!propia?.activo)return {global,unidades:[],filas:[]}
 const unidades=global?(await run(env,'SELECT clave,nombre FROM unidades_servicio WHERE activo=1 ORDER BY nombre').all()).results:[{clave:propia.clave,nombre:propia.nombre}]
 const sql=`WITH gasto AS (
 SELECT c.quincena,json_extract(c.payload,'$.tipo') tipo,
 coalesce(json_extract(c.snapshot,'$.unidad_gasto'),p.unidad,'') clave_gasto,
 json_extract(c.snapshot,'$.costo.importe_centavos') importe
 FROM contrataciones c LEFT JOIN personal_unidades p ON p.matricula=c.creator
 WHERE c.estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA'))
 SELECT g.quincena,g.tipo,g.clave_gasto clave,coalesce(u.nombre,'Sin unidad asignada') unidad,
 count(*) solicitudes,count(g.importe) calculadas,sum(g.importe) centavos
 FROM gasto g LEFT JOIN unidades_servicio u ON u.clave=g.clave_gasto
 ${global?'':'WHERE g.clave_gasto=?'}
 GROUP BY g.quincena,g.clave_gasto,g.tipo ORDER BY g.quincena DESC,unidad,g.tipo`
 const filas=(await run(env,sql,...(global?[]:[propia.clave])).all()).results
 const codigo=global?null:await clavePresupuestal(env,run,user.matricula,propia)
 // Las asignaciones departamentales del OOAD no se comparten por raíz.
 const adscripcion=global?null:(await run(env,`SELECT json_extract(json,'$.departamento_padron') clave FROM personas
  WHERE corte=(SELECT value FROM settings WHERE key='active') AND matricula=?`,user.matricula).first())?.clave
 const programas=(await especiales(env,run))
  .filter(j=>global||j.adscripcion===adscripcion||j.adscripcion===codigo+'0000')
  .map(({id,adscripcion,unidad,clave,nombre,meses,reservas})=>({
   estrategia:id.slice(('CAL27-'+adscripcion+'-').length),adscripcion,unidad,clave,nombre,meses,reservas
  }))
 return {global,unidades,filas,programas,presupuesto:await presupuesto(env,run,global,codigo)}
}

export async function clavePresupuestal(env,run,matricula,unidad){
 if(unidad?.nombre?.trim().toUpperCase()==='DEPARTAMENTO DE PERSONAL DEL OOAD')return '03DL03'
 const p=await run(env,`SELECT substr(json_extract(json,'$.departamento_padron'),1,6) clave FROM personas
 WHERE corte=(SELECT value FROM settings WHERE key='active') AND matricula=?`,matricula).first()
 return /^03[A-Z]{2}\d{2}$/.test(p?.clave)?p.clave:null
}

async function presupuesto(env,run,global,codigo){
 const raw=await run(env,"SELECT value FROM settings WHERE key='cobertura:presupuesto:2027'").first()
 if(!raw)return null
 const {series}=JSON.parse(raw.value)
 if(!global&&!series[codigo])return null
 const claves=global?Object.keys(series):[codigo]
 const nombres=(await run(env,`SELECT substr(departamento,1,6) clave,max(json_extract(json,'$.departamento_nombre')) nombre
 FROM plazas WHERE corte=(SELECT value FROM settings WHERE key='active') AND substr(departamento,7)='0000' GROUP BY 1`).all()).results
 const importes=(await run(env,`SELECT json_extract(snapshot,'$.clave_presupuesto') clave,
 json_extract(payload,'$.tipo') tipo,quincena,sum(json_extract(snapshot,'$.costo.importe_centavos')) centavos,
 count(*)-count(json_extract(snapshot,'$.costo.importe_centavos')) faltantes
 FROM contrataciones WHERE estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA')
 AND quincena LIKE '2027%' AND coalesce(json_extract(payload,'$.motivo'),'')<>'JORNADA_AUTORIZADA'
 GROUP BY 1,2,3`).all()).results
 const unidades=claves.sort().map(clave=>({clave,nombre:nombres.find(n=>n.clave===clave)?.nombre||'',datos:series[clave]}))
 const gasto=importes.filter(r=>claves.includes(r.clave))
 const sinClave=global?importes.filter(r=>!series[r.clave]).reduce((n,r)=>n+(r.centavos||0),0):0
 return {unidades,gasto,sinClave}
}
