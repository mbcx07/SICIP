import {buscarPersona} from './persona-picker.mjs';
import formats from './contratacion-formatos.json' with {type:'json'};
import {mostrarDocumento} from './documento-visor.mjs';
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const flujo=(action,data)=>window.SICIPCentral.api('/api/pd44/flujo/'+action,data?{method:'POST',body:JSON.stringify(data)}:undefined);
export function imprimirRelacion(r){
 const qr=window.qrcode(0,'M');qr.addData(r.codigo);qr.make();
 const assignment=r.accion==='ASIGNAR',returns=r.accion==='UNIDAD';
 const title=assignment?'Asignación de reclamaciones':returns?'Oficio de devolución de respuestas':'Relación de envío de reclamaciones';
 const date=new Date(r.fecha).toLocaleDateString('es-MX',{timeZone:'America/Mazatlan'});
 const destination=r.casos[0].destino;
 const header=['N.º','Folio','Matrícula','Trabajador','Unidad','Concepto','Periodo',...(returns?['Resolución y respuesta']:[])];
 const rows=r.casos.map((x,i)=>'<tr>'+[i+1,x.folio,x.matricula,x.nombre,x.unidad,x.concepto,[x.del,x.al].join(' al '),...(returns?[[x.respuesta,x.detalle,x.quincena].filter(Boolean).join(' · ')]:[])].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('');
 mostrarDocumento(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${title}</title><style>
 @page{size:letter landscape;margin:12mm}body{font:11px Arial;color:#162e27;margin:0}header,footer{display:flex;align-items:center;justify-content:space-between;text-align:center}header{border-bottom:3px solid #00604b;padding-bottom:6px}h1{font-size:18px;margin:7px}h2{font-size:13px}table{border-collapse:collapse;width:100%;font-size:10px}td,th{border:1px solid #aebdb7;padding:5px;overflow-wrap:anywhere;max-width:215px}th{text-align:center;background:#e3efea}tr,footer{break-inside:avoid}footer{justify-content:space-around;padding-top:54px}footer div{border-top:1px solid;width:38%;padding-top:6px}</style></head><body>
 <header><img width="55" src="${formats.CONTRATO.logo}"><div><b>INSTITUTO MEXICANO DEL SEGURO SOCIAL</b><br>OOAD Baja California Sur · Jefatura de Servicios de Desarrollo de Personal<h1>${title}</h1>${esc(r.codigo)} · ${date} · ${r.casos.length} folios</div><img width="92" alt="QR de relación PD44" src="${qr.createDataURL(6,24)}"></header>
 <h2>Para ${esc(destination)}</h2><p>${returns?'Se remiten las respuestas para su entrega y cierre en la unidad.':assignment?'Se entregan para análisis y respuesta los siguientes expedientes.':'Se remiten para su recepción y trámite las siguientes reclamaciones.'}</p>
 <table><thead><tr>${header.map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody>${rows}</tbody></table>
 <footer><div>Entrega · ${esc(r.nombre)}<br>Nombre y firma</div><div>Recibe · ${esc(destination)}<br>Nombre, firma y fecha</div></footer></body></html>`,{titulo:title});
}
function destino(button){
 const picker=document.createElement('div');picker.className='sicip-coberturas';button.before(picker);
 const search=buscarPersona(picker,{label:'Derivar a analista (opcional)'});
 return ()=>{
  if(!search.input.value.trim())return '';
  if(!search.selected)throw Error('Selecciona al analista del listado.');
  return search.selected.matricula;
 };
}
async function confirmar(input,status,analista){
 const result=await flujo(input.codigo?'recibir':'manual',input);
 if(result.repetida){status.textContent='Recepción registrada anteriormente.';return;}
 status.textContent=result.cantidad+' reclamación(es) recibida(s) en el OOAD.';
 if(analista&&result.casos){
  try{
   const sent=await flujo('ASIGNAR',{casos:result.casos,analista});
   status.textContent+=' Asignación registrada.';
   imprimirRelacion(sent.relacion);
  }catch(e){status.textContent+=' Revisa la derivación en Reclamaciones. '+e.message;}
 }
 window.dispatchEvent(new Event('sicip:documentos-cambiados'));
}
export function recibirIndividual(d,target,b){
 if(!b)return;
 if(!['ENVIADA','EN_OOAD'].includes(d.estado)){b.remove();return;}
 const choose=destino(b),status=target.querySelector('[data-receipt-status]');
 b.onclick=async()=>{b.disabled=true;try{
  await confirmar({folio:d.folio,matricula:d.matricula,concepto:d.concepto},status,choose());b.remove();
 }catch(e){b.disabled=false;status.textContent=e.message;}};
}
export async function recibirRelacion(codigo,target){
 const r=await flujo('relacion?codigo='+encodeURIComponent(codigo));
 target.innerHTML=`<h3>Reclamaciones · ${r.casos.length} folios</h3><p>${esc(r.casos[0].destino)}</p>
 <details><summary>Consultar folios</summary>${r.casos.map(x=>'<p>'+esc(x.folio+' · '+x.nombre)+'</p>').join('')}</details>
 <p role="status"></p><button type="button" data-rel>Ver relación</button>`;
 target.querySelector('[data-rel]').onclick=()=>imprimirRelacion(r);
 const status=target.querySelector('[role=status]');
 if(r.recibido){status.textContent='Relación recibida anteriormente.';return;}
 if(r.accion==='ASIGNAR'){status.textContent='Asignación registrada.';return;}
 const button=document.createElement('button');button.textContent='Recibir '+r.casos.length+' folio(s)';target.append(button);
 const choose=r.accion==='OOAD'?destino(button):null;
 button.onclick=async()=>{button.disabled=true;try{
  if(choose){await confirmar({codigo},status,choose());button.remove();return;}
  const result=await flujo('recibir',{codigo});
  status.textContent=result.repetida?'Relación recibida anteriormente.':result.cantidad+(r.accion==='UNIDAD'?' respuestas recibidas y cerradas.':' reclamaciones recibidas en el OOAD.');
  button.remove();window.dispatchEvent(new Event('sicip:documentos-cambiados'));
 }catch(e){status.textContent=e.message;button.disabled=false;}};
}
export function recepcionManual(selector){
 const card=selector.closest('.sicip-recep-card');
 if(!card)return;
 card.querySelector('[data-manual-pd]')?.remove();
 const active=/reclamaci/i.test(selector.selectedOptions[0]?.textContent);
 for(const el of card.children)if(!el.contains(selector)&&el.tagName!=='H3'){
  if(active&&!el.hasAttribute('data-pd-hide')){el.dataset.pdHide=el.style.display;el.style.display='none';}
  else if(!active&&el.hasAttribute('data-pd-hide')){el.style.display=el.dataset.pdHide;delete el.dataset.pdHide;}
 }
 if(!active)return;
 const f=document.createElement('form');f.dataset.manualPd='';f.className='sicip-coberturas';
 f.innerHTML=`<h3>Recibir reclamación PD44</h3><div class="coverage-grid"><label>Folio<input name="folio" required></label><label>Matrícula<input name="matricula" required></label><label>Concepto reclamado<input name="concepto" required></label></div><div class="coverage-actions"><button>Recibir en OOAD</button><button type="button" data-scan>Escanear QR de relación</button><button type="button" data-usb-qr>Lector QR USB</button></div><p role="status"></p>`;
 card.append(f);const choose=destino(f.querySelector('.coverage-actions'));
 f.querySelector('[data-usb-qr]').onclick=()=>window.__SICIP_RECEP_QR_SCAN__('usb');
 f.querySelector('[data-scan]').onclick=()=>window.__SICIP_RECEP_QR_SCAN__();
 f.onsubmit=async e=>{e.preventDefault();const status=f.querySelector('p'),btn=e.submitter;btn.disabled=true;
  try{await confirmar(Object.fromEntries(new FormData(f)),status,choose());f.reset();f.querySelector('input[type=search]').dispatchEvent(new Event('input'));window.dispatchEvent(new Event('sicip:documentos-cambiados'));}
  catch(error){status.textContent=error.message;}finally{btn.disabled=false;}};
}
