import {formatoLicencia} from './licencias-formato.mjs'
import {panelPersonal} from './panel-personal.mjs'
import {mostrarDocumento} from './documento-visor.mjs'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const api=d=>window.SICIPCentral.api('/api/licencias',d?{method:'POST',body:JSON.stringify(d)}:{})
function imprimir(r){
 const qr=window.qrcode(0,'M');qr.addData(r.folio);qr.make()
 const formato=formatoLicencia(r,qr.createSvgTag(4,16))
 if(formato)return mostrarDocumento(formato,{titulo:r.folio+' · '+r.formato})
 mostrarDocumento(`<!doctype html><html lang="es"><head><style>@page{size:letter portrait;margin:20mm}body{font:15px/1.5 Arial;margin:0;overflow-wrap:anywhere}header{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #005644}h2{text-align:center}footer{margin:80px auto 0;text-align:center;border-top:1px solid;width:65%;break-inside:avoid}</style></head><body>
 <header><img width="60" src="/imss-logo.svg"><div>INSTITUTO MEXICANO DEL SEGURO SOCIAL<br>OOAD Baja California Sur · ${r.folio}</div>${qr.createSvgTag(4,16)}</header>
 <h2>Solicitud de licencia · Escrito libre</h2>
 <p>${esc(r.lugar||'Baja California Sur')}, ${r.fecha}</p><b>${r.tipo.includes('extracontractual')?'Coordinación de Relaciones Laborales':'Departamento de Personal'}</b>
 <p>Quien suscribe, ${esc(r.nombre)}, matrícula ${esc(r.matricula)}, categoría ${esc(r.categoria)}, con adscripción en ${esc(r.adscripcion)}, solicita la siguiente licencia.</p>
 <h3>${esc(r.tipo)}</h3><p>Del ${r.inicio} al ${r.fin} · ${r.dias} día(s) naturales</p>
 <p><b>Motivo</b><br>${esc(r.motivo)}</p><p><b>Licencias previas durante el CCT vigente</b><br>${esc(r.previas)}</p>
 <p>Continuaré laborando hasta recibir la autorización correspondiente.</p>
 <footer>${esc(r.nombre)}<br>Firma de la persona trabajadora</footer></body></html>`,{titulo:r.folio})
}
window.SICIPLicencias=async button=>{
 const d=panelPersonal('licencias',button,'Solicitar licencia',`<p data-perfil></p><form class="coverage-card">
 <label>Lugar de expedición<input name="lugar" required maxlength="100"></label><label>Modalidad<select name="tipo" required><option value="">Selecciona…</option><option>Licencia con goce de sueldo</option><option>Licencia sin goce contractual</option><option>Licencia sin goce extracontractual</option></select></label>
 <p data-info></p><div class="coverage-grid"><label>Inicio<input type="date" name="inicio" required></label><label>Término<input type="date" name="fin" required></label></div>
 <label>¿Es prórroga?<select name="prorroga"><option value="">Sin indicar</option><option>Sí</option><option>No</option></select></label>
 <label>Comprobantes de la solicitud<input name="comprobantes" maxlength="180"></label>
 <p data-days></p><label>Motivo<textarea name="motivo" maxlength="650" required></textarea></label>
 <label>Licencias previas durante el CCT vigente (si no has tenido, escribe Ninguna)<textarea name="previas" maxlength="400" required></textarea></label>
 <p>Imprime, firma y presenta el escrito con los comprobantes ante Personal. Continúa laborando hasta recibir la autorización.</p>
 <button type="submit" class="primary" disabled>Registrar e imprimir con QR</button></form>
 <p role="status"></p><h3>Mis solicitudes de licencia</h3><div data-history></div>`)
 const q=s=>d.querySelector(s),form=q('form'),status=q('[role=status]'),btn=q('button.primary')
 let clave=crypto.randomUUID()
 form.oninput=()=>{
  const {tipo,inicio,fin}=form.elements
  q('[data-info]').textContent=tipo.value.includes('extracontractual')?'1A31-003-003 · Para personal activo de base que agotó el año contractual o no cumple los requisitos de la cláusula 44. Debe llegar a la CRL 20 días antes. Firma únicamente tú. Presenta identificación con firma. La unidad emite su opinión por separado.':tipo.value.includes('sin goce')?'Cláusula 44 · Se requiere un año de antigüedad y se permite hasta un año de licencia durante el CCT vigente. Tramita por conducto del Sindicato con al menos cinco días hábiles de anticipación. Para más de 60 días se deben liquidar o garantizar los créditos. Las excepciones requieren revisión.':'Cláusula 39 · Por fuerza mayor personal o familiar se contemplan hasta tres días. Otros supuestos requieren revisión de Personal. Presenta los comprobantes correspondientes.'
  if(d.dataset.regimen==='ESTATUTO')q('[data-info]').textContent=tipo.value.includes('con goce')?'Artículo 28 · Permiso económico por caso fortuito o fuerza mayor acreditada. Para otros supuestos consulta a Personal.':'Artículo 29 · Licencia sin sueldo. Requiere revisión de Personal.'
  fin.min=inicio.value
  q('[data-days]').textContent=inicio.value&&fin.value>=inicio.value?((Date.parse(fin.value)-Date.parse(inicio.value))/86400000+1)+' día(s) naturales':''
 }
 function add(r){
  const b=document.createElement('button');b.type='button'
  b.textContent=r.folio+' · '+r.tipo+' · '+r.inicio+' al '+r.fin+' · '+(r.recibido?'Recibida en Personal':'Pendiente de entrega')+' · Reimprimir'
  b.onclick=()=>imprimir(r);q('[data-history]').append(b)
 }
 form.onsubmit=async e=>{
  e.preventDefault();btn.disabled=true
  try{
   const r=await api({...Object.fromEntries(new FormData(form)),clave})
   clave=crypto.randomUUID();form.reset();form.oninput();add(r)
   status.textContent='Solicitud registrada. La recepción no implica autorización.';imprimir(r)
  }catch(e){status.textContent=e.message}finally{btn.disabled=false}
 }
 try{
  const {perfil:p,registros}=await api()
  q('[data-perfil]').textContent=[p.nombre,p.matricula,p.categoria,p.adscripcion,p.formato||'Régimen pendiente de verificar'].filter(Boolean).join(' · ')
  form.elements.lugar.defaultValue=p.lugar||''
  d.dataset.regimen=p.regimen||''
  if(p.regimen==='ESTATUTO'){
   const ops=form.elements.tipo.options
   ops[1].value='Licencia con goce de sueldo';ops[2].value='Licencia sin goce contractual'
   ops[1].textContent='Permiso económico con goce de salario'
   ops[2].textContent='Licencia sin sueldo'
   ops[3].remove()
   form.elements.previas.closest('label').firstChild.textContent='Licencias anteriores o Ninguna'
   form.oninput()
  }
  registros.forEach(add);btn.disabled=false
 }catch(e){status.textContent=e.message}
}
