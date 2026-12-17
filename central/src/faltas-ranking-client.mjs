import {mostrarDocumento} from './documento-visor.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export async function mountRanking(target,{onSelect}={}){if(target.dataset.rankingMounted)return;target.dataset.rankingMounted='1';target.innerHTML='<h3>Trabajadores con más días de falta</h3><p>Consulta general de las fuentes disponibles. Se cuenta una sola falta por trabajador y fecha.</p><form data-ranking-form><div class="sicip-flow-row3"><label>Periodo<select name="ambito"><option value="ANIO">Año / mes</option><option value="HISTORICO">Vida laboral disponible</option><option value="RANGO">Rango de fechas</option></select></label><label>Año<select name="anio"></select></label><label>Mes<select name="mes"><option value="0">Todos los meses</option>'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">'+new Date(2026,i,1).toLocaleDateString('es-MX',{month:'long'})+'</option>').join('')+'</select></label></div><div class="sicip-flow-row3"><label>Categoría actual<select name="categoria"><option value="">Todas</option></select></label><label>Unidad actual<select name="unidad"><option value="">Todas</option></select></label><label>Nombre, matrícula o plaza<input type="search" inputmode="text" name="q" placeholder="Nombre, matrícula o plaza"></label></div><div data-ranking-range class="sicip-flow-row"><label>Desde<input name="desde" type="date"></label><label>Hasta<input name="hasta" type="date"></label></div><div class="sicip-flow-actions"><label>Resultados<select name="limite"><option>10</option><option>25</option><option>50</option><option>100</option><option value="500">Hasta 500</option></select></label><button type="submit">Consultar</button><button type="reset" class="secondary">Limpiar filtros</button><button type="button" data-ranking-excel class="secondary">Exportar Excel</button><button type="button" data-ranking-print class="secondary">Imprimir / PDF</button></div></form><div data-catalog-error hidden>Los filtros de categoría y unidad no se pudieron cargar. <button type="button">Reintentar</button></div><p data-ranking-status role="status" aria-live="polite">Cargando consulta general…</p><div data-ranking-results></div><p data-ranking-note></p>';const form=target.querySelector('form'),status=target.querySelector('[data-ranking-status]'),results=target.querySelector('[data-ranking-results]');let rows=[],seq=0,timer;
 const api=p=>window.SICIPCentral.api('/api/personal/faltas/ranking'+p),f=form.elements;
 let hoy=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mazatlan'}).format(new Date())
 const fecha=iso=>iso.split('-').reverse().join('/')
 const salidas=target.querySelectorAll('[data-ranking-print],[data-ranking-excel]')
 function habilitarSalidas(ok){for(const boton of salidas)boton.disabled=!ok}
 function update(){
  const rango=f.ambito.value==='RANGO'
  f.anio.disabled=f.ambito.value!=='ANIO'
  f.mes.disabled=rango
  if(!rango){f.desde.value='';f.hasta.value=''}
 }
 function cambiar(campo){
  clearTimeout(timer)
  limpiar()
  if(campo===f.desde||campo===f.hasta){
   if(f.ambito.value!=='RANGO'){
    f.ambito.value='RANGO'
    if(campo===f.desde)f.hasta.value=hoy
    else if(f.hasta.value)f.desde.value=f.hasta.value.slice(0,4)+'-01-01'
   }
  }else if(campo===f.ambito&&campo.value==='RANGO'){
   f.desde.value=hoy.slice(0,4)+'-01-01';f.hasta.value=hoy
  }
  update()
  timer=setTimeout(load,campo===f.q?250:160)
 }
 function limpiar(){
  ++seq;rows=[];results.replaceChildren();habilitarSalidas(false)
  status.textContent='Actualizando selección…'
  target.querySelector('[data-ranking-note]').textContent=''
  const detalle=document.getElementById('sf-result')
  if(detalle?.dataset.ranking){detalle.replaceChildren();delete detalle.dataset.ranking}
 }
 async function load(){const id=++seq
 if(f.ambito.value==='RANGO'&&(!f.desde.value||!f.hasta.value||f.desde.value>f.hasta.value)){
  limpiar();status.textContent='Indica ambas fechas. Desde debe ser anterior o igual a Hasta.';return
 }
 status.textContent='Consultando faltas en línea…';try{const q=new URLSearchParams(new FormData(form))
 if(f.ambito.value!=='RANGO'){q.delete('desde');q.delete('hasta')}
 const periodo=f.ambito.value==='RANGO'?fecha(f.desde.value)+' al '+fecha(f.hasta.value):
  (f.mes.value!=='0'?f.mes.selectedOptions[0].textContent+' ':'')+(f.ambito.value==='ANIO'?f.anio.value:'histórico')
 const d=await api('?'+q);if(id!==seq||!target.isConnected)return;rows=d.resultados;habilitarSalidas(rows.length>0);status.textContent=periodo+' · Mostrando '+rows.length+' de '+d.resumen.trabajadores+' trabajadores · '+d.resumen.dias+' días de falta en la selección.';results.innerHTML='<div class="central-table-wrap"><table class="sicip-flow-table"><thead><tr><th>Posición</th><th>Trabajador</th><th>Categoría</th><th>Unidad</th><th>Días de falta</th><th>Primer registro</th><th>Último registro</th><th></th></tr></thead><tbody>'+ (rows.length?rows.map(r=>'<tr><td>'+r.posicion+'</td><td><b>'+esc(r.nombre)+'</b><br>'+esc(r.matricula)+'</td><td>'+esc(r.categoria)+'</td><td>'+esc(r.unidad_nombre)+'</td><td><strong>'+r.dias+'</strong></td><td>'+esc(r.primera)+'</td><td>'+esc(r.ultima)+'</td><td><button type="button" data-ranking-worker="'+esc(r.matricula)+'">Ver faltas</button></td></tr>').join(''):'<tr><td colspan="8">No hay faltas registradas para estos filtros.</td></tr>')+'</tbody></table></div>';results.querySelectorAll('[data-ranking-worker]').forEach(b=>b.onclick=async()=>{try{await onSelect?.(b.dataset.rankingWorker,rows.find(r=>r.matricula===b.dataset.rankingWorker),periodo);}catch(e){status.textContent=e.message;}});target.querySelector('[data-ranking-note]').textContent=d.nota;}catch(e){if(id===seq){limpiar();status.textContent=e.message;}}}
 const aviso=target.querySelector('[data-catalog-error]')
 async function catalogos(){
  const retry=aviso.querySelector('button')
  retry.disabled=true
  try{const d=await api('/catalogos'),year=d.hoy.slice(0,4),years=[...new Set([Number(year),...d.anios])].sort((a,b)=>b-a);const elegido=f.anio.value
  f.anio.innerHTML=years.map(y=>'<option '+(String(y)===year?'selected':'')+'>'+y+'</option>').join('');if(elegido)f.anio.value=elegido;f.categoria.innerHTML+=[...d.categorias].map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');f.unidad.innerHTML+=d.unidades.map(u=>'<option value="'+esc(u.unidad)+'">'+esc(u.nombre)+'</option>').join('');hoy=d.hoy;aviso.hidden=true
  }catch(e){aviso.hidden=false}finally{retry.disabled=false}
 }
 aviso.querySelector('button').onclick=async()=>{await catalogos();load()}
 form.onsubmit=e=>{e.preventDefault();clearTimeout(timer);load()}
 form.onchange=e=>{if(e.target!==f.q)cambiar(e.target)}
 form.addEventListener('input',e=>{if([f.q,f.desde,f.hasta].includes(e.target))cambiar(e.target)})
 form.onreset=()=>setTimeout(()=>{clearTimeout(timer);limpiar();update();load()},0)
 habilitarSalidas(false)
 target.querySelector('[data-ranking-excel]').onclick=async()=>{if(!window.XLSX)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/sicip-central/vendor/xlsx.full.min.js';s.onload=resolve;s.onerror=reject;document.head.append(s);});const w=window.XLSX.utils.book_new();window.XLSX.utils.book_append_sheet(w,window.XLSX.utils.json_to_sheet(rows.map(r=>({Posicion:r.posicion,Matricula:r.matricula,Nombre:r.nombre,Categoria:r.categoria,Unidad:r.unidad_nombre,'Días de falta':r.dias,Desde:r.primera,Hasta:r.ultima}))),'Consulta');window.XLSX.writeFile(w,'Control-de-Faltas.xlsx');};
 target.querySelector('[data-ranking-print]').onclick=()=>{mostrarDocumento('<!doctype html><html lang="es"><meta charset="utf-8"><title>Control de Faltas</title><style>@page{size:letter landscape;margin:12mm}body{font:11px Arial}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccd;padding:6px}button{display:none}thead{display:table-header-group}</style><h1>Control de Faltas · consulta general</h1><p>'+esc(status.textContent)+'</p>'+results.innerHTML+'<p>'+esc(target.querySelector('[data-ranking-note]').textContent)+'</p></html>');};const controller=new AbortController();window.addEventListener('sicip:faltas-cambiadas',()=>load(),{signal:controller.signal});window.addEventListener('focus',()=>{if(target.isConnected)load();},{signal:controller.signal});const interval=setInterval(()=>{if(!target.isConnected){clearInterval(interval);controller.abort();}else if(!document.hidden)load();},30000);update();await catalogos();await load();}
