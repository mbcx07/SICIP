import {panelPersonal} from './panel-personal.mjs'
import {movimientos} from './dotacion.mjs';
import {buscarPersona} from './persona-picker.mjs';
import {mostrarDocumento} from './documento-visor.mjs';
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fecha=v=>new Date(v).toLocaleString('es-MX',{timeZone:'America/Mazatlan',dateStyle:'short',timeStyle:'medium',hour12:false});
const folio=r=>'MD-'+String(r.id).padStart(6,'0');
const api=(suffix='',data)=>window.SICIPCentral.api('/api/recepcion/dotacion'+suffix,data?{method:'POST',body:JSON.stringify(data)}:{});
const celdas=r=>`<td>${folio(r)}<br>${fecha(r.fecha)}</td><td>${esc(r.nombre)}<br>${esc(r.matricula)}</td><td>${esc(r.subcomision)}<br>${esc(r.movimiento)}</td><td>${esc(r.tipo)}<br>${esc(r.observaciones)}</td>`;
const columnas='<th>Folio y recepción</th><th>Trabajador</th><th>Subcomisión y movimiento</th><th>Documento y observaciones</th>';
function imprimir(rows){
 const r=rows[0],id='RD-'+folio(r);
 mostrarDocumento(`<!doctype html><html lang="es"><head><style>@page{size:letter portrait;margin:14mm}body{font:12px Arial;color:#14382f}h2{border-bottom:3px solid #006747;padding-bottom:10px}img{float:left;width:48px;margin-right:12px}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #899;padding:6px;text-align:left;overflow-wrap:anywhere;white-space:pre-wrap}th{background:#e8f2ee}tr,footer{break-inside:avoid}footer{display:flex;justify-content:space-between;padding-top:70px}span{width:44%;border-top:1px solid;text-align:center;padding-top:6px}</style></head><body>
 <img src="/imss-logo.svg"><b>INSTITUTO MEXICANO DEL SEGURO SOCIAL</b><br>OOAD Baja California Sur · Departamento de Personal
 <h2>Relación de movimientos de dotación · ${id}</h2>
 <p>Derivación del ${fecha(r.derivado)} · Hora de La Paz · ${rows.length} movimiento(s)</p>
 <p>Para ${esc(r.destino_nombre)} · ${esc(r.destino)}</p>
 <table><thead><tr>${columnas}</tr></thead><tbody>${rows.map(x=>'<tr>'+celdas(x)+'</tr>').join('')}</tbody></table>
 <footer><span>Entrega<br>${esc(r.emisor_nombre)} · ${esc(r.emisor)}</span><span>Recibe<br>${esc(r.destino_nombre)} · ${esc(r.destino)}</span></footer></body></html>`,{titulo:'Relación '+id});
}
window.SICIPDotacion=button=>{
 const d=panelPersonal('dotacion',button,'Recepción de movimientos de dotación',`
 <style>
 [data-sicip-module-panel=dotacion] {
   & .dot-grid {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:12px;margin-bottom:12px}
   & .dot-grid>* {min-width:0}
   & .dot-bar {display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:10px 0}
   & .dot-bar label {width:min(100%,320px);margin:0}
   & .dot-bar small {margin-right:auto;color:#49635b}
   & h3 {text-align:left!important;font-size:18px!important;margin:0 0 14px!important;color:#00543e}
   & button:not([role=option]) {width:fit-content!important;max-width:100%!important;min-width:0!important;flex:0 0 auto!important;height:auto!important;min-height:38px!important;padding:8px 14px!important;font-size:14px!important;line-height:1.3!important;margin:0!important;border-radius:8px!important}
   & input[type=checkbox] {width:18px!important;height:18px!important;min-height:0!important}
   & :is(input:not([type=checkbox]),select,textarea) {font-size:15px!important;padding:9px!important;min-height:42px!important;box-sizing:border-box;max-width:100%}
   & textarea {height:42px;resize:vertical}
   & [data-catalogo]:empty {display:none}
   & .coverage-card {min-width:0;max-width:100%;box-sizing:border-box}
 }
 </style>
 <form class="coverage-card">
 <h3>Nueva recepción</h3>
 <div class="dot-grid">
 <label>Subcomisión<select required name="subcomision"><option value="">Selecciona…</option>${Object.keys(movimientos).map(m=>'<option value="'+m+'">'+(['Becas','Escalafón'].includes(m)?'Subcomisión Mixta de ':'')+m+'</option>').join('')}</select></label>
 <label>Movimiento<select required disabled name="movimiento"></select></label></div>
 <p data-catalogo></p>
 <fieldset disabled style="border:0;min-width:0;padding:0">
 <div class="dot-grid"><div data-worker></div><div data-to></div></div>
 <div class="dot-grid">
 <label>Tipo de documento<input required maxlength="150" name="tipo"></label>
 <label>Observaciones<textarea maxlength="2000" name="observaciones"></textarea></label>
 </div>
 <div class="dot-bar"><small>Al guardar se registra la fecha y hora de La Paz.</small>
 <button class="primary" type="submit">Registrar recepción</button></div></fieldset></form>
 <p role="status" aria-live="polite"></p>
 <div class="coverage-card"><h3>Relaciones de derivación</h3>
 <div class="dot-bar" style="align-items:end"><label>Filtrar por destinatario<select data-filter></select></label>
 <button data-group class="primary">Relacionar e imprimir</button><button data-refresh>Actualizar</button></div>
 <div class="central-table-wrap" style="overflow:auto"><table><thead><tr><th>Relacionar</th>${columnas}<th>Derivar a</th><th>Relación</th></tr></thead><tbody></tbody></table></div>
 <button data-more hidden>Ver anteriores</button></div>`);
 const $=s=>d.querySelector(s),form=$('form'),fields=form.elements,sub=fields.subcomision,mov=fields.movimiento;
 const status=$('[role=status]'),filter=$('[data-filter]'),group=$('[data-group]');
 let worker=buscarPersona($('[data-worker]')),dest=buscarPersona($('[data-to]'),{label:'Derivar a · matrícula, nombre o plaza'});
 let rows=[],key=crypto.randomUUID(),batch='',selected='';
 sub.onchange=()=>{
  const opts=movimientos[sub.value]||[];
  mov.replaceChildren(new Option('Selecciona…',''),...opts.map(x=>new Option(x,x)));
  mov.disabled=!opts.length;
  if(opts.length===1)mov.value=opts[0];
  $('[data-catalogo]').textContent=sub.value&&!opts.length?'Catálogo de movimientos pendiente para esta subcomisión.':'';
  mov.onchange();
 };
 mov.onchange=()=>{
  $('fieldset').disabled=!mov.value;
  if(sub.value==='Escalafón')$('[data-catalogo]').textContent=mov.value.startsWith('Solicitud de cambio')?'Para personal con plaza escalafonaria.':'';
 };
 sub.onchange();
 function render(){
  const list=rows.filter(r=>!filter.value||r.destino===filter.value);
  $('tbody').innerHTML=list.map(r=>`<tr><td>${!r.relacion&&r.emisor===window.SICIPCentral.user.matricula?'<input type="checkbox" aria-label="Relacionar '+folio(r)+'" value="'+r.id+'">':'—'}</td>${celdas(r)}<td>${esc(r.destino_nombre)} · ${esc(r.destino)}</td><td>${r.relacion?'<button data-print="'+esc(r.relacion)+'">Reimprimir</button><br>'+fecha(r.derivado):'Pendiente'}</td></tr>`).join('')||'<tr><td colspan="7">Sin movimientos registrados.</td></tr>';
  d.querySelectorAll('[data-print]').forEach(b=>b.onclick=async()=>{
   try{imprimir(await api('?relacion='+encodeURIComponent(b.dataset.print)));}catch(e){status.textContent=e.message;}
  });
 }
 async function load(more=false){
  const found=await api(more?'?antes='+rows.at(-1).id:'');
  rows=more?rows.concat(found):found;
  const prev=filter.value;
  filter.replaceChildren(new Option('Todos',''),...Array.from(new Map(rows.map(r=>[r.destino,r.destino_nombre])),([id,n])=>new Option(n+' · '+id,id)));
  filter.value=prev;
  $('[data-more]').hidden=found.length<100;render();
 }
 const refresh=more=>load(more).catch(e=>status.textContent='No se pudo actualizar el historial. '+e.message);
 filter.onchange=render;
 $('[data-refresh]').onclick=()=>refresh(false);
 $('[data-more]').onclick=()=>refresh(true);
 form.onsubmit=async e=>{
  e.preventDefault();
  if(!worker.selected||!dest.selected){status.textContent='Selecciona al trabajador y al destinatario de las listas.';return;}
  const data={...Object.fromEntries(new FormData(form)),matricula:worker.selected.matricula,destino:dest.selected.matricula,request_key:key};
  $('fieldset').disabled=sub.disabled=mov.disabled=true;
  try{
   const r=await api('',data);
   key=crypto.randomUUID();
   status.textContent=folio(r)+' · Recibido el '+fecha(r.fecha)+' · Pendiente de relacionar para '+r.destino_nombre;
   fields.tipo.value=fields.observaciones.value='';
   worker=buscarPersona($('[data-worker]'));sub.onchange();filter.value='';await refresh(false);
  }catch(e){status.textContent=e.message;}
  finally{sub.disabled=mov.disabled=false;mov.onchange();}
 };
 group.onclick=async()=>{
  const ids=Array.from(d.querySelectorAll('tbody input:checked'),x=>Number(x.value));
  if(!ids.length||new Set(rows.filter(r=>ids.includes(r.id)).map(r=>r.destino)).size!==1){status.textContent='Selecciona movimientos para un mismo destinatario.';return;}
  if(selected!==ids.join()){selected=ids.join();batch=crypto.randomUUID();}
  group.disabled=true;
  try{
   const items=await api('',{ids,request_key:batch});
   status.textContent='Relación RD-'+folio(items[0])+' registrada. Puedes reimprimirla desde el historial.';
   await refresh(false);imprimir(items);
  }catch(e){status.textContent=e.message;}
  finally{group.disabled=false;}
 };
 refresh(false);
};

export function bandejaDotacion(target){
 const panel=document.createElement('section');
 panel.className='coverage-card';
 panel.innerHTML='<h2>Movimientos de dotación derivados a mi cuenta</h2><div></div><p role="status"></p><button type="button">Consultar relaciones</button>';
 target.append(panel);
 const list=panel.querySelector('div'),button=panel.querySelector('button'),status=panel.querySelector('p');
 let before=0;
 button.onclick=async()=>{
  button.disabled=true;
  try{
   const rows=await api('?recibidas=1&antes='+before);
   if(!before)list.replaceChildren();
   status.textContent=!before&&!rows.length?'Sin relaciones asignadas.':'';
   for(const r of rows){
    const b=document.createElement('button');
    b.type='button';b.textContent='RD-'+folio(r)+' · '+fecha(r.derivado)+' · '+r.emisor_nombre+' · '+r.cantidad+' movimiento(s)';
    b.onclick=async()=>{
     try{imprimir(await api('?recibidas=1&relacion='+encodeURIComponent(r.relacion)));}
     catch(e){status.textContent=e.message;}
    };
    list.append(b);
   }
   before=rows.length===50?rows.at(-1).id:0;
   button.textContent=before?'Ver anteriores':'Actualizar relaciones';
  }catch(e){status.textContent=e.message;}
  finally{button.disabled=false;}
 };
}
