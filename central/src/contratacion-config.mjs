import {especiales} from './especiales.mjs'
import {nombresPrograma} from './programas-unidades.mjs'
import {gastosUnidad} from './cobertura-gastos.mjs'
import {tarifaHora} from './cobertura-costos.mjs';
export function quincenaDe(fecha){if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha||''))return '';const t=new Date(fecha+'T12:00:00Z');if(!Number.isFinite(+t)||t.toISOString().slice(0,10)!==fecha)return '';return fecha.slice(0,4)+String(t.getUTCMonth()*2+(t.getUTCDate()<=15?1:2)).padStart(3,'0');}
export async function configAPI(request,env,h,user){
 const {run,json,assert,body,session}=h,url=new URL(request.url),path=url.pathname,method=request.method;
 const admin=async()=>session(request,env,true),q=url.searchParams.get('quincena'),validQ=q=>/^\d{4}0(?:0[1-9]|1\d|2[0-4])$/.test(q||'');
 if(path==='/api/contratacion/cortes'){
 const rows=(await run(env,"SELECT id,quincena,source_name,created_at,expected FROM cortes WHERE status='VALIDADO' ORDER BY created_at DESC").all()).results;return json(rows.map(r=>({...r,counts:JSON.parse(r.expected).counts,expected:undefined})));
 }
 if(path==='/api/contratacion/firmantes'&&method==='GET'){const row=await run(env,'SELECT jefe,dependencia FROM cobertura_firmantes WHERE owner=? AND trabajador=?',user.matricula,url.searchParams.get('trabajador')||'').first();return json(row||{jefe:'',dependencia:''});}

 if(path==='/api/contratacion/jornadas'&&method==='GET'){
 const rows=(await run(env,`SELECT j.*,COALESCE((SELECT SUM(centavos) FROM cobertura_reservas WHERE jornada=j.id),0) reservado_programa,p.centavos presupuesto_unidad,p.version presupuesto_version,COALESCE((SELECT SUM(r.centavos) FROM cobertura_reservas r JOIN cobertura_jornadas k ON r.jornada=k.id WHERE k.quincena=j.quincena AND k.unidad=j.unidad),0) reservado FROM cobertura_jornadas j LEFT JOIN cobertura_presupuestos p ON p.quincena=j.quincena AND p.unidad=j.unidad WHERE (? IS NULL OR j.quincena=?) ORDER BY j.quincena DESC,j.nombre`,q,q).all()).results;const {programas={}}=JSON.parse((await run(env,"SELECT value FROM settings WHERE key='cobertura_reglas'").first())?.value||'{}');const especial=JSON.parse((await run(env,"SELECT value FROM settings WHERE key='programas_especiales_2027'").first())?.value||'{"programas":[]}')
 const nombreUnidad=q?await nombresPrograma(env,run):u=>u
 return json(rows.filter(r=>!r.id.startsWith('PE27-')).map(r=>{
  const {clave='',centavos}=programas[r.id]||{}
  const separado=Number.isSafeInteger(centavos),saldoUnidad=(r.presupuesto_unidad||0)-r.reservado
  const reglas=programas[r.id]||{}, doc=especial.programas?.find(x=>x.clave===clave)||null
  return {...r,unidad:nombreUnidad(r.unidad),clave,presupuesto_centavos:separado?centavos:r.presupuesto_unidad||0,categorias:JSON.parse(r.categorias),categorias_autorizadas:doc?.categorias_autorizadas||reglas.categorias||[],documento_programa:doc?.nombre||null,
   reservado:separado?r.reservado_programa:r.reservado,disponible:separado?Math.min(saldoUnidad,centavos-r.reservado_programa):saldoUnidad}
 }))

 }
 if(path==='/api/contratacion/programas-especiales'&&method==='GET'){
  const asignadas=await especiales(env,run)
  return json({anio:2027,unidades:[...new Set(asignadas.map(x=>x.unidad))].sort(),asignaciones:asignadas})



 }
 if(path==='/api/contratacion/jornadas'&&method==='POST'){
 const a=await admin(),d=await body(request,20000),id=d.id||crypto.randomUUID();assert(validQ(d.quincena)&&d.unidad?.trim()&&d.nombre?.trim(),400,'Indica quincena, unidad y nombre.');assert(Array.isArray(d.categorias)&&d.categorias.length&&d.categorias.every(c=>typeof c==='string'&&c.trim()&&c.length<=80),400,'Selecciona los códigos de categoría permitidos.');const catConfig=JSON.parse((await run(env,"SELECT value FROM settings WHERE key='programas_especiales_2027'").first())?.value||'{"programas":[]}');const normal=s=>String(s).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();const doc=catConfig.programas?.find(x=>normal(x.nombre)===normal(d.nombre));if(doc?.categorias_autorizadas?.length)assert(d.categorias.every(c=>doc.categorias_autorizadas.includes(c.trim())),`La categoría seleccionada no está autorizada para ${doc.clave} según su lineamiento.`);if(d.categorias.every(k=>tarifaHora(k.trim())))d.tarifa_centavos=Math.round(tarifaHora(d.categorias[0].trim())*100);
 assert(Number.isFinite(d.horas)&&d.horas>0&&d.horas<=24&&Number.isSafeInteger(d.tarifa_centavos)&&d.tarifa_centavos>0&&Number.isSafeInteger(d.presupuesto_centavos)&&d.presupuesto_centavos>=0,400,'Horas, tarifa y presupuesto inválidos.');assert(['BORRADOR','AUTORIZADA','SUSPENDIDA'].includes(d.estado),400,'Estado inválido.');
 const previous=await run(env,'SELECT * FROM cobertura_jornadas WHERE id=?',id).first(),date=new Date().toISOString();if(previous){assert(d.version===previous.version,409,'El catálogo cambió. Recarga.');const n=(await run(env,'SELECT COUNT(*) n FROM cobertura_reservas WHERE jornada=?',id).first()).n;assert(!n,409,'Una jornada con saldo comprometido conserva sus reglas; crea otra autorización para nuevas condiciones.');}
 const pool=await run(env,'SELECT centavos FROM cobertura_presupuestos WHERE quincena=? AND unidad=?',d.quincena,d.unidad.trim()).first();assert(!pool||pool.centavos===d.presupuesto_centavos,409,'La unidad ya tiene presupuesto. Usa el mismo importe o ajústalo en Presupuesto por unidad.');
 const saved=await env.DB.batch([run(env,'INSERT INTO cobertura_presupuestos VALUES(?,?,?,1,?,?) ON CONFLICT(quincena,unidad) DO NOTHING',d.quincena,d.unidad.trim(),d.presupuesto_centavos,a.matricula,date),previous?run(env,'UPDATE cobertura_jornadas SET quincena=?,unidad=?,nombre=?,categorias=?,horas=?,tarifa_centavos=?,presupuesto_centavos=?,estado=?,version=version+1,actualizado_por=?,actualizado_en=? WHERE id=? AND version=?',d.quincena,d.unidad.trim(),d.nombre.trim(),JSON.stringify([...new Set(d.categorias)]),d.horas,d.tarifa_centavos,d.presupuesto_centavos,d.estado,a.matricula,date,id,d.version):run(env,'INSERT INTO cobertura_jornadas VALUES(?,?,?,?,?,?,?,?,?,1,?,?)',id,d.quincena,d.unidad.trim(),d.nombre.trim(),JSON.stringify([...new Set(d.categorias)]),d.horas,d.tarifa_centavos,d.presupuesto_centavos,d.estado,a.matricula,date),run(env,'INSERT INTO cobertura_config_audit SELECT ?,?,?,?,?,? WHERE changes()=1',crypto.randomUUID(),'JORNADA',id,a.matricula,date,JSON.stringify(d))]);assert(saved[1].meta.changes===1,409,'El catálogo cambió.');return json({id});
 }
 if(path==='/api/contratacion/gastos-unidad'&&method==='GET')return json(await gastosUnidad(env,run,user,assert))
 if(path==='/api/contratacion/gastos'&&method==='GET'){
  const administrador=await admin()
  return json((await gastosUnidad(env,run,administrador,assert)).filas)
 }
 if(path==='/api/contratacion/presupuestos'&&method==='GET'){return json((await run(env,'SELECT p.*,COALESCE((SELECT SUM(r.centavos) FROM cobertura_reservas r JOIN cobertura_jornadas j ON j.id=r.jornada WHERE j.quincena=p.quincena AND j.unidad=p.unidad),0) comprometido FROM cobertura_presupuestos p ORDER BY p.quincena DESC,p.unidad').all()).results);}
 if(path==='/api/contratacion/presupuestos'&&method==='POST'){
 const a=await admin(),d=await body(request,5000);assert(validQ(d.quincena)&&d.unidad?.trim()&&Number.isSafeInteger(d.centavos)&&d.centavos>=0,400,'Quincena, unidad o importe inválidos.');const old=await run(env,'SELECT * FROM cobertura_presupuestos WHERE quincena=? AND unidad=?',d.quincena,d.unidad.trim()).first();assert(!old||old.version===d.version,409,'El presupuesto cambió. Recarga antes de guardar.');const date=new Date().toISOString();try{const saved=await env.DB.batch([old?run(env,'UPDATE cobertura_presupuestos SET centavos=?,version=version+1,actor=?,fecha=? WHERE quincena=? AND unidad=? AND version=?',d.centavos,a.matricula,date,d.quincena,d.unidad.trim(),d.version):run(env,'INSERT INTO cobertura_presupuestos VALUES(?,?,?,1,?,?)',d.quincena,d.unidad.trim(),d.centavos,a.matricula,date),run(env,'INSERT INTO cobertura_config_audit SELECT ?,?,?,?,?,? WHERE changes()=1',crypto.randomUUID(),'PRESUPUESTO',d.quincena+':'+d.unidad,a.matricula,date,JSON.stringify(d))]);assert(saved[0].meta.changes===1,409,'El presupuesto cambió.');}catch(error){if(String(error.message).includes('Presupuesto'))assert(false,409,'El importe no puede ser inferior al presupuesto comprometido.');throw error;}return json({ok:true});
 }
 if(path==='/api/contratacion/tabuladores'&&method==='GET'){
 const rows=(await run(env,'SELECT id,quincena,nombre,hash,creado_por,creado_en FROM cobertura_tabuladores WHERE (? IS NULL OR quincena=?) ORDER BY creado_en DESC',q,q).all()).results;return json(rows);
 }
 if(path==='/api/contratacion/tabulador'&&method==='GET'){
 assert(validQ(q),400,'Selecciona una quincena válida.');const row=await run(env,'SELECT * FROM cobertura_tabuladores WHERE quincena=? ORDER BY creado_en DESC,rowid DESC LIMIT 1',q).first();assert(row,404,'No hay tabulador publicado para esta quincena. Administración debe cargarlo.');return json({...row,datos:JSON.parse(row.datos)});
 }
 if(path==='/api/contratacion/tabuladores'&&method==='POST'){
 const a=await admin(),d=await body(request,3000000);assert(validQ(d.quincena)&&typeof d.nombre==='string'&&d.nombre.trim(),400,'Indica quincena y nombre del tabulador.');const rows=Array.isArray(d.datos)?d.datos:Object.values(d.datos||{});assert(rows.length>0&&rows.length<=10000,400,'Tabulador vacío o demasiado grande.');const codes=new Set();for(const r of rows){assert(r&&typeof r.puesto==='string'&&r.puesto.trim()&&!codes.has(r.puesto),400,'Puestos vacíos o duplicados.');r.puesto=r.puesto.trim();assert(!codes.has(r.puesto),400,'Puestos duplicados.');codes.add(r.puesto);for(const [k,v]of Object.entries(r))if(['sueldo','sueldo_nuevo','sueldo_anterior','te_hora','suplente','qnal','diario','smi','sqi','antiguedad_base','jd_gu_te','gu_te','c032_c033','smi_nomina'].includes(k)||/^c\d+$/.test(k))assert(typeof v==='number'&&Number.isFinite(v)&&v>=0,400,'Concepto salarial inválido: '+k);}
 const data=JSON.stringify(rows),bytes=new TextEncoder().encode(data),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join(''),id=crypto.randomUUID(),date=new Date().toISOString();await env.DB.batch([run(env,'INSERT INTO cobertura_tabuladores VALUES(?,?,?,?,?,?,?)',id,d.quincena,d.nombre.trim(),data,hash,a.matricula,date),run(env,'INSERT INTO cobertura_config_audit VALUES(?,?,?,?,?,?)',crypto.randomUUID(),'TABULADOR',id,a.matricula,date,JSON.stringify({quincena:d.quincena,hash,puestos:rows.length}))]);return json({id,hash,puestos:rows.length},201);
 }
 return null;
}
