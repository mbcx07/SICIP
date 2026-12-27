import {operativos,MODULOS,ACCESOS,accesosCuenta,VERSION_ACCESOS_TRABAJADOR,permisosHeredados,esAdmin,puedeOtorgar} from './accesos.mjs';
import {avisoSQL,emailReady,sha} from './notificaciones-core.mjs';
import {displayName} from './domain.mjs';
const BASE='https://firestore.googleapis.com/v1/projects/sicip-bcs/databases/(default)/documents/usuarios/';
const decode=f=>f?.stringValue??(f?.booleanValue!==undefined?f.booleanValue:f?.integerValue!==undefined?Number(f.integerValue):f?.arrayValue?(f.arrayValue.values||[]).map(decode):null);
const encode=v=>Array.isArray(v)?{arrayValue:{values:v.map(encode)}}:typeof v==='boolean'?{booleanValue:v}:{stringValue:String(v)};
async function cuenta(mat){const r=await fetch(BASE+encodeURIComponent(mat),{signal:AbortSignal.timeout(15000)});if(r.status===404)return null;if(!r.ok)throw Error('No se pudo consultar la cuenta.');const d=await r.json();return {raw:Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,decode(v)])),version:d.updateTime||null};}
const mask=s=>{const [a,b]=String(s||'').split('@');return b?a.slice(0,2)+'…@'+b:'';};
export async function adminPersonalAPI(request,env,h){const {session,body,current,run,json,assert}=h,url=new URL(request.url),delegado=url.pathname.startsWith('/api/permisos-unidad/'),path=delegado?url.pathname.replace('/api/permisos-unidad/','/api/admin/personal/'):url.pathname,method=request.method,u=await session(request,env,!delegado)
 async function alcance(mat){
  assert(mat!==u.matricula&&u.rol==='AREA_PERSONAL'&&u.gestorUnidad,403,'No puedes modificar esta cuenta.')
  const actor=await cuenta(u.matricula)
  assert(actor?.raw.activo===true&&actor.raw.rol==='AREA_PERSONAL'&&actor.raw.gestorUnidad===u.gestorUnidad,403,'La delegación ya no está vigente.')
  const unidad=await run(env,`SELECT s.nombre FROM unidades_servicio s
   JOIN personal_unidades a ON a.unidad=s.clave AND a.matricula=?
   JOIN personal_unidades b ON b.unidad=s.clave AND b.matricula=?
   JOIN personas p ON p.matricula=a.matricula AND p.corte=(SELECT value FROM settings WHERE key='active')
   WHERE s.activo=1 AND s.clave=?`,u.matricula,mat,u.gestorUnidad).first()
  assert(unidad,403,'Solo puedes asignar permisos al personal de tu unidad.')
  return unidad.nombre
 }
 if(delegado)assert(/^\/api\/permisos-unidad\/[A-Za-z0-9_-]{1,40}(\/accesos)?$/.test(url.pathname)&&!path.endsWith('/catalogo'),403,'Solo se permite asignar módulos operativos.')

 if(path==='/api/admin/personal/catalogo'&&method==='GET')return json({modulos:MODULOS,roles:['TRABAJADOR','JEFE_SERVICIO','AREA_PERSONAL','FUERZA_TRABAJO','ADMIN']});
 const match=path.match(/^\/api\/admin\/personal\/([A-Za-z0-9._-]{1,80})(?:\/(accesos|reiniciar-password))?$/);assert(match,404,'Ruta no encontrada.');const mat=match[1],action=match[2],unidad=delegado?await alcance(mat):null,cut=await current(env),row=await run(env,'SELECT json FROM personas WHERE corte=? AND matricula=?',cut.id,mat).first();assert(row,404,'La matrícula no existe en el padrón activo.');const person=JSON.parse(row.json);
 let c;try{c=await cuenta(mat);}catch(e){assert(false,503,e.message);}if(delegado){
  assert(c?.raw.activo===true&&c.version&&!c.raw.gestorUnidad&&['TRABAJADOR','JEFE_SERVICIO','AREA_PERSONAL','FUERZA_TRABAJO'].includes(c.raw.rol)&&!(c.raw.accesos||[]).some(id=>id.startsWith('administracion.')||id==='draft.admin'),403,'Cuenta protegida o inactiva. Consulta a Administración.')
  if(!action&&method==='GET'){
   const a=accesosCuenta(c.raw)
   return json({matricula:mat,nombre:displayName(person.nombre),unidad,version:c.version,accesos:a.accesosDefinidos?a.accesos:MODULOS.flatMap(m=>m.hijos).filter(x=>operativos.includes(x.id)&&c.raw.permisos?.includes(x.heredado)&&puedeOtorgar(c.raw.rol,x.id)).map(x=>x.id)})
  }
  assert(action==='accesos'&&method==='POST',405,'Acción no permitida.')
 }
 const contact=delegado?null:await run(env,'SELECT * FROM contactos WHERE matricula=?',mat).first();
 const safe=()=>({matricula:mat,nombre:displayName(person.nombre),quincena:cut.quincena,existe:!!c,version:c?.version,rol:String(c?.raw.rol||'TRABAJADOR').toUpperCase().replace(/^ADMINISTRADOR$/,'ADMIN'),activo:c?.raw.activo===true,primerAcceso:c?.raw.primerAcceso!==false,accesosDefinidos:esAdmin(c?.raw)||accesosCuenta(c?.raw).accesosDefinidos,accesos:esAdmin(c?.raw)?ACCESOS:accesosCuenta(c?.raw).accesos,permisos:Array.isArray(c?.raw.permisos)?c.raw.permisos:[],correos:['institucional','personal'].filter(k=>contact?.[k]).map(k=>({tipo:k,correo:mask(contact[k]),verificado:!!contact[k+'_verificado']}))});
 if(!action&&method==='GET')return json(safe());assert(method==='POST',405,'Método no permitido.');const d=await body(request,18000);assert(/^[a-f0-9-]{36}$/.test(d.request_key||''),400,'Falta el identificador de la operación.');if(delegado){
  assert(Object.keys(d).every(k=>['request_key','version','accesos'].includes(k))&&Array.isArray(d.accesos)&&d.accesos.every(id=>operativos.includes(id)),403,'Solo se permiten módulos operativos.')
  d.rol=[c.raw.rol,'JEFE_SERVICIO','AREA_PERSONAL'].find(rol=>d.accesos.every(id=>puedeOtorgar(rol,id)))
  d.activo=true
 }
 const fingerprint=await sha(JSON.stringify(action==='accesos'?{mat,action,rol:d.rol,activo:d.activo,accesos:[...new Set(Array.isArray(d.accesos)?d.accesos:[])].sort(),version:d.version||null}:{mat,action}));const previous=await run(env,'SELECT * FROM admin_personal_operaciones WHERE id=?',d.request_key).first();if(previous){assert(previous.actor===u.matricula&&previous.matricula===mat&&previous.tipo===action&&previous.huella===fingerprint,409,'La operación pertenece a otra solicitud.');if(previous.resultado)return json(JSON.parse(previous.resultado));}
 if(action==='accesos'){
  assert(['TRABAJADOR','JEFE_SERVICIO','AREA_PERSONAL','FUERZA_TRABAJO','ADMIN'].includes(d.rol)&&typeof d.activo==='boolean'&&Array.isArray(d.accesos)&&d.accesos.every(x=>ACCESOS.includes(x)&&puedeOtorgar(d.rol,x)),400,'Revisa rol, acceso y módulos seleccionados.');assert(mat!==u.matricula||d.rol==='ADMIN'&&d.activo,400,'Tu cuenta debe conservar su acceso de administrador.');
  assert((d.version||null)===(c?.version||null)||c?.raw.adminAccesosId===d.request_key,409,'La cuenta cambió. Vuelve a abrir sus permisos.');
 }else {assert(action==='reiniciar-password',404,'Acción no encontrada.');assert(c&&c.raw.activo===true,400,'Primero habilita la cuenta desde sus permisos.');assert(mat!==u.matricula,400,'Cambia tu propia contraseña desde tu perfil.');}
 await run(env,'INSERT INTO admin_personal_operaciones(id,matricula,actor,tipo,fecha,huella) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',d.request_key,mat,u.matricula,action,new Date().toISOString(),fingerprint).run();
 const already=action==='accesos'?c?.raw.adminAccesosId===d.request_key:c?.raw.adminResetId===d.request_key;
 if(action==='reiniciar-password'&&previous&&!already&&c?.raw.adminResetAt)assert(c.raw.adminResetAt<previous.fecha,409,'Ya se efectuó un restablecimiento más reciente. Actualiza la cuenta.');
 if(delegado)await alcance(mat)
 if(!already){const fields=action==='accesos'?{rol:d.rol,activo:d.activo,accesosVersion:VERSION_ACCESOS_TRABAJADOR,accesosDefinidos:true,accesos:d.rol==='ADMIN'?ACCESOS:[...new Set(d.accesos)],permisos:d.rol==='ADMIN'?['solicitudes','contrato','cuadros','pases','licencias','recepciones','plantilla','admin','plazas','vacantes','usuarios','roles','herramientas','bandeja']:permisosHeredados(d.accesos),adminAccesosId:d.request_key}:{password:mat,primerAcceso:true,adminResetId:d.request_key,adminResetAt:new Date().toISOString()};
  if(!c)Object.assign(fields,{nombre:person.nombre,password:mat,primerAcceso:true});
  const query=new URLSearchParams();for(const k of Object.keys(fields))query.append('updateMask.fieldPaths',k);if(c?.version)query.set('currentDocument.updateTime',c.version);else query.set('currentDocument.exists','false');
  let r;try{r=await fetch(BASE+encodeURIComponent(mat)+'?'+query,{method:'PATCH',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,encode(v)]))})});}catch{assert(false,503,'No se confirmó la operación. Reintenta con el mismo botón.');}assert(![409,412].includes(r.status),409,'La cuenta cambió. Actualiza sus datos.');assert(r.ok,503,'No se pudo actualizar la cuenta. Reintenta.');
 }
 const verified=['institucional','personal'].filter(k=>contact?.[k]&&contact[k+'_verificado']),result={ok:true,matricula:mat,accion:action,correo:action==='reiniciar-password'?(verified.length?(emailReady(env)?'EN_COLA':'PENDIENTE_SERVICIO'):'SIN_CORREO_VERIFICADO'):null};
 const steps=[run(env,"DELETE FROM sessions WHERE json_extract(usuario,'$.matricula')=?",mat),...(action==='reiniciar-password'?[run(env,"INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",'reset-limite:'+mat,String(Math.floor(Date.now()/1000)))]:[]),run(env,'UPDATE admin_personal_operaciones SET resultado=? WHERE id=?',JSON.stringify(result),d.request_key),run(env,'INSERT INTO audit(id,corte,accion,usuario,fecha) VALUES(?,?,?,?,?)',d.request_key,cut.id,action==='accesos'?'ACTUALIZAR_ACCESOS':'REINICIAR_PASSWORD',u.matricula,new Date().toISOString())];
 if(action==='reiniciar-password')steps.push(avisoSQL(env,{key:'RESET:'+d.request_key,matricula:mat,titulo:'Tu contraseña de SICIP fue restablecida',mensaje:'Administración restableció tu contraseña. Ingresa a SICIP con tu matrícula en el campo de matrícula y también como contraseña. Al entrar, cambia tu contraseña. Si no esperabas este cambio, contacta al Departamento de Personal.',url:'/'}));
 await env.DB.batch(steps);return json(result);
}
