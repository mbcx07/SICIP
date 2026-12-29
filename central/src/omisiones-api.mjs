import {regimenTC,formatoPara} from './regimen-formatos.mjs'
import {displayName} from './domain.mjs'

export function validarOmision(dia,tipo,hoy){
 if(typeof dia!=='string'||!/^\d{4}-\d\d-\d\d$/.test(dia)||!Number.isFinite(Date.parse(dia))||!new Date(dia).toISOString().startsWith(dia)||dia>hoy)return 'Selecciona una fecha válida hasta hoy.'
 if(!['Entrada','Salida','Ambas'].includes(tipo))return 'Selecciona el registro omitido.'
 const quincena=f=>f.slice(0,7)+(Number(f.slice(8))<=15?'A':'B')
 if(tipo!=='Entrada'&&quincena(hoy)!==quincena(dia))return 'La salida debe justificarse en la misma quincena. Consulta a Personal para aclaraciones. Si también omitiste la entrada, solicítala por separado.'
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
 const tipos=tipo==='Ambas'?['Entrada','Salida']:[tipo]
 await env.DB.batch(tipos.map(t=>db('INSERT INTO omisiones_sicip(matricula,dia,tipo,fecha,datos) VALUES(?,?,?,?,?) ON CONFLICT(matricula,dia,tipo) DO NOTHING',m,dia,t,hoy,JSON.stringify({...p,inicio:dia,fin:dia,tipo:'Omisión de '+t.toLowerCase(),registro:t}))))
 const registros=await historial()
 return json({registros,folios:registros.filter(r=>r.inicio===dia&&tipos.includes(r.registro)).map(r=>r.folio)})
}
