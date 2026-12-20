import {validarTxt,validarPadron} from './txt-reglas.mjs'
import {puede,esAdmin} from './accesos.mjs'
import {jornadaPersonal} from './personal-jornadas.mjs'
import catalogo from './txt-catalogo.json' with {type:'json'}
import {displayName} from './domain.mjs'

const ultimo=162748
const claves='FOLIO ELABORA HELABORA NOMTITULAR MATTITULAR ADSCTITULAR CATITULAR TURNTITULAR JORNTITULAR HORTITULAR DESCTITULAR NOMSUST MATSUST ADSSUST CATSUST TURNSUST JORNSUST HORSUST DESCSUST DIATXT ESTATUS MOTIVOTXT JUSTIFICA'.split(' ')
export async function txtAPI(request,env,{session,account,cleanUser,run,assert,body,json}){
 let user=await session(request,env)
 const mat=user.matricula,admin=esAdmin(user),url=new URL(request.url)
 if(request.method!=='GET'){
  const a=await account(mat)
  assert(a?.activo===true,403,'Cuenta inactiva.')
  user=cleanUser(a,mat)
 }
 assert(esAdmin(user)||(['AREA_PERSONAL','FUERZA_TRABAJO'].includes(user.rol)&&puede(user,'personal.txt')),403,'Se requiere permiso de TXT Administrativo.')
 const db=(q,...p)=>run(env,q,...p)
 const select=`SELECT t.id,t.emisor,t.datos,t.fecha,t.cancelacion,t.registrado,d.fecha recibido FROM txt_administrativo t LEFT JOIN documentos_recibidos d ON d.folio='TXT-'||t.id WHERE (?=1 OR t.emisor=?)`
 const args=[esAdmin(user)?1:0,mat]
 const formato=r=>({...JSON.parse(r.datos),emisor:r.emisor,registrado:r.registrado,FOLIO:r.id,ELABORA:r.fecha,ESTATUS:r.cancelacion,recibido:r.recibido})
 async function persona(id){
  assert(typeof id==='string'&&id.length>0,400,'Selecciona a ambos trabajadores.')
  const r=await db("SELECT json,corte FROM personas WHERE matricula=? AND corte=(SELECT value FROM settings WHERE key='active')",id).first()
  assert(r,404,'Trabajador fuera del padrón vigente.')
  const p=JSON.parse(r.json)
  const z=await db('SELECT departamento,json,plaza FROM plazas WHERE corte=? AND ocupante=? ORDER BY plaza LIMIT 1',r.corte,id).first()
  const jornada=await jornadaPersonal(env,run,id,r.corte,z?.plaza||'')
  const plaza=JSON.parse(z?.json||'{}'),dias=jornada?.payload?.descansos?.map(n=>(n+1)%7)
  const turno=({1:'MATUTINO',2:'VESPERTINO',3:'NOCTURNO',5:'JORNADA ACUMULADA'})[Number(plaza.turno_codigo)]
  const ciclo=({2:'O',4:'D',5:'F'})[dias?.length]
  return {turno,ciclo,dias,ingreso:p.fecha_ingreso,corte:r.corte,activo:Number(p.status_codigo)===1,tc:Number(p.tipo_contratacion_codigo||p.tipo_contratacion_clave),nombre:displayName(p.nombre),categoria:String(p.categoria_padron||plaza.categoria||p.puesto_padron||'').trim(),adscripcion:z?.departamento||p.departamento_padron||p.departamento||'',descanso:jornada?.payload?.descansos?.map(n=>['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'][n]).join(' y ')||''}
 }
 if(request.method==='GET'){
  if(url.searchParams.has('evidencia')){
   const r=await db('SELECT evidencia FROM txt_administrativo WHERE id=? AND (?=1 OR emisor=?)',Number(url.searchParams.get('evidencia')),...args).first()
   assert(r,404,'No se encontró la evidencia.')
   return new Response(Uint8Array.from(atob(r.evidencia),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
  }
  if(url.searchParams.has('persona'))return json(await persona(url.searchParams.get('persona')))
  const id=Number(url.searchParams.get('folio')||0)
  assert(Number.isSafeInteger(id)&&id>=0,400,'Folio inválido.')
  if(id&&id<=ultimo){
   assert(admin,403,'La consulta del archivo anterior requiere Administración.')
   const b=await db('SELECT contenido FROM txt_historico WHERE bloque=?',Math.floor(id/1000)).first()
   if(!b)return json([])
   const stream=new Response(Uint8Array.from(atob(b.contenido),c=>c.charCodeAt(0))).body.pipeThrough(new DecompressionStream('gzip'))
   const rows=await new Response(stream).json()
   return json(rows.filter(r=>r[0]===id).map(r=>({...Object.fromEntries(claves.map((k,i)=>[k,r[i]])),historico:true})))
  }
  const before=Number(url.searchParams.get('antes')||0)
  assert(Number.isSafeInteger(before)&&before>=0,400,'Página inválida.')
  return json((await db(select+' AND (?=0 OR t.id=?) AND (?=0 OR t.id<?) ORDER BY t.id DESC LIMIT 50',...args,id,id,before,before).all()).results.map(formato))
 }
 assert(request.method==='POST',405,'Método no permitido.')
 const d=await body(request,900000),now=new Date().toISOString()
 if(d.cancelar){
  assert(['Solicitud del Titular','Error de Operador'].includes(d.motivo),400,'Indica la causa.')
  const r=await db(`UPDATE txt_administrativo SET cancelacion=?,cancelado_por=?,cancelado_en=?
   WHERE id=? AND (?=1 OR emisor=?) AND cancelacion IS NULL AND NOT EXISTS(SELECT 1 FROM documentos_recibidos WHERE folio='TXT-'||txt_administrativo.id)`,d.motivo,mat,now,d.cancelar,...args).run()
  assert(r.meta.changes===1,409,'No se puede cancelar. Revisa el acuse y el estado del folio.')
  return json({ok:true})
 }
 assert(/^[a-f0-9-]{36}$/.test(d.key)&&d.MATTITULAR!==d.MATSUST,400,'Elige dos trabajadores distintos.')
 const ev=d.evidencia
 assert(typeof ev==='string'&&ev.length>400&&ev.length<=820000&&/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(ev)&&ev.length%4===0&&atob(ev.slice(-8)).endsWith('\xff\xd9'),400,'Adjunta una captura válida del error de la plataforma nacional.')
 const data={},personas=[]
 const previo=await db(select+' AND t.solicitud=?',...args,d.key).first()
 if(previo){
  assert(previo.emisor===mat&&JSON.parse(previo.datos).DIATXT===d.DIATXT&&JSON.parse(previo.datos).MATTITULAR===d.MATTITULAR&&JSON.parse(previo.datos).MATSUST===d.MATSUST,409,'Identificador utilizado. Revisa el historial.')
  return json(formato(previo))
 }
 function campo(k){
  const v=String(d[k]||'').trim()
  assert(v&&v.length<=180,400,'Revisa el campo '+k+'.')
  data[k]=v
 }
 for(const role of ['TITULAR','SUST']){
  const id=d['MAT'+role],p=await persona(id)
  personas.push(p)
  assert(p.categoria&&p.categoria===d['CAT'+role]?.trim(),400,'La categoría debe coincidir con el padrón.')
  data['MAT'+role]=id;data['NOM'+role]=p.nombre
  for(const key of ['TURN','JORN','HOR','DESC','CAT'])campo(key+role)
  campo(role==='TITULAR'?'ADSCTITULAR':'ADSSUST')
  for(const key of ['TURN','JORN','HOR'])assert(catalogo[key+'TITULAR'].includes(data[key+role]),400,'Revisa el turno, jornada y horario.')
 }
 data.CATITULAR=data.CATTITULAR
 for(const k of ['DIATXT','RESPSERV','JEFEPERS','REPSIND','MOTIVOTXT'])campo(k)
 assert(catalogo.MOTIVOTXT.includes(data.MOTIVOTXT),400,'Motivo inválido.')
 assert(/^\d{4}-\d{2}-\d{2}$/.test(data.DIATXT)&&Number.isFinite(Date.parse(data.DIATXT))&&new Date(data.DIATXT).toISOString().startsWith(data.DIATXT),400,'Fecha inválida.')
 const fecha=new Date(Date.now()-7*3600000).toISOString().slice(0,10)
 data.JUSTIFICA=String(d.JUSTIFICA||'').trim()
 assert(data.JUSTIFICA.length>=10&&data.JUSTIFICA.length<=1500,400,'Explica el error nacional y por qué impide continuar.')
 for(const k of ['CICLOTITULAR','CICLOSUST','soporte'])campo(k)
 for(const k of ['traslape','faltas','jornadas']){
  assert(/^\d{1,4}$/.test(String(d[k])),400,'Completa los acumulados y las verificaciones.')
  data[k]=Number(d[k])
 }
 for(const k of ['verificado','asistencia','sancion','nacional','certifica','retiro','velada','descansa','contratoExterno','leyenda','autonoma'])data[k]=d[k]===true
 data.fundamento=String(d.fundamento||'').trim().slice(0,500)
 const mes=data.DIATXT.slice(0,7)
 const corte=await db('SELECT coalesce(max(id),0) id FROM txt_administrativo').first()
 const locales=await db("SELECT datos FROM txt_administrativo WHERE EXISTS(SELECT 1 FROM txt_control c WHERE c.folio='TXT-'||txt_administrativo.id AND c.cancelado IS NULL) AND cancelacion IS NULL AND json_extract(datos,'$.DIATXT') BETWEEN date(?,'-7 days') AND date(?,'+1 month','+6 days')",mes+'-01',mes+'-01').all()
 const filas=locales.results.map(r=>JSON.parse(r.datos))
 validarTxt(data,fecha,filas,assert)
 await validarPadron(db,personas,data,assert)
 if(personas[0].tc===8&&personas[0].ingreso){
  const aniversario=new Date(personas[0].ingreso)
  aniversario.setUTCFullYear(aniversario.getUTCFullYear()+1)
  if(aniversario.getTime()>Date.parse(data.DIATXT))data.leyenda=true
 }
 await db(`INSERT INTO txt_administrativo(id,solicitud,emisor,fecha,datos,evidencia,registrado)
 SELECT coalesce(max(id),?)+1,?,?,?,?,?,? FROM txt_administrativo HAVING coalesce(max(id),0)=?
 ON CONFLICT(solicitud) DO NOTHING`,ultimo,d.key,mat,fecha,JSON.stringify(data),ev,now,corte.id).run()
 const r=await db(select+' AND t.solicitud=?',...args,d.key).first()
 assert(r&&r.emisor===mat&&r.datos===JSON.stringify(data),409,'Otra captura se registró al mismo tiempo. Reintenta para verificar los límites.')
 return json(formato(r))
}
