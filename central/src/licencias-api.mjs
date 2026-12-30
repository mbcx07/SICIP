import {lugarDocumento} from './lugar-documento.mjs'
import {datosRegimen,formatoPara} from './regimen-formatos.mjs'
import {displayName} from './domain.mjs'
import {leerHistorial} from './historial-domain.mjs'
import {hoyLocal} from './inicio-domain.mjs'
import {jornadaPersonal} from './personal-jornadas.mjs'
import {diasInhabilesRecepcion} from './recordatorios-quincena.mjs'
import {verificarFalta} from './asistencia-control.mjs'
import {evaluar,CON,SIN,EXTRA,esFecha} from './licencias-reglas.mjs'

export async function licenciasAPI(request,env,{session,run,assert,json,body}){
 const {matricula:m,rol}=await session(request,env),hoy=hoyLocal()
 const db=(s,...args)=>run(env,s,...args),list=async(...args)=>(await db(...args).all()).results
 const p=await db("SELECT corte,json FROM personas WHERE matricula=? AND corte=(SELECT value FROM settings WHERE key='active')",m).first()
 assert(p,404,'Solicita a Personal la actualización de tu matrícula.')
 const a=JSON.parse(p.json),perfil={...await datosRegimen(db,m,p.corte),nombre:displayName(a.nombre),matricula:m,categoria:a.categoria_padron,adscripcion:a.departamento_nombre_padron||a.departamento_padron,hoy}
 perfil.lugar=await lugarDocumento(db,m)
 perfil.formato=formatoPara('licencia',perfil.regimen)
 const select="SELECT l.id,l.fecha,l.datos,r.fecha recibido FROM licencias_sicip l LEFT JOIN documentos_recibidos r ON r.folio='LIC-'||l.id WHERE l.matricula=?"
 const format=r=>({...JSON.parse(r.datos),folio:'LIC-'+r.id,fecha:r.fecha,recibido:r.recibido})
 const registros=(await list(select+' ORDER BY l.id DESC',m)).map(format)
 const filas=await list("SELECT payload FROM historial_nomina WHERE matricula=? AND carga=(SELECT value FROM settings WHERE key='historial_nomina_activa')",m)
 const movimientos=(await Promise.all(filas.map(x=>leerHistorial(x.payload)))).flat()
 perfil.historial=[]
 for(const x of movimientos){
  if(x.clase!=='TRANSACCION'||!esFecha(x.inicio))continue
  const tipo=['39','71','E41'].includes(x.concepto)?SIN:['62','64','65','65D','66','E42'].includes(x.concepto)?CON:null
  if(tipo)perfil.historial.push({inicio:x.inicio,fin:esFecha(x.fin)?x.fin:x.inicio,tipo,origen:'Nómina · '+x.concepto})
 }
 for(const r of registros)for(const x of r.manual||[])perfil.historial.push({...x,origen:'Declarada previamente'})
 perfil.pendientes=registros.map(({inicio,fin,tipo,folio,recibido})=>({inicio,fin,tipo,folio,recibido}))
 const documentos=await list("SELECT folio,tipo,inicio,fin FROM recepcion_documentos WHERE matricula=? AND tipo LIKE 'Licencia %' AND estado NOT LIKE 'CANCEL%' AND estado NOT LIKE 'RECHAZ%'",m)
 for(const x of documentos)if(esFecha(x.inicio)&&esFecha(x.fin)&&!perfil.pendientes.some(y=>x.folio===y.folio)){
  const tipo=/sin goce|sin sueldo/i.test(x.tipo)?SIN:CON
  perfil.pendientes.push({...x,tipo,recibido:true})
 }
 perfil.faltas=(await list("SELECT DISTINCT fecha FROM historial_faltas WHERE matricula=? AND carga=(SELECT value FROM settings WHERE key='historial_nomina_activa') AND fecha BETWEEN date(?,'-29 days') AND ?",m,hoy,hoy)).map(x=>x.fecha)
 const visitas=await list("SELECT DISTINCT fecha FROM visita_diaria WHERE matricula=? AND estado='F' AND fecha BETWEEN date(?,'-29 days') AND ?",m,hoy,hoy)
 for(const {fecha} of visitas)await verificarFalta(db,m,fecha,ok=>{if(!ok)perfil.faltas.push(fecha)})
 const ant=await db('SELECT json FROM antiguedad WHERE corte=? AND matricula=?',p.corte,m).first()
 const antiguedad=ant?JSON.parse(ant.json):null
 perfil.anios=antiguedad?.anios??null
 perfil.antiguedad=antiguedad?.total_dias??null
 const tc=Number(a.tipo_contratacion_codigo||a.tipo_contratacion_clave)
 perfil.base=tc===2&&Number(a.status_codigo)===1
 perfil.sustituto=tc===8
 if(perfil.sustituto){
  const corte=await db("SELECT key,value FROM settings WHERE key GLOB 'bolsa08:???????' AND key<=('bolsa08:'||(SELECT quincena FROM cortes WHERE id=?)) ORDER BY key DESC LIMIT 1",p.corte).first()
  const dias=corte&&JSON.parse(corte.value).diasLaborados?.[m]
  perfil.diasBolsa=Number.isInteger(dias)&&dias>=0?dias:null
  perfil.corteBolsa=corte?.key.slice(8)
 }
 // Respaldo individual para mandos sin antigüedad en el corte de plazas.
 if(!perfil.sustituto&&perfil.anios==null&&perfil.antiguedad==null&&['ADMIN','ADMINISTRADOR'].includes(rol)){
  const respaldo=await db(`SELECT json_extract(value,'$.anios') anios FROM settings
    WHERE key=? AND EXISTS(SELECT 1 FROM nomina_mando WHERE matricula=?)`,'licencias:antiguedad:'+m,m).first()
  if(Number.isInteger(respaldo?.anios)&&respaldo.anios>=0)perfil.anios=respaldo.anios
 }
 const jornada=(await jornadaPersonal(env,run,m,p.corte))?.payload
 perfil.descansos=jornada?.descansos??null
 if(jornada){
  perfil.ciclo=jornada.ciclo
  perfil.ancla=jornada.ancla
  perfil.turno=({1:'Matutino',2:'Vespertino',3:'Nocturno',5:'Jornada acumulada'})[Number(jornada.turno_codigo)]||perfil.turno
 }
 perfil.festivos=[...new Set([-1,0,1,2,3].flatMap(n=>[...diasInhabilesRecepcion(Number(hoy.slice(0,4))+n)]))]
 perfil.contratos=[]
 if([2,3,8].includes(tc)){
  const rows=await list(`SELECT c.payload,c.plan,z.json FROM contrataciones c LEFT JOIN plazas z ON z.corte=? AND z.plaza=json_extract(c.payload,'$.plaza')
   WHERE c.estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA') AND json_extract(c.payload,'$.tipo')='CONTRATO' AND json_extract(c.payload,'$.suplente')=?`,p.corte,m)
  for(const x of rows){
   const z=JSON.parse(x.json||'{}'),v=JSON.parse(x.payload)
   const plan=JSON.parse(x.plan||'{}').dias
   const laborales=plan?.length&&plan.every(t=>typeof t.cubrir==='boolean')?plan.filter(t=>t.cubrir).map(t=>t.fecha):null
   perfil.contratos.push({laborales,especial:v.motivo==='6TO_Y_7MO',inicio:v.inicio,fin:v.fin,categoria:z.categoria,adscripcion:z.departamento_nombre,turno:({1:'Matutino',2:'Vespertino',3:'Nocturno',5:'Jornada acumulada'})[Number(z.turno_codigo)],descansos:v.descansos_titular?.map(n=>(Number(n)+6)%7)})
  }
 }
 if(request.method==='GET')return json({perfil,registros})
 assert(request.method==='POST',405,'Método inválido.')
 const d=await body(request,18000)
 assert(d&&typeof d.clave==='string'&&/^[a-f0-9-]{36}$/.test(d.clave),400,'Falta identificador de solicitud.')
 const prior=await db(select+' AND clave=?',m,d.clave).first()
 if(prior)return json(format(prior))
 if(d.tipo===CON&&d.prorroga==null)d.prorroga='No'
 const r=evaluar(perfil,d)
 assert(!r.errores.length,400,r.errores[0])
 assert(d.acepto==='on',400,'Acepta la responsiva para generar tu solicitud.')
 if(d.tipo!==CON)assert(d.liquidez==='on'&&d.confirmo==='on'&&['Sí','No'].includes(d.adeudos)&&['Sí','No'].includes(d.prorroga),400,'Confirma los antecedentes, adeudos y la responsiva.')
 const texto=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n
 assert(texto(d.lugar,100)&&(d.tipo!==CON||texto(d.comprobantes,180)),400,'Revisa lugar y comprobantes.')
 assert(!registros.some(x=>x.inicio===d.inicio&&x.fin===d.fin&&x.tipo===d.tipo&&x.codigo===d.codigo),409,'Ya tienes esta solicitud. Consulta Mis solicitudes de licencia para reimprimirla.')
 const manual=d.tipo===CON?[]:(d.manual||[]).map(({inicio,fin,tipo})=>({inicio,fin,tipo}))
 const nombres=String(a.nombre).split('/').map(x=>x.trim())
 const datos=JSON.stringify({version:2,nombre:perfil.nombre,partes:nombres.length>=3?[nombres[0],nombres[1],nombres.slice(2).join(' ')]:null,matricula:m,
  categoria:r.contrato?.categoria||perfil.categoria,adscripcion:r.contrato?.adscripcion||perfil.adscripcion,turno:r.contrato?.turno||perfil.turno,
  regimen:perfil.regimen,formato:perfil.formato,lugar:d.lugar.trim(),inicio:d.inicio,fin:d.fin,tipo:d.tipo,dias:r.dias,laborales:r.laborales,calendarioDeclarado:r.sinJornada,prorroga:d.prorroga,
  codigo:d.codigo,motivo:r.motivo+(['adaptacion','rechazo'].includes(d.codigo)?' · '+d.guarderia:''),comprobantes:d.tipo===CON?d.comprobantes:'',
  responsiva:hoy,evento:esFecha(d.evento)?d.evento:null,
  ...(d.tipo===CON?{}:{adeudos:d.adeudos,aceptacionLiquidez:true,liquidez:'PENDIENTE DE VALIDACIÓN POR PERSONAL',manual,
  periodos:r.previas.map(({inicio,fin,tipo})=>({inicio,fin,tipo})),previas:r.previas.map(x=>x.inicio+' al '+x.fin).join(', ')||'Ninguna'})})
 await db('INSERT INTO licencias_sicip(clave,matricula,datos,fecha) VALUES(?,?,?,?) ON CONFLICT(clave) DO NOTHING',d.clave,m,datos,hoy).run()
 const result=await db(select+' AND clave=?',m,d.clave).first()
 assert(result&&result.datos===datos,409,'La solicitud cambió. Consulta tu historial.')
 return json(format(result))
}
