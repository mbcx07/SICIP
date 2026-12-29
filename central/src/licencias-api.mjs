import {lugarDocumento} from './lugar-documento.mjs'
import {datosRegimen,formatoPara} from './regimen-formatos.mjs'
import {displayName} from './domain.mjs'
export async function licenciasAPI(request,env,{session,run,assert,json,body}){
 const user=await session(request,env),m=user.matricula
 const db=(s,...args)=>run(env,s,...args)
 const p=await db("SELECT json FROM personas WHERE matricula=? AND corte=(SELECT value FROM settings WHERE key='active')",m).first()
 assert(p,404,'Solicita a Personal la actualización de tu matrícula.')
 const a=JSON.parse(p.json),perfil={...await datosRegimen(db,m,''),nombre:displayName(a.nombre),matricula:m,categoria:a.categoria_padron,adscripcion:a.departamento_nombre_padron||a.departamento_padron}
 perfil.lugar=await lugarDocumento(db,m)
 perfil.formato=formatoPara('licencia',perfil.regimen)
 const select="SELECT l.id,l.fecha,l.datos,r.fecha recibido FROM licencias_sicip l LEFT JOIN documentos_recibidos r ON r.folio='LIC-'||l.id WHERE l.matricula=?"
 const format=r=>({...JSON.parse(r.datos),folio:'LIC-'+r.id,fecha:r.fecha,recibido:r.recibido})
 if(request.method==='GET')return json({perfil,registros:(await db(select+' ORDER BY l.id DESC',m).all()).results.map(format)})
 assert(request.method==='POST',405,'Método inválido.')
 const {lugar,inicio,fin,motivo,clave,tipo,previas,prorroga='',comprobantes=''}=await body(request,6000)
 const extra=tipo==='Licencia sin goce extracontractual'
 assert(extra||['Licencia con goce de sueldo','Licencia sin goce contractual'].includes(tipo),400,'Selecciona una modalidad.')
 assert(/^[a-f0-9-]{36}$/.test(clave)&&typeof motivo==='string'&&motivo.trim()&&motivo.length<=650,400,'Indica el motivo de tu solicitud.')
 assert([inicio,fin].every(f=>/^\d{4}-\d\d-\d\d$/.test(f)&&Number.isFinite(Date.parse(f))&&new Date(f).toISOString().startsWith(f))&&inicio<=fin,400,'Revisa las fechas.')
 const hoy=new Date(Date.now()-7*3600000).toISOString().slice(0,10)
 const dias=(Date.parse(fin)-Date.parse(inicio))/86400000+1
 if(extra){
  assert(Number(a.status_codigo)===1&&Number(a.tipo_contratacion_codigo)===2,400,'La modalidad extracontractual requiere personal activo de base.')
  assert(Date.parse(inicio)-Date.parse(hoy)>=20*86400000,400,'La petición debe presentarse a la CRL con 20 días de anticipación.')
 }
 assert(typeof previas==='string'&&previas.trim()&&previas.length<=400,400,'Indica las licencias previas del contrato vigente o escribe Ninguna.')
 if(tipo==='Licencia sin goce contractual')assert(dias<=365,400,'Para un periodo mayor a un año, consulta a Personal antes de continuar.')
 assert(['','Sí','No'].includes(prorroga)&&typeof comprobantes==='string'&&comprobantes.length<=180,400,'Revisa la prórroga y los comprobantes.')
 const datos=JSON.stringify({...perfil,lugar:String(lugar||perfil.lugar).trim().slice(0,100),prorroga,comprobantes,inicio,fin,dias,motivo,tipo,previas})
 await db('INSERT INTO licencias_sicip(clave,matricula,datos,fecha) VALUES(?,?,?,?) ON CONFLICT(clave) DO NOTHING',clave,m,datos,hoy).run()
 const r=await db(select+' AND clave=?',m,clave).first()
 assert(r&&r.datos===datos,409,'La solicitud cambió. Consulta tu historial.')
 return json(format(r))
}
