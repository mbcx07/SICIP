import {regimenTC,formatoPara} from './regimen-formatos.mjs'
import {displayName} from './domain.mjs'

const doble='La omisión de ambos registros se tramita en Nivel Central. El trabajador solo puede solicitar entrada o salida por día.'
export function validarOmision(dia,tipo,hoy){
 if(typeof dia!=='string'||!/^\d{4}-\d\d-\d\d$/.test(dia)||!Number.isFinite(Date.parse(dia))||!new Date(dia).toISOString().startsWith(dia)||dia>hoy)return 'Selecciona una fecha válida hasta hoy.'
 if(tipo==='Ambas')return doble
 if(!['Entrada','Salida'].includes(tipo))return 'Selecciona el registro omitido.'
 const quincena=f=>f.slice(0,7)+(Number(f.slice(8))<=15?'A':'B')
 if(tipo==='Salida'&&quincena(hoy)!==quincena(dia))return 'La salida debe justificarse en la misma quincena. Consulta a Personal para aclaraciones.'
}
export async function omisionesAPI(request,env,{session,run,assert,json,body}){
 const {matricula:m}=await session(request,env)
 const db=(sql,...args)=>run(env,sql,...args)
 const hoy=new Date(Date.now()-7*3600000).toISOString().slice(0,10)
 const filas=(await db(`SELECT p.json persona,p.tc,z.json puesto,z.plaza,z.departamento,(SELECT u.nombre FROM personal_unidades pu JOIN unidades_servicio u ON u.clave=pu.unidad WHERE pu.matricula=p.matricula AND u.activo=1) unidad FROM personas p
 LEFT JOIN plazas z ON z.ocupante=p.matricula AND z.corte=p.corte
 WHERE p.matricula=? AND p.corte=(SELECT value FROM settings WHERE key='active') ORDER BY z.plaza`,m).all()).results
 const perfiles=filas.map(r=>{
  const a=JSON.parse(r.persona),z=JSON.parse(r.puesto||'{}')
  const regimen=regimenTC(String(z.tipo_contratacion_codigo??'').trim()||r.tc||a.tipo_contratacion_codigo)
  return {matricula:m,nombre:displayName(a.nombre),plaza:r.plaza||'',regimen,formato:formatoPara('omision',regimen),
   categoria:z.categoria||a.categoria_padron||a.puesto_padron,dependencia:z.unidad_nombre||r.unidad||z.unidad||a.unidad_nombre_padron||'',
   adscripcion:z.departamento_nombre||a.departamento_nombre_padron||r.departamento||a.departamento_padron,
   turno:({1:'Matutino',2:'Vespertino',3:'Nocturno',5:'Jornada acumulada'})[Number(z.turno_codigo)]||'',horario:z.horario||''}
 })
 const historial=async()=>(await db(`SELECT o.*,d.fecha recibido FROM omisiones_sicip o LEFT JOIN documentos_recibidos d ON d.folio='OMI-'||o.id WHERE o.matricula=? ORDER BY o.id DESC`,m).all()).results.map(r=>({...JSON.parse(r.datos),fecha:r.fecha,folio:'OMI-'+r.id,recibido:r.recibido}))
 if(request.method==='GET')return json({hoy,perfiles,registros:await historial()})
 assert(request.method==='POST',405,'Método inválido.')
 const input=await body(request,6000),{dia,tipo}=input
 const error=validarOmision(dia,tipo,hoy)
 assert(!error,400,error)
 const p=perfiles.find(x=>x.plaza===input.plaza)
 assert(p?.formato,409,'Consulta a Personal para verificar tu plaza y régimen.')
 for(const [key,max] of Object.entries({dependencia:110,adscripcion:120,categoria:100,horario:60,turno:40,motivo:240})){
  const valor=key==='categoria'&&p.categoria?p.categoria:input[key]
  assert(typeof valor==='string'&&valor.trim()&&valor.length<=max,400,'Revisa el campo '+key+'.')
  p[key]=valor.trim()
 }
 const manual=await db("SELECT folio FROM recepcion_documentos WHERE matricula=? AND inicio=? AND tipo IN ('Omisión de entrada','Omisión de salida') AND estado<>'CANCELADO' AND folio NOT LIKE 'OMI-%'",m,dia).first()
 assert(!manual,409,'Personal ya recibió una omisión para esa fecha. Consulta el folio '+manual?.folio+'. Si faltan ambos registros, corresponde a Nivel Central.')
 const datos=JSON.stringify({...p,inicio:dia,fin:dia,tipo:'Omisión de '+tipo.toLowerCase(),registro:tipo})
 // La comprobación y el alta forman una sola operación incluso con dos pestañas.
 await db(`INSERT INTO omisiones_sicip(matricula,dia,tipo,fecha,datos)
  SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM omisiones_sicip WHERE matricula=? AND dia=?)`,
  m,dia,tipo,hoy,datos,m,dia).run()
 const registros=await historial()
 const registro=registros.find(r=>r.inicio===dia&&r.registro===tipo)
 assert(registro,409,doble)
 return json({registros,folios:[registro.folio]})
}
