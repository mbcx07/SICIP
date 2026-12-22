import {calendarioLaboral} from './vacaciones-2027.mjs';
const STAFF=new Set(['ADMIN','ADMINISTRADOR','AREA_PERSONAL','FUERZA_TRABAJO','JEFE_SERVICIO']);
export async function jornadaPersonal(env,run,matricula,corte=null,plaza=""){const r=await run(env,'SELECT * FROM personal_jornadas WHERE matricula=?',matricula).first();if(r)return {...r,payload:JSON.parse(r.payload)};
 return jornadaPersonalPorPlaza(env,run,matricula,corte,plaza)
}
export async function jornadaPersonalPorPlaza(env,run,matricula,corte,plaza){
 const matches=(await run(env,`SELECT d.*,p.json,c.quincena FROM descansos_corte d
 JOIN plazas p ON p.corte=d.corte AND p.plaza=d.plaza AND p.ocupante=d.matricula
 JOIN cortes c ON c.id=d.corte WHERE d.corte=COALESCE(?,(SELECT value FROM settings WHERE key='active'))
 AND d.matricula=? AND (?='' OR d.plaza=?) LIMIT 2`,corte,matricula,plaza,plaza).all()).results;
 if(matches.length>1)return null;
 if(matches.length){
  const {json,ciclo,quincena,plaza}=matches[0],z=JSON.parse(json),turno_codigo=String(Number(z.turno_codigo));
  const descansos=Array.from(ciclo, (x,i)=>x==='0'?i:-1).filter(i=>i>=0);
  const payload={ciclo,descansos,ancla:'2027-01-04',turno_codigo};
  if(['1','2'].includes(turno_codigo))payload.patron='SEMANAL';
  if(turno_codigo==='3'&&descansos.length===4)payload.patron='NOCTURNO_3';
  if(turno_codigo==='5'&&ciclo.endsWith('11')&&descansos.length===4){payload.patron='MIXTO';payload.guardia_dia=String(ciclo.indexOf('1'));}
  if(turno_codigo==='5'&&ciclo==='0000011')payload.patron='ACUMULADA_SD';
  const horas=String(z.horario).match(/(\d{1,2})[.:](\d{2}).*?(\d{1,2})[.:](\d{2})/);
  if(horas)for(const [k,i] of [['hora_inicio',1],['hora_fin',3]])payload[k]=horas[i].padStart(2,'0')+':'+horas[i+1];
  return {matricula,payload,plaza,version:0,fuente:'CTROL ASIST',quincena};
 }
 const old=await run(env,`SELECT r.payload,r.creator,r.updated_at,p.snapshot FROM vacaciones_registros r JOIN vacaciones_periodos p ON p.id=r.periodo WHERE r.matricula=? AND json_extract(r.payload,'$.calendario_confirmado')=1 AND r.estado NOT IN ('CANCELADA','SUSTITUIDA') ORDER BY r.updated_at DESC,r.id DESC LIMIT 1`,matricula).first();if(!old)return null;try{const d=JSON.parse(old.payload),p=JSON.parse(old.snapshot),payload=normalizarJornada({...d,turno_codigo:String(Number(d.turno_codigo||p.turno||''))});return {matricula,payload,version:0,actor:old.creator,fecha:old.updated_at,fuente:'PROGRAMACION_ANTERIOR'};}catch{return null;}}

export function normalizarJornada(d){
 const keys=['turno_codigo','patron','ciclo','ancla','hora_inicio','hora_fin','descanso_fijo','turnos_ciclo','ciclo_dias','festivos_adicionales'],p=Object.fromEntries(keys.filter(k=>d[k]!=null).map(k=>[k,d[k]]));
 if(!/^[01]{1,28}$/.test(p.ciclo||'')||!p.ciclo.includes('1')||!/^\d{4}-\d{2}-\d{2}$/.test(p.ancla||'')||!Number.isFinite(Date.parse(p.ancla)))throw Error('Confirma el ciclo de trabajo y su fecha de referencia.');
 if(!/^[1-5]$/.test(String(p.turno_codigo))||!['SEMANAL','NOCTURNO_3','ACUMULADA_SD','MIXTO'].includes(p.patron)||!['hora_inicio','hora_fin'].every(k=>/^([01]\d|2[0-3]):[0-5]\d$/.test(p[k]||'')))throw Error('Confirma turno, jornada y horario.');
 if(p.patron!=='MIXTO'){delete p.turnos_ciclo;delete p.ciclo_dias;}calendarioLaboral({...p,inicio:p.ancla,calendario_confirmado:true});p.descansos=Array.from({length:7},(_,i)=>i).filter(i=>{const n=((Math.round((Date.parse('2027-01-04')-Date.parse(p.ancla))/86400000)+i)%p.ciclo.length+p.ciclo.length)%p.ciclo.length;return p.ciclo[n]==='0';});return p;
}
export function guardarJornadaSQL(env,run,matricula,payload,version,actor,fuente){const token=crypto.randomUUID(),date=new Date().toISOString();return [
 run(env,`INSERT INTO personal_jornadas(matricula,payload,version,actor,fecha) SELECT ?,?,1,?,? WHERE ?=0 OR EXISTS(SELECT 1 FROM personal_jornadas WHERE matricula=? AND version=?) ON CONFLICT(matricula) DO UPDATE SET payload=excluded.payload,version=personal_jornadas.version+1,actor=excluded.actor,fecha=excluded.fecha WHERE personal_jornadas.version=?`,matricula,JSON.stringify(payload),actor,date,version,matricula,version,version),
 run(env,'INSERT INTO personal_jornada_audit SELECT ?,?,?,?,? WHERE changes()=1',token,matricula,actor,date,JSON.stringify({fuente,payload})),
 run(env,'INSERT INTO personal_jornada_guard VALUES(?,CASE WHEN EXISTS(SELECT 1 FROM personal_jornada_audit WHERE id=?) THEN 1 ELSE 0 END)',token,token),run(env,'DELETE FROM personal_jornada_guard WHERE id=?',token)];}
export async function personalJornadasAPI(request,env,h){const {session,account,cleanUser,body,current,run,json,assert}=h,url=new URL(request.url);let u=await session(request,env);if(request.method==='PUT'){const raw=await account(u.matricula);assert(raw?.activo===true,403,'Cuenta inactiva.');u=cleanUser(raw,u.matricula);assert(['ADMIN','ADMINISTRADOR'].includes(u.rol),403,'Sólo Administración edita la jornada compartida.');}
 const d=request.method==='PUT'?await body(request,16000):null,mat=String(d?.matricula||url.searchParams.get('matricula')||'');assert(/^[A-Za-z0-9._-]{1,80}$/.test(mat),400,'Indica una matrícula.');assert(STAFF.has(u.rol)||u.matricula===mat,403,'No puedes consultar esta jornada.');const c=await current(env,request.method==="GET"&&url.searchParams.get("corte")||undefined);assert(await run(env,'SELECT matricula FROM personas WHERE corte=? AND matricula=?',c.id,mat).first(),404,'Trabajador no encontrado.');
 if(request.method==='GET')return json(await jornadaPersonal(env,run,mat,c.id,url.searchParams.get("plaza")||""));assert(request.method==='PUT',405,'Método no permitido.');let p;try{p=normalizarJornada(d.payload);}catch(e){assert(false,400,e.message);}assert(Number.isInteger(d.version)&&d.version>=0,400,'Actualiza la versión de la jornada.');try{await env.DB.batch(guardarJornadaSQL(env,run,mat,p,d.version,u.matricula,'ADMINISTRACION'));}catch(e){assert(false,409,'La jornada cambió. Vuelve a consultarla antes de guardar.');}return json(await jornadaPersonal(env,run,mat));}
