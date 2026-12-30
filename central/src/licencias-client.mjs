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
import {CON,SIN,EXTRA,fundamento,opciones,guarderias,evaluar,ciclo} from './licencias-reglas.mjs'
const fecha=f=>String(f||'').split('-').reverse().join('/')
const opcionesHTML=a=>a.map(([v,l])=>`<option value="${v}">${esc(l)}</option>`).join('')
const dias=['lunes','martes','miércoles','jueves','viernes','sábado','domingo']
window.SICIPLicencias=async button=>{
 const d=panelPersonal('licencias',button,'Solicitar licencia',`<style>
 .lic-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,235px),1fr));gap:14px}
 .lic-form{display:grid;gap:16px;min-width:0}.lic-form .coverage-card{margin:0;display:grid;gap:12px;min-width:0;padding:clamp(12px,2vw,24px)}
 .lic-form h3,.lic-form p{margin:0}.lic-form h3{font-size:18px;color:#064d40}
 .lic-form label{display:grid;gap:6px;min-width:0;font-weight:600}
 .lic-form :is(select,input:not([type=checkbox])){width:100%;max-width:100%;min-width:0;box-sizing:border-box;font-size:16px}
 .lic-form .lic-check{display:flex;gap:10px;align-items:flex-start;line-height:1.5;font-weight:400}
 .lic-form input[type=checkbox]{width:19px;height:19px;flex:none;margin:2px}
 .lic-note,.lic-error{padding:12px 16px;border-radius:10px;line-height:1.5;background:#e9f5ef;color:#134b3e;overflow-wrap:anywhere}
 .lic-error{background:#fff0ef;color:#93201b}.lic-form [hidden],.lic-form :empty:is(.lic-error,.lic-note){display:none}
 .lic-form button{justify-self:start;max-width:100%;white-space:normal}.lic-form button:disabled{opacity:.55}
 .lic-form [data-manual]>div{margin-bottom:12px;align-items:end}.lic-form [data-manual] button{padding:9px 16px}
 .lic-list{display:grid;gap:8px;max-height:275px;overflow:auto}.lic-list button{white-space:normal}
 </style><p role="status">Consultando tu información…</p><div data-root></div>`)
 const q=s=>d.querySelector(s),status=q('[role=status]')
 try{
 const {perfil:p,registros}=await api(),stat=p.regimen==='ESTATUTO'
 status.textContent=''
 const tipos=[[CON,stat?'Permiso económico con sueldo':CON],[SIN,stat?'Licencia sin sueldo':SIN],...(!stat&&p.base?[[EXTRA,EXTRA]]:[])]
 q('[data-root]').innerHTML=`<form class="lic-form">
 <section class="coverage-card"><h3>1 · Datos del trabajador</h3>
 <b>${esc(p.nombre)} · ${esc(p.matricula)}</b><p data-plaza></p>
 <div class="lic-grid"><label>Lugar de expedición<input name="lugar" required maxlength="100"></label><label>Modalidad<select name="tipo">${opcionesHTML(tipos)}</select></label></div>
 <p data-norma></p></section>
 <section class="coverage-card"><h3>2 · Motivo y periodo</h3>
 <label>Motivo<select required name="codigo"></select></label>
 <div data-antiguedad role="alert" class="lic-error"></div><strong data-fundamento></strong><div data-parentesco class="lic-note" role="status" aria-live="polite"></div>
 <label hidden data-guarderia>Guardería<select name="guarderia"><option value="">Selecciona…</option>${opcionesHTML(guarderias.map(g=>[g,g]))}</select></label>
 <div class="lic-grid"><div style="min-width:0"><label>Inicio<input name="inicio" type="date" required aria-describedby="lic-error-inicio"></label><div id="lic-error-inicio" role="alert" class="lic-error"></div></div><label>Término<input name="fin" type="date" required></label>
 <label>¿Es prórroga?<select name="prorroga" required><option>No</option><option>Sí</option></select></label></div>
 <div class="lic-grid"><label hidden data-evento>Fecha del suceso<input name="evento" type="date"></label>
 <label hidden data-edad>Edad del hijo en años cumplidos<input type="number" min="0" max="110" name="edad"></label>
 <label hidden data-cancer>Días de licencia ya ejercidos en el periodo médico de tres años<input type="number" min="0" max="364" name="ejercidos"></label></div>
 <div data-acredita hidden class="lic-note"><p>Tu hija o hijo ya cumplió 18 años. A partir de esa edad, además de acreditar la enfermedad grave, debes comprobar que tiene una incapacidad física o intelectual (artículo 65, fracción I, inciso i, del RIT).</p>
 <label class="lic-check"><input name="acredita" type="checkbox" disabled>Cuento con el documento que acredita esa incapacidad.</label></div>
 <div data-sin-jornada hidden class="lic-note"><b>No hay una jornada vinculada. Marca únicamente las fechas que te corresponde trabajar. Personal deberá verificarlas.</b><div data-fechas class="lic-list"></div></div>
 <strong data-dias></strong><div data-desglose class="lic-note" aria-live="polite"></div><div class="lic-note" data-docs></div>
 <label data-pruebas>Comprobantes que anexarás en copia<input name="comprobantes" maxlength="180" placeholder="Describe únicamente los documentos, sin datos clínicos"></label>
 <div class="lic-note" data-avisos></div>
 <div data-antecedentes><h3>Permisos económicos · Documentos de consulta</h3>
 <p>La Circular 1633/2025 remite a los dos oficios. Para validar notas médicas privadas, consulta la aclaración del oficio 333. Para edades y plazos aplica el régimen vigente.</p>
 <div class="coverage-actions">${antecedentes.map(([,titulo],i)=>`<button type="button" data-oficio="${i}">${titulo}</button>`).join('')}</div></div></section>
 <section class="coverage-card" data-sin-sueldo hidden><h3>3 · Licencias anteriores</h3>
 <p data-corte></p><div class="lic-list" data-previas></div><strong data-saldo></strong>
 <p>Agrega las licencias autorizadas que falten. Las solicitudes generadas en SICIP requieren confirmación si aún no aparecen en nómina.</p>
 <div data-manual></div><button type="button" data-agregar>+ Agregar licencia anterior</button>
 <label class="lic-check"><input type="checkbox" name="confirmo" required>Revisé los antecedentes y agregué las licencias faltantes del periodo.</label></section>
 <section class="coverage-card"><h3 data-titulo-responsiva>3 · Responsiva</h3><div data-sin-sueldo hidden>
 <label>¿Tienes adeudos con el Instituto o Caja de Ahorro?<select name="adeudos" required><option value="">Selecciona…</option><option>Sí</option><option>No</option></select></label>
 <p>Antes de autorizar, Personal debe verificar tus adeudos y confirmar liquidez suficiente para cubrir tus descuentos durante la ausencia. Tu declaración no sustituye la certificación.</p>
 <label class="lic-check"><input type="checkbox" name="liquidez" required>Entiendo que la autorización requiere validar previamente que haya liquidez suficiente para cubrir mis obligaciones.</label>
 </div><div data-impacto class="lic-note"></div>
 <label class="lic-check"><input type="checkbox" name="acepto" required>Declaro que los datos son correctos. Entiendo las consecuencias indicadas y acepto generar la solicitud. Continuaré laborando hasta que se me comunique la autorización.</label>
 <div role="alert" data-error class="lic-error"></div>
 <button type="submit" class="primary" disabled>Registrar e imprimir con QR</button></section></form>
 <h3>Mis solicitudes de licencia</h3><div class="lic-list" data-history></div>`
 const form=q('form'),f=form.elements,btn=q('button.primary')
 f.lugar.value=p.lugar||''
 for(const b of d.querySelectorAll('[data-oficio]'))b.onclick=()=>verAntecedente(antecedentes[b.dataset.oficio])
 let clave=crypto.randomUUID(),busy=false
 function data(){
  const campos={...Object.fromEntries(new FormData(form)),clave}
  if(campos.tipo===CON)return {...campos,fechasLaborales:[...form.querySelectorAll('[data-labora]:checked')].map(x=>x.value)}
  return {...campos,manual:[...q('[data-manual]').children].map(row=>{
   const [tipo,inicio,fin]=[...row.querySelectorAll('select,input')].map(i=>i.value)
   return {tipo,inicio,fin}
  })}
 }
 function render(){
  const pago=f.tipo.value===CON
  for(const bloque of form.querySelectorAll('[data-sin-sueldo]')){
   bloque.hidden=pago
   for(const el of bloque.querySelectorAll('input,select,button'))el.disabled=pago
  }
  q('[data-titulo-responsiva]').textContent=pago?'3 · Responsiva':'4 · Adeudos y responsiva'
  const v=data(),r=evaluar(p,v),extra=v.tipo===EXTRA
  const {desde,hasta}=ciclo(v.inicio||p.hoy)
  q('[data-plaza]').textContent=[r.contrato?.categoria||p.categoria,r.contrato?.adscripcion||p.adscripcion,r.contrato?.turno||p.turno,r.contrato?.laborales?'Jornadas según contrato':p.ciclo?.length>7&&!r.contrato?'Ciclo de '+p.ciclo.length+' días':'Descansos · '+((r.contrato?r.contrato.descansos:p.descansos)?.filter(n=>!r.contrato?.especial).map(n=>dias[n]).join(', ')||'por confirmar')].filter(Boolean).join(' · ')
  q('[data-norma]').textContent=!p.formato?'Régimen pendiente de verificar con Personal.':extra?'Escrito libre · CRL · 20 días de anticipación':p.formato+' · '+(stat?'Estatuto de Confianza A, arts. 28 y 29':pago?'CCT · RIT arts. 63 y 65':v.codigo==='cargo'?'Cláusula 41 I':'Cláusula 44 · Anticipación mínima de cinco días hábiles')
  q('[data-antecedentes]').hidden=!pago
  q('[data-pruebas]').hidden=!pago;f.comprobantes.required=pago
  q('[data-guarderia]').hidden=!['adaptacion','rechazo'].includes(v.codigo)
  for(const [attr,campo,visible] of [['evento','evento',['nace','adopta','seis'].includes(v.codigo)],['edad','edad',['hijo','cancer'].includes(v.codigo)],['cancer','ejercidos',v.codigo==='cancer']]){
   q('[data-'+attr+']').hidden=!visible;f[campo].disabled=!visible;f[campo].required=visible
  }
  const requiere=r.requiereAcreditacion===true
  q('[data-acredita]').hidden=!requiere
  f.acredita.disabled=!requiere
  f.acredita.required=requiere
  if(!requiere)f.acredita.checked=false
  q('#lic-error-inicio').textContent=r.errorInicio||''
  f.inicio.setAttribute('aria-invalid',String(!!r.errorInicio))
  f.inicio.setCustomValidity(r.errorInicio||'')
  q('[data-antiguedad]').textContent=r.errorAntiguedad||''
  f.fin.min=v.inicio
  const fechas=q('[data-fechas]'),marca=r.sinJornada?[v.inicio,v.fin,v.codigo].join('|'):''
  q('[data-sin-jornada]').hidden=!r.sinJornada
  if(fechas.dataset.marca!==marca){
   fechas.dataset.marca=marca
   fechas.innerHTML=marca?[...r.laborales,...r.excluidos].sort().map(x=>`<label class="lic-check"><input type="checkbox" data-labora value="${x}">${dias[(new Date(x).getUTCDay()+6)%7]} · ${fecha(x)}</label>`).join(''):''
  }
  q('[data-dias]').textContent=r.laborales?r.dias+(r.veladas?' veladas':' días laborables'):!pago&&r.dias?r.dias+' días naturales':''
  q('[data-desglose]').textContent=r.laborales?['Se cuentan · '+(r.laborales.map(fecha).join(', ')||'Ninguna fecha'),r.excluidos.length?'Se excluyen · '+r.excluidos.map(fecha).join(', '):''].filter(Boolean).join(' | '):''
  f.prorroga.closest('label').hidden=pago
  f.prorroga.disabled=pago
  if(pago)f.prorroga.value='No'
  q('[data-fundamento]').textContent=v.codigo?fundamento(v.codigo,stat):''
  q('[data-parentesco]').textContent=r.parentesco||''
  q('[data-docs]').textContent=r.documentos?(pago?'Anexa copias de los siguientes documentos. Conserva los originales para cotejo. ':'Documentos para entregar · ')+r.documentos:''
  q('[data-avisos]').innerHTML=r.avisos.map(a=>'<p>'+esc(a)+'</p>').join('')
  if(!pago){
   q('[data-corte]').textContent=stat?'Antecedentes disponibles del Estatuto':'Periodo de control · '+fecha(desde)+' al '+fecha(hasta)
   const lista=r.previas.map(x=>[x,x.origen||'Manual'])
   for(const x of p.pendientes)if((stat||x.fin>=desde&&x.inicio<=hasta)&&!lista.some(([a])=>x.tipo===a.tipo&&x.inicio===a.inicio&&x.fin===a.fin))lista.push([x,x.folio+' · Sin contabilizar'])
   const prev=q('[data-previas]')
   prev.replaceChildren()
   for(const [x,o] of lista){
    const row=document.createElement('p')
    row.textContent=fecha(x.inicio)+' – '+fecha(x.fin)+' · '+x.tipo+' · '+o+' '
    if(x.folio&&x.recibido){
     const b=document.createElement('button');b.type='button';b.textContent='Confirmar como autorizada'
     b.onclick=()=>manual(x);row.append(b)
    }
    prev.append(row)
   }
   if(!lista.length)prev.textContent='Sin antecedentes registrados en el periodo.'
   q('[data-saldo]').textContent=stat?'':r.usados+' días sin sueldo registrados · '+Math.max(0,365-r.usados)+' disponibles antes de esta solicitud'
  }
  q('[data-impacto]').textContent=pago?'El permiso requiere autorización y comprobantes. Sin acreditación puede tratarse como licencia sin sueldo con descuento salarial. Los estímulos dependen de la causa acreditada y los requisitos del RIT.':v.codigo==='cargo'&&!stat?'Sin salario durante el cargo. Se conservan los derechos indicados en la cláusula 41 I.':'No percibirás salario ni generarás antigüedad por el periodo autorizado, incluidos descansos. Puede afectar vacaciones, aguinaldo, fondo de ahorro, estímulos y otras prestaciones. Confirma el impacto individual con Personal antes de firmar.'
  q('[data-error]').textContent=[...new Set(r.errores)].filter(e=>e!==r.errorInicio&&e!==r.errorAntiguedad&&(v.codigo||!p.formato)&&(!e.startsWith('Completa')||v.inicio&&v.fin)).join(' ')
  btn.disabled=busy||!p.formato||!!r.errores.length
 }
 function resetMotivos(){
  f.codigo.innerHTML='<option value="">Selecciona el motivo…</option>'+opcionesHTML(opciones(f.tipo.value,stat).map(([k,n])=>[k,n+' · '+fundamento(k,stat)]))
  f.comprobantes.value='';f.guarderia.value=''
 }
 function change(e){
  if([f.inicio,f.fin,f.tipo,f.codigo].includes(e?.target)){q('[data-fechas]').replaceChildren();delete q('[data-fechas]').dataset.marca}
  if(e?.target===f.tipo)resetMotivos()
  if([f.tipo,f.codigo].includes(e?.target)){f.acredita.checked=false;f.edad.value=f.ejercidos.value=f.evento.value='';f.comprobantes.value='';f.guarderia.value=''}
  if(e?.target!==f.acepto)f.acepto.checked=false
  if(!e||[f.tipo,f.inicio,f.fin].includes(e.target)||q('[data-manual]').contains(e.target))f.confirmo.checked=false
  render()
 }
 q('[data-agregar]').onclick=()=>manual()
 function manual(x){
  const row=document.createElement('div');row.className='lic-grid'
  row.innerHTML=`<label>Modalidad anterior<select>${opcionesHTML(tipos)}</select></label><label>Desde<input type="date" required></label><label>Hasta<input type="date" required></label><button type="button">Quitar</button>`
  row.querySelector('button').onclick=()=>{row.remove();change()}
  if(x){row.querySelector('select').value=x.tipo;row.querySelectorAll('input').forEach((el,i)=>el.value=i?x.fin:x.inicio)}
  q('[data-manual]').append(row);change();row.querySelector('select').focus()
 }
 function add(r){
  const b=document.createElement('button');b.type='button'
  b.textContent=r.folio+' · '+r.tipo+' · '+fecha(r.inicio)+' al '+fecha(r.fin)+' · '+(r.recibido?'Recibida en Personal':'Pendiente de entrega')+' · Reimprimir'
  b.onclick=()=>imprimir(r);q('[data-history]').prepend(b)
 }
 registros.reverse().forEach(add)
 form.oninput=change;resetMotivos();render()
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return
  busy=true;btn.disabled=true
  try{
   const r=await api(data())
   clave=crypto.randomUUID();add(r);p.pendientes.push(r);p.historial.push(...(r.manual||[]))
   form.reset();q('[data-manual]').replaceChildren();f.lugar.value=p.lugar||'';resetMotivos()
   status.textContent='Solicitud '+r.folio+' registrada. Imprime, firma y entrega a Personal. La recepción no implica autorización.'
   busy=false;render();imprimir(r)
  }catch(e){busy=false;render();q('[data-error]').textContent=e.message}
 }
 }catch(e){status.textContent=e.message}
}

const antecedentes=[
 ['licencias-1633-2025','Circular 1633/2025 · OOAD BCS'],
 ['licencias-272-2023','Oficio 272/080 · Comprobantes'],
 ['licencias-333-2023','Oficio 333/093 · Atención privada']
]
async function verAntecedente([id,titulo]){
 const url='/api/normativas/'+id+'/archivo'
 const dialog=document.createElement('dialog')
 dialog.className='coverage-print-dialog sicip-document-viewer'
 dialog.innerHTML='<header><h2></h2><div class="coverage-actions"><a target="_blank" rel="noopener">Abrir PDF</a><button type="button">Cerrar</button></div></header><p role="status">Cargando documento…</p><iframe hidden style="width:100%;height:72dvh;border:0"></iframe>'
 const frame=dialog.querySelector('iframe'),msg=dialog.querySelector('p')
 dialog.querySelector('h2').textContent=frame.title=titulo
 dialog.querySelector('a').href=url
 dialog.querySelector('button').onclick=()=>dialog.close()
 let blob
 const control=new AbortController()
 dialog.onclose=()=>{control.abort();if(blob)URL.revokeObjectURL(blob);dialog.remove()}
 document.body.append(dialog);dialog.showModal()
 try{
  const res=await fetch(url,{signal:control.signal})
  if(!res.ok||!res.headers.get('content-type')?.startsWith('application/pdf'))throw Error()
  const pdf=await res.blob()
  if(!dialog.open)return
  blob=URL.createObjectURL(pdf);frame.src=blob;frame.hidden=false
  msg.textContent='Si tu dispositivo no muestra el documento, selecciona Abrir PDF.'
 }catch{msg.textContent='No se pudo cargar el documento. Verifica tu sesión e intenta de nuevo.'}
}
