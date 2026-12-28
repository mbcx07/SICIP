import {buscarPersona} from './persona-picker.mjs';
import {mostrarDocumento} from './documento-visor.mjs';
const api=(path,opts)=>window.SICIPCentral.api('/api/recepcion/'+path,opts);
const post=(path,data)=>api(path,{method:'POST',body:JSON.stringify(data)});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const zona='America/Mazatlan';

export const avisoOOAD = '<p role="note" style="margin:8px 0;padding:10px 14px;border-left:4px solid #00654b;border-radius:6px;background:#edf7f2;color:#164738;font-size:15px;line-height:1.45;text-align:left">Para tramitar el envío de documentos al OOAD, escribe <strong>OOAD</strong> en el campo «Derivar a».</p>';

export function ofrecerDerivacion(button){
 if(!button||button._derivar)return;
 const panel=document.createElement('section');
 panel.className='sicip-coberturas coverage-card';
 panel.innerHTML=`<div data-elegir><div data-picker></div>${avisoOOAD}<small>La derivación es opcional. Si eliges un destino, el envío se realiza al guardar.</small></div>
 <p role="status" data-resultado-derive aria-live="polite"></p>`;
 if(button.id==='sicip-recep-guardar-btn')button.parentElement.before(panel);
 else button.before(panel);
 const wrap=panel.querySelector('[data-elegir]'),status=panel.querySelector('[role=status]');
 const picker=buscarPersona(wrap.querySelector('[data-picker]'),{label:'Derivar a · nombre o matrícula',ooad:true});
 button._derivar=()=>{
  if(!picker.input.value.trim())return null;
  const dest=picker.selected;
  if(!dest||dest.matricula===window.SICIPCentral.user.matricula){
   status.textContent='Selecciona a otra persona de la lista o escribe OOAD.';
   picker.input.focus();throw Error(status.textContent);
  }
  panel.inert=true;status.textContent='Guardando la recepción…';
  const request_key=crypto.randomUUID();
  return {
   cancelar(){panel.inert=false;status.textContent='No se confirmó la recepción. Revisa antes de reintentar.';},
   async enviar(saved){
    const folio=saved.folio;
    try{
     status.textContent='Documento recibido. Enviando a '+dest.nombre+'…';
     const row=saved.id?saved:await post('acuse-derivable',{folio});
     const result=await post('envios',{request_key,destino:dest.matricula,documentos:[{id:row.id,version:row.version}]});
     status.textContent='Documento '+folio+' derivado a '+result.destino_nombre+' · Remesa '+result.folio+'. '+(result.advertencia||'');
     if(result.puede_cancelar)status.append(botonCancelar(result.folio,status));
    }catch(error){
     status.textContent='Recepción guardada · '+folio+'. Derivación sin confirmar. '+error.message+' Revisa Documentos recibidos y Mis derivaciones antes de volver a derivar. No repitas la recepción.';
    }finally{
     panel.inert=false;picker.input.value='';picker.input.dispatchEvent(new Event('input'));
     if(!button.isConnected&&panel.isConnected){wrap.remove();}
    }
   }
  };
 };
}

export function informeDiario(fecha,rows){
 const e=rows[0],ooad=e.destino==='OOAD';
 return `<!doctype html><html lang="es"><head><title>Derivaciones · ${esc(fecha)}</title><style>
 @page{size:letter portrait;margin:13mm}body{margin:0;font:10pt Arial;color:#172f2a}
 header{border-bottom:2px solid #00563f;padding-bottom:9px}img{height:54px;float:left;margin-right:14px}h1{font-size:16pt;margin:5px 0;color:#00563f}
 table{border-collapse:collapse;width:100%;font-size:9pt;table-layout:fixed}th,td{padding:6px;border:1px solid #9daea9;overflow-wrap:anywhere}th{background:#edf5f2}th:first-child{width:5%}th:nth-child(2){width:17%}
 tr,footer{break-inside:avoid}footer{display:flex;gap:35px;text-align:center;padding-top:70px}footer div{flex:1;border-top:1px solid;padding:6px}
 </style></head><body><header><img src="/imss-logo.svg" alt="IMSS"><b>OOAD Baja California Sur · Departamento de Personal</b>
 <h1>Relación de documentos derivados</h1>${esc(fecha.split('-').reverse().join('/'))} · ${rows.length} documento(s) · ${new Set(rows.map(x=>x.remesa)).size} remesa(s)</header>
 <p>Entrega · ${esc(e.emisor_nombre)} · ${esc(e.emisor)}<br>Destino · ${esc(e.destino_nombre)} ${ooad?'':'· '+esc(e.destino)}</p>
 <table><thead><tr><th>N.º</th><th>Remesa y hora</th><th>Folio y documento</th><th>Trabajador</th><th>Periodo</th><th>Estado</th></tr></thead><tbody>
 ${rows.map((item,i)=>{const r=item.snapshot;return `<tr><td>${i+1}</td><td>${esc(item.remesa)}<br>${new Date(item.fecha).toLocaleTimeString('es-MX',{timeZone:zona,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}</td><td>${esc(r.folio)}<br>${esc(r.tipo)}</td><td>${esc(r.nombre)}<br>${esc(r.matricula)}</td><td>${esc(r.inicio)} al ${esc(r.fin)}</td><td>${esc(item.estado.replaceAll('_',' '))}</td></tr>`;}).join('')}</tbody></table>
 <footer><div>Entrega · Firma<br>${esc(e.emisor_nombre)} · ${esc(e.emisor)}<br>${esc(e.emisor_cargo)}</div><div>Recibe · Firma<br>${ooad?'OOAD · Nombre y matrícula':esc(e.destino_nombre)+' · '+esc(e.destino)}<br>${esc(e.destino_cargo)}</div></footer></body></html>`;
}

export function montarReporte(target,verEnvio){
 const section=document.createElement('section');
 section.className='coverage-card';
 section.innerHTML=`<h2>Mis derivaciones</h2><p>Elige la fecha de envío y el destinatario para reunir las remesas del día. Los QR individuales siguen disponibles en Remesas y carga de trabajo.</p>
 <div class="coverage-grid"><label>Fecha de derivación<input type="date" data-dia-envio></label><label>Destinatario<select data-destino-envio></select></label>
 <button type="button" data-imprimir-dia class="primary" disabled>Imprimir relación</button><button type="button" data-review disabled>Consultar o cancelar oficios</button></div><div data-oficios></div><p role="status"></p>`;
 const date=section.querySelector('input'),select=section.querySelector('select'),print=section.querySelector('button'),status=section.querySelector('[role=status]');
 target.querySelector('[data-shipments]').closest('section').before(section);
 date.value=new Date().toLocaleDateString('en-CA',{timeZone:zona});
 const review=section.querySelector('[data-review]'),list=section.querySelector('[data-oficios]');
 let seq=0;
 async function actualizar(){
  const n=++seq,old=select.value;review.disabled=true;list.replaceChildren();
  print.disabled=true;select.disabled=true;
  try{
   status.textContent='Consultando envíos…';
   const {destinos}=await api('mis-derivaciones?fecha='+date.value);
   if(n!==seq)return;
   select.replaceChildren(new Option('Seleccionar destinatario',''),...destinos.map(d=>new Option(d.nombre+' · '+d.destino+' ('+d.cantidad+')',d.destino)));
   select.value=destinos.some(x=>x.destino===old)?old:'';
   select.disabled=!destinos.length;review.disabled=print.disabled=!select.value;list.replaceChildren();
   status.textContent=destinos.length?'':'No realizaste derivaciones en esta fecha.';
  }catch(e){if(n===seq)status.textContent=e.message;}
 }
 date.onchange=()=>{select.value='';actualizar();};
 select.onchange=()=>{review.disabled=print.disabled=!select.value;list.replaceChildren();};
 review.onclick=()=>consultar(true);
 print.onclick=()=>consultar(false);
 async function consultar(revisar){
  const fecha=date.value,destino=select.value,rows=[];
  date.disabled=select.disabled=review.disabled=print.disabled=true;status.textContent='Consultando derivaciones…';
  try{
   let desdeId=0;
   do{
    const page=await api('mis-derivaciones?'+new URLSearchParams({fecha,destino,desdeId}));
    rows.push(...page.documentos);desdeId=page.siguiente;
   }while(desdeId);
   if(!rows.length)throw Error('No hay documentos para estos filtros.');
   if(revisar){
    list.replaceChildren();
    for(const folio of new Set(rows.map(x=>x.remesa))){
     const b=document.createElement('button');b.type='button';b.textContent='Abrir oficio '+folio;
     b.onclick=()=>verEnvio(folio,()=>target._refresh()).catch(e=>status.textContent=e.message);
     const line=document.createElement('div')
     line.append(b)
     if(rows.filter(x=>x.remesa===folio).every(x=>x.estado==='ASIGNADO'))line.append(botonCancelar(folio,status))
     list.append(line)
    }
    status.textContent='Abre un oficio para revisar sus acuses. Solo se pueden cancelar oficios sin acuses ni devoluciones.';
    return;
   }
   status.textContent=rows.length+' documento(s) en la relación.';
   mostrarDocumento(informeDiario(fecha,rows),{titulo:'Relación diaria de derivaciones'});
  }catch(e){status.textContent=e.message;}finally{date.disabled=select.disabled=review.disabled=print.disabled=false;}
 };
 return actualizar;
}

export function botonCancelar(folio,status){
 const b=document.createElement('button')
 b.type='button'
 b.dataset.cancelarDerivacion=folio
 b.textContent='Cancelar derivación '+folio
 b.style.cssText='margin:4px;color:#92223c;background:white;border:1px solid #bb8490'
 b.onclick=async()=>{
  b.disabled=true
  const path='envios/'+encodeURIComponent(folio)
  try{
   const info=await api(path)
   if(!info.puede_cancelar)throw Error('La derivación ya cambió o tiene acuses. Revisa el historial del oficio.')
   const docs=info.documentos
   const detalle=docs.slice(0,6).map(d=>d.snapshot.folio).join(', ')+(docs.length>6?'…':'')
   const motivo=window.prompt('Cancelar el oficio completo '+folio+' a '+info.destino_nombre+' ('+docs.length+' documentos).\n'+detalle+'\nSe restaurará la recepción anterior. Escribe el motivo de cancelación.')
   if(motivo===null)return
   if(motivo.trim().length<3||motivo.trim().length>500)throw Error('Escribe un motivo de 3 a 500 caracteres.')
   const result=await post(path,{accion:'CANCELAR',motivo:motivo.trim()})
   if(!result.cancelado)throw Error('No se confirmó la cancelación. Consulta el oficio.')
   b.remove()
   status.textContent='Derivación '+folio+' cancelada. Los documentos se pueden volver a derivar.'
   window.dispatchEvent(new Event('sicip:documentos-cambiados'))
  }catch(e){
   if(status.contains(b))status.replaceChildren(e.message+' ',b)
   else status.textContent=e.message
  }finally{b.disabled=false}
 }
 return b
}
