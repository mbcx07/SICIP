import './omisiones-client.mjs'
import './licencias-client.mjs'
import './dotacion-client.mjs';
import './txt-client.mjs';
import {recibirIndividual,recibirRelacion,recepcionManual} from './pd44-relaciones.mjs';
document.addEventListener('change',event=>{if(event.target.id==='sicip-recep-tipo')recepcionManual(event.target);});
import {ofrecerDerivacion} from './recepcion-derivar-client.mjs';
import './recepcion-workflow-client.mjs';
import './bandeja-central-client.mjs';
import {editarPase} from './recepcion-edit-client.mjs';
import {folioDeQR} from './qr-folio.mjs';
window.SICIPFolioQR=folioDeQR;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function revisionCobertura(d,target){
 if(!d.folio.startsWith('C-')||d.estado!=='ENVIADA')return
 const acciones=document.createElement('div')
 acciones.className='coverage-actions'
 acciones.innerHTML='<button type="button" data-revision="AUTORIZAR">Autorizar</button><button type="button" data-revision="DEVOLVER">Devolver</button>'
 target.querySelector('section').append(acciones)
 acciones.onclick=async e=>{
  const accion=e.target.dataset.revision
  if(!accion)return
  const comentario=accion==='DEVOLVER'?prompt('Indica el motivo de devolución:')?.trim():''
  if(accion==='DEVOLVER'&&!comentario)return
  if(accion==='AUTORIZAR'&&!confirm('¿Autorizar la cobertura '+d.folio+'?'))return
  const botones=target.querySelectorAll('[data-revision],[data-receive]')
  botones.forEach(b=>b.disabled=true)
  try{
   await window.SICIPCentral.api('/api/contratacion/'+d.registro+'/accion',{method:'POST',body:JSON.stringify({version:d.version,accion,comentario})})
   await window.SICIPRecepcion.buscar(d.folio,target)
  }catch(error){
   target.querySelector('[data-receipt-status]').textContent=error.message
   botones.forEach(b=>b.disabled=false)
  }
 }
}
window.SICIPRecepcion={async buscar(folio,target){
 folio=folioDeQR(folio);if(!folio)return false;if(!target)return true;
 try{if(folio.startsWith('PD-')){await recibirRelacion(folio,target);return true;}if(folio.startsWith('E-')){target.innerHTML='<p>Abriendo carga de trabajo…</p>';await window.SICIPDocumentos.verEnvio(folio);target.innerHTML='<p>Relación '+esc(folio)+' consultada. Confirma los documentos en la ventana de carga de trabajo.</p>';return true;}const d=await window.SICIPCentral.api('/api/seguimiento/documento?folio='+encodeURIComponent(folio));target.innerHTML=`<section class="coverage-card sicip-coberturas"><h3>${esc(d.folio)} · ${esc(d.tipo)}</h3><p>${esc(d.nombre)} · Matrícula ${esc(d.matricula)}</p><p>Del ${esc(d.inicio||'')} al ${esc(d.fin||'')} · ${esc(d.estado)}</p>${d.tipo==='PASE'?'<p><b>Asunto declarado: '+esc(d.tipoAsunto)+'</b> · '+esc(d.tipoHorario)+'</p><p>'+esc(d.motivo)+'</p><button type="button" data-edit-pass>Revisar o corregir el pase aquí</button>':''}${d.control?d.control.map(c=>'<p><b>'+esc(c.id)+'</b> · '+c.total+' de '+c.tope+' en '+esc(d.inicio.slice(0,7))+' · '+esc(c.folios.map(x=>x.folio).join(', '))+'</p>').join(''):''}<p data-receipt-status role="status">${d.acuse?'Entrega registrada: '+esc(new Date(d.acuse.fecha).toLocaleString('es-MX')):'Confirma al recibir el documento físico firmado.'}</p>${!d.acuse&&d.tipo==='PASE'?'<label class="pass-confirm"><input type="checkbox" data-validate-pass> Valido que los datos, firmas y requisitos del tipo de pase son correctos.</label>':''}${d.acuse||(d.folio.startsWith('C-')&&!['ENVIADA','AUTORIZADA'].includes(d.estado))?'':'<button type="button" data-receive class="primary">Confirmar recepción en Personal</button>'}</section>`;revisionCobertura(d,target);
 if(d.control&&!d.acuse&&d.control.some(c=>c.total>=c.tope)){
  target.querySelector('[data-receive]')?.remove()
  target.querySelector('[data-receipt-status]').textContent='No se puede recibir. Se excedería el tope mensual. Consulta el contador y cancela solo si algún TXT no se realizó.'
 }
 const edit=target.querySelector('[data-edit-pass]');if(edit)edit.onclick=()=>editarPase(d.folio,()=>window.SICIPRecepcion.buscar(d.folio,target)).catch(e=>target.querySelector('[data-receipt-status]').textContent=e.message);const b=target.querySelector('[data-receive]');if(folio.startsWith('R-')){recibirIndividual(d,target,b);return true;}ofrecerDerivacion(b);if(b)b.onclick=async()=>{if(d.tipo==='PASE'&&!target.querySelector('[data-validate-pass]').checked){target.querySelector('[data-receipt-status]').textContent='Valida los datos y requisitos del pase antes de recibirlo.';return;}let route;b.disabled=true;try{route=b._derivar();const r=await window.SICIPCentral.api('/api/seguimiento/recepcion',{method:'POST',body:JSON.stringify({folio:d.folio,matricula:d.matricula,...(d.tipo==='PASE'?{revision_pase:d.revision,validado:true}:{})})});if(!r.recibido)throw Error('No se pudo relacionar el documento.');target.querySelector('[data-receipt-status]').textContent='Entrega registrada. Se generó el aviso para el trabajador.';b.remove();if(d.control){const section=target.closest('details');if(section?.querySelector('[data-count]'))section.querySelector('[data-count]').click()}if(route)await route.enviar({folio:r.folio||d.folio});window.dispatchEvent(new Event('sicip:documentos-cambiados'));}catch(e){route?.cancelar();target.querySelector('[data-receipt-status]').textContent=e.message;b.disabled=false;}};
 }catch(e){target.innerHTML='<p role="alert">'+esc(e.message)+'</p>';}return true;
}};
