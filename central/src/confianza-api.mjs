import {lugarDocumento,lugarPlaza} from './lugar-documento.mjs'
import {tablas} from './herramientas-domain.mjs';
function mensual(clave){
 const rows=tablas.nivelacion.filas.filter(r=>clave&&String(r.puesto)===String(clave));
 return rows.length===1?(rows[0].valores.sueldo*2).toFixed(2):'';
}
import {puede} from './accesos.mjs';
import {jornadaPersonal} from './personal-jornadas.mjs';
import {hoyLocal} from './inicio-domain.mjs';

export async function confianzaAPI(request,env,{session,account,cleanUser,body,current,run,json,assert}){
 const ses=await session(request,env),raw=await account(ses.matricula),u=cleanUser(raw||{},ses.matricula);
 assert(raw?.activo===true&&['ADMIN','ADMINISTRADOR','AREA_PERSONAL','FUERZA_TRABAJO'].includes(u.rol)&&puede(u,'personal.confianza'),403,'Sin permiso de Confianza B.');
 const url=new URL(request.url),q=url.searchParams,path=url.pathname.slice('/api/confianza/'.length);
 const sql=(s,...v)=>run(env,s,...v),all=async(...a)=>(await sql(...a).all()).results;
 const decode=r=>({...r,datos:JSON.parse(r.datos)});
 // Los primeros seis caracteres identifican la unidad. Su registro 0000
 // aporta el nombre completo incluso para plazas vacantes y sin titular.
 async function unidades(corte){
  const rows=await all(`WITH base AS (
   SELECT substr(departamento,1,6) clave,
    CASE WHEN substr(departamento,7)='0000' THEN nullif(trim(json_extract(json,'$.departamento_nombre')),'') END raiz,
    nullif(trim(json_extract(json,'$.jefatura')),'') jefatura
   FROM plazas WHERE corte=? AND length(departamento)=10
  ) SELECT clave,count(*) plazas,
    CASE WHEN count(distinct raiz)=1 THEN max(raiz)
         WHEN count(raiz)=0 AND count(distinct jefatura)=1 THEN max(jefatura) END origen
    FROM base GROUP BY clave ORDER BY clave`,corte);
  const ajustes=new Map((await all("SELECT key,value FROM settings WHERE key GLOB 'confianza.unidad.*'")).map(r=>[r.key,JSON.parse(r.value)]));
  return new Map(rows.map(row=>{
   const ajuste=ajustes.get('confianza.unidad.'+row.clave);
   const base=(row.origen||'').replace(/ C\/MF 0?(\d+)$/i,' MF $1').replace(/(MEDICINA FAMILIAR) 0(\d)$/i,'$1 $2');
   return [row.clave,{...row,base,nombre:ajuste?.nombre||base,version:ajuste?.version||0}];
  }));
 }
 if(path==='unidades'){
  assert(['ADMIN','ADMINISTRADOR'].includes(u.rol),403,'Sólo Administración puede modificar el catálogo.');
  const c=await current(env),map=await unidades(c.id);
  if(request.method==='GET')return json({corte:c.id,quincena:c.quincena,unidades:[...map.values()]});
  assert(request.method==='POST',405,'Acción inválida.');
  const d=await body(request,2048),row=map.get(d.clave);
  const error='La unidad o el corte cambió. Actualiza el catálogo.';
  assert(row&&d.corte===c.id&&d.version===row.version,409,error);
  const nombre=typeof d.nombre==='string'?d.nombre.trim().replace(/\s+/g,' '):'';
  assert(nombre&&nombre.length<=160,400,'Indica el nombre de la unidad en un máximo de 160 caracteres.');
  const ajuste={nombre:nombre===row.base?'':nombre,version:row.version+1,operador:u.matricula,fecha:new Date().toISOString()};
  const result=await sql(`INSERT INTO settings(key,value) VALUES(?,?)
   ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE json_extract(settings.value,'$.version')=?`,
   'confianza.unidad.'+row.clave,JSON.stringify(ajuste),row.version).run();
  assert(result.meta.changes===1,409,error);
  return json({...row,nombre,version:ajuste.version});
 }
 const claveFirmas='confianza_b_firmas';
 const leerFirmas=async()=>{
  const row=await sql('SELECT value FROM settings WHERE key=?',claveFirmas).first();
  return row?JSON.parse(row.value):{
   firma:'DR. JUAN GILBERTO PÉREZ SOLTERO',
   desarrollo:'MTRA. ARIADNA FABIOLA FERNANDEZ MEZA',
   version:0
  };
 };
 if(path==='firmas'){
  assert(['ADMIN','ADMINISTRADOR'].includes(u.rol),403,'Sólo Administración puede cambiar las firmas compartidas.');
  if(request.method==='GET')return json(await leerFirmas());
  assert(request.method==='POST',405,'Acción inválida.');
  const d=await body(request,2048);
  const nombres={};
  for(const k of ['firma','desarrollo']){
   const nombre=typeof d[k]==='string'?d[k].trim().replace(/\s+/g,' '):'';
   assert(nombre&&nombre.length<=100,400,'Indica ambos nombres con un máximo de 100 caracteres.');
   nombres[k]=nombre;
  }
  const actual=await leerFirmas();
  const error='Las firmas cambiaron en otro equipo. Vuelve a abrir los ajustes.';
  assert(actual.version===d.version,409,error);
  const nuevo={...nombres,version:actual.version+1,operador:u.matricula,fecha:new Date().toISOString()};
  const result=await sql(`INSERT INTO settings(key,value) VALUES(?,?)
   ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE json_extract(settings.value,'$.version')=?`,
   claveFirmas,JSON.stringify(nuevo),actual.version).run();
  assert(result.meta.changes===1,409,error);
  return json(nuevo);
 }
 if(request.method==='GET'){
  if(path==='historial')return json((await all('SELECT * FROM confianza_b WHERE eliminado=0 ORDER BY actualizado DESC')).map(decode));
  if(path==='impresiones')return json((await all("SELECT e.*,b.id numero FROM confianza_eventos e JOIN confianza_b b ON b.uuid=e.registro WHERE accion IN ('CB14','CB15') ORDER BY fecha DESC")).map(decode));
  const c=await current(env),m=(q.get('m')||'').trim(),p=(q.get('p')||'').trim().replace(/^0+(?=\d)/,'');
  if(path==='plazas'){
   assert(/^\d{1,15}$/.test(p),400,'Escribe el número de plaza.');
   const map=await unidades(c.id);
   const rows=await all("SELECT plaza,substr(departamento,1,6) clave,json_extract(json,'$.categoria') categoria FROM plazas WHERE corte=? AND plaza LIKE ? ORDER BY length(plaza),plaza LIMIT 15",c.id,p+'%');
   return json(rows.map(r=>({...r,unidad:map.get(r.clave)?.nombre||'Unidad por confirmar'})));
  }
  assert(path==='datos',404,'Ruta inválida.');
  const get=async(s,...v)=>JSON.parse((await sql(s,...v).first())?.json||'null');
  const persona=id=>get('SELECT json FROM personas WHERE corte=? AND matricula=?',c.id,id);
  const a=await persona(m),z=await get('SELECT json FROM plazas WHERE corte=? AND plaza=?',c.id,p);
  assert(a,404,'No se encontró la matrícula en la quincena '+c.quincena+'. Selecciona al trabajador por nombre.');
  assert(z,404,'No se encontró la plaza en la quincena '+c.quincena+'. Verifica el número de destino.');
  const origen=(await all('SELECT json FROM plazas WHERE corte=? AND ocupante=?',c.id,m)).map(x=>JSON.parse(x.json));
  const o=origen.length===1?origen[0]:{},t=z.titular_matricula?await persona(z.titular_matricula):null;
  const conv=JSON.parse((await sql('SELECT payload FROM convocatorias WHERE plaza=? ORDER BY inicio DESC LIMIT 1',p).first())?.payload||'null');
  const j=z.ocupante_matricula?await jornadaPersonal(env,run,z.ocupante_matricula,c.id,p):null;
  const sueldo=mensual(z.puesto),sueldoOrigen=mensual(o.puesto||a.puesto_padron);
  const nombre=v=>String(v||'').replaceAll('/',' ').trim();
  const claveUnidad=String(z.departamento||"").slice(0,6),unidad=(await unidades(c.id)).get(claveUnidad)?.nombre||"";
  const {firma,desarrollo}=await leerFirmas();
  return json({aviso:[!unidad?"Confirma la unidad de servicio de la plaza.":"",sueldo||sueldoOrigen?'Confirma los sueldos sugeridos del tabulador 2026–2027 (dos quincenas).':'',z.ocupante_matricula?'La plaza tiene ocupante. Verifica la autorización.':'',origen.length>1?'Varias plazas de origen. Confirma la procedencia.':'',conv?'Revisa la convocatoria sugerida y su vigencia.':''].filter(Boolean).join(' '),
   datos:{firma,desarrollo,sueldo,sueldoOrigen,corte:c.quincena,matricula:m,plaza:p,nombre:nombre(a.nombre),rfc:a.privado?.rfc,curp:a.privado?.curp,nss:a.privado?.nss,
   fecha:hoyLocal(),unidad,claveUnidad,departamento:z.departamento,descripcion:z.departamento_nombre,clave:z.puesto,categoria:z.categoria,marca:z.marca_ocupacion_codigo,area:z.area_responsabilidad,turno:z.turno_codigo,horario:z.horario,claveHorario:z.horario_codigo,
   descanso:j?.plaza===p?j.payload.descansos.map(i=>['Lu','Ma','Mi','Ju','Vi','Sá','Do'][i]).join(' '):'',
   titular:z.titular_matricula,nombreTitular:nombre(t?.nombre||z.nombre_titular_origen),
   convocatoria:conv?.id,emision:conv?.emision,puesto:conv?[conv.clave_puesto,conv.puesto].join(' '):'',
   origen:o.departamento_nombre||a.departamento_nombre_padron,departamentoOrigen:o.departamento||a.departamento_padron,ip:o.adscripcion_ip,
   claveOrigen:o.puesto||a.puesto_padron,categoriaOrigen:o.categoria||a.categoria_padron,plazaOrigen:o.plaza_id,especialidad:o.area_responsabilidad,especialidadNombre:o.area_responsabilidad_nombre,
   procedencia:Number(a.tipo_contratacion_codigo)===2?'Base':'',ooad:'BAJA CALIFORNIA SUR',lugar:await lugarDocumento(sql,m)||lugarPlaza(z.localidad)}});
 }
 assert(request.method==='POST'&&['guardar','eliminar','CB14','CB15'].includes(path),405,'Acción inválida.');
 const d=await body(request,32000),id=d.uuid,now=new Date().toISOString(),actor=[u.matricula,u.nombre].filter(Boolean).join(' · ');
 assert(/^[a-f0-9-]{36}$/.test(id),400,'Identificador inválido.');
 const find=()=>sql('SELECT * FROM confianza_b WHERE uuid=? AND eliminado=0',id).first();
 const old=await find();
 assert(old?d.version===old.version:!d.version&&path==='guardar',409,'El registro cambió. Vuelve a abrirlo.');
 let change;
 if(path==='guardar'){
  const v=d.datos;
  assert(!v?.procedencia||['Interina','Definitiva','Base','Otra'].includes(v.procedencia),400,'Revisa la contratación de origen. Para Confianza B selecciona Interina o Definitiva.');
  assert(v?.nombre&&v.categoria&&v.unidad&&v.inicio&&['INTERINO','DEFINITIVO'].includes(v.tipo),400,'Completa nombre, categoría, unidad, inicio y tipo.');
  if(!old){
   const c=await current(env);
   assert(v.corte===c.quincena&&await sql('SELECT 1 FROM personas a JOIN plazas z ON a.corte=z.corte WHERE a.corte=? AND a.matricula=? AND z.plaza=?',c.id,v.matricula,v.plaza).first(),409,'Vuelve a consultar matrícula y plaza.');
  }else for(const k of ['matricula','plaza','corte'])assert(v[k]===JSON.parse(old.datos)[k],400,'La identidad del registro cambió.');
  change=old?sql('UPDATE confianza_b SET datos=?,version=version+1,operador=?,actualizado=? WHERE uuid=? AND version=? AND eliminado=0',JSON.stringify(v),actor,now,id,d.version):sql('INSERT OR IGNORE INTO confianza_b(uuid,datos,version,operador,actualizado) VALUES(?,?,1,?,?)',id,JSON.stringify(v),actor,now);
 }else if(path==='eliminar')change=sql('UPDATE confianza_b SET eliminado=1,version=version+1 WHERE uuid=? AND version=? AND eliminado=0',id,d.version);
 const event=sql('INSERT INTO confianza_eventos SELECT ?,uuid,version,?,?,?,datos FROM confianza_b WHERE uuid=? AND '+(change?'changes()=1':'version=? AND eliminado=0'),crypto.randomUUID(),path,actor,now,id,...(change?[]:[d.version]));
 const result=await env.DB.batch(change?[change,event]:[event]);
 assert(result.at(-1).meta.changes===1,409,'El registro cambió. Actualiza la relación.');
 return json(path==='guardar'?decode(await find()):{ok:true});
}
