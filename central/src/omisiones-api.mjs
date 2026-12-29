import {lugarDocumento,lugarPlaza} from './lugar-documento.mjs'
import {leerHistorial} from './historial-domain.mjs'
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
 const lugar=await lugarDocumento(db,m)
 const perfiles=filas.map(r=>{
  const a=JSON.parse(r.persona),z=JSON.parse(r.puesto||'{}')
  const regimen=regimenTC(String(z.tipo_contratacion_codigo??'').trim()||r.tc||a.tipo_contratacion_codigo)
  return {lugar:lugarPlaza(z.localidad)||lugar,matricula:m,nombre:displayName(a.nombre),plaza:r.plaza||'',regimen,formato:formatoPara('omision',regimen),
   categoria:z.categoria||a.categoria_padron||a.puesto_padron,dependencia:z.unidad_nombre||r.unidad||z.unidad||a.unidad_nombre_padron||'',
   adscripcion:z.departamento_nombre||a.departamento_nombre_padron||r.departamento||a.departamento_padron,
   turno:({1:'Matutino',2:'Vespertino',3:'Nocturno',5:'Jornada acumulada'})[Number(z.turno_codigo)]||'',horario:z.horario||''}
 })
 const historial=async()=>(await db(`SELECT o.*,d.fecha recibido FROM omisiones_sicip o LEFT JOIN documentos_recibidos d ON d.folio='OMI-'||o.id WHERE o.matricula=? ORDER BY o.id DESC`,m).all()).results.map(r=>({...JSON.parse(r.datos),fecha:r.fecha,folio:'OMI-'+r.id,recibido:r.recibido}))
 async function estadistica(registros){
  if(!registros.length)return {}
  try{
   const anios=[...new Set(registros.map(r=>Number(r.inicio.slice(0,4))))]
   const manuales=await db("SELECT inicio,tipo FROM recepcion_documentos WHERE matricula=? AND tipo IN ('Omisión de entrada','Omisión de salida') AND estado<>'CANCELADO'",m).all()
   const aps=await db("SELECT payload FROM historial_nomina WHERE carga=(SELECT value FROM settings WHERE key='historial_nomina_activa') AND matricula=? AND anio IN (SELECT value FROM json_each(?))",m,JSON.stringify(anios)).all()
   return resumenOmisiones(registros,manuales.results,(await Promise.all(aps.results.map(r=>leerHistorial(r.payload)))).flat())
  }catch{return null}
 }
 if(request.method==='GET'){
  const registros=await historial()
  return json({hoy,perfiles,registros,meses:await estadistica(registros)})
 }
 assert(request.method==='POST',405,'Método inválido.')
 const input=await body(request,6000),{dia,tipo}=input
 async function firmante(id,rol){
  assert(typeof id==='string'&&id.length>0&&id.length<=30,400,'Selecciona al '+rol+'.')
  const persona=await db("SELECT json FROM personas WHERE matricula=? AND corte=(SELECT value FROM settings WHERE key='active')",id).first()
  assert(persona,400,'Verifica la matrícula del '+rol+'.')
  return {matricula:id,nombre:displayName(JSON.parse(persona.json).nombre)}
 }
 const jefe=await firmante(input.jefe,'jefe del servicio')
 const autoriza=await firmante(input.autoriza,'jefe de la dependencia')
 if(input.folio){
  assert(/^OMI-[1-9]\d*$/.test(input.folio),400,'Folio inválido.')
  await db(`UPDATE omisiones_sicip SET datos=json_set(datos,'$.jefe',json(?),'$.autoriza',json(?))
    WHERE matricula=? AND id=? AND json_extract(datos,'$.jefe') IS NULL
    AND NOT EXISTS(SELECT 1 FROM documentos_recibidos WHERE folio=?)`,JSON.stringify(jefe),JSON.stringify(autoriza),m,Number(input.folio.slice(4)),input.folio).run()
  const registros=await historial()
  assert(registros.find(x=>x.folio===input.folio)?.jefe,409,'Solo puedes completar solicitudes propias pendientes de entrega.')
  return json({registros,meses:await estadistica(registros)})
 }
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
 p.lugar=String(input.lugar||p.lugar).trim().slice(0,100)
 const datos=JSON.stringify({...p,jefe,autoriza,inicio:dia,fin:dia,tipo:'Omisión de '+tipo.toLowerCase(),registro:tipo})
 // La comprobación y el alta forman una sola operación incluso con dos pestañas.
 await db(`INSERT INTO omisiones_sicip(matricula,dia,tipo,fecha,datos)
  SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM omisiones_sicip WHERE matricula=? AND dia=?)`,
  m,dia,tipo,hoy,datos,m,dia).run()
 const registros=await historial()
 const registro=registros.find(r=>r.inicio===dia&&r.registro===tipo)
 assert(registro,409,doble)
 return json({registros,meses:await estadistica(registros),folios:[registro.folio]})
}
export function resumenOmisiones(registros,manuales,historial){
 const fechas=new Map()
 function sumar(dia,tipo){
  if(!/^\d{4}-\d\d-\d\d$/.test(dia)||!['Entrada','Salida'].includes(tipo))return
  fechas.set(dia+tipo,{dia,tipo})
 }
 for(const r of registros)sumar(r.inicio,r.registro)
 for(const r of manuales)sumar(r.inicio,r.tipo==='Omisión de entrada'?'Entrada':'Salida')
 const entrada=new Set(['723','95','E74','E81','F23','JE'])
 const salida=new Set(['SS','ES2','JS','EJS','SS2','JS2'])
 for(const r of historial){
  if(r.clase!=='INCIDENCIA')continue
  const c=String(r.concepto).trim().toUpperCase()
  sumar(String(r.inicio).slice(0,10),entrada.has(c)?'Entrada':salida.has(c)?'Salida':'')
 }
 const meses={}
 for(const {dia,tipo} of fechas.values()){
  const mes=dia.slice(0,7)
  meses[mes]??={Entrada:0,Salida:0}
  meses[mes][tipo]++
 }
 return meses
}
