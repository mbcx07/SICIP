import {mostrarDocumento} from './documento-visor.mjs';
import {vincularBusquedaTrabajador} from './trabajador-search-client.mjs';
import {formato,ajustar,esc} from './confianza-print.mjs';

const grupos={
 'Nombramiento y propuesta':'tipo Tipo|inicio Inicio de labores|fecha Elaboración|numero Número de propuesta|convocatoria Convocatoria|emision Modalidad|oficio Oficio de la Comisión|motivo Motivo|lugar Lugar|ooad OOAD|quincena Quincena de inclusión',
 'Plaza a ocupar':'unidad Unidad de servicio|puesto Clave y nombre del puesto|clave Clave de categoría|categoria Categoría|sueldo Sueldo mensual|marca Marca de ocupación|marcaTexto Descripción de marca|departamento Clave departamental|descripcion Departamento|area Área de responsabilidad|descanso Descansos|sexo Sexo señalado en la propuesta|turno Turno|claveHorario Clave de horario|horario Horario',
 'Candidato y procedencia':'nombre Nombre|origen Adscripción de origen|departamentoOrigen Clave departamental|ip Adscripción IP|procedencia Contratación de origen|claveOrigen Clave de categoría|categoriaOrigen Categoría de origen|sueldoOrigen Sueldo mensual de origen|plazaOrigen Plaza de origen|especialidad Clave de especialidad|especialidadNombre Especialidad|umf Unidad de atención médica|rfc RFC|curp CURP|nss Número de afiliación',
 'Último ocupante y titular':'anterior Matrícula anterior|nombreAnterior Nombre anterior|baja Marca de baja|motivoBaja Motivo de baja|fechaBaja Fecha de baja|titular Matrícula titular|nombreTitular Nombre titular|bajaTitular Marca de baja titular|motivoTitular Motivo de baja titular|fechaTitular Fecha de baja titular|lugarTitular Lugar de baja',
 'Firmas':'jefe Jefe de unidad|firma Titular del OOAD|desarrollo Responsable de Desarrollo de Personal'
};
const opciones={tipo:['INTERINO','DEFINITIVO'],emision:['PRIMERA','SUBSECUENTE','HORIZONTAL','NOMINACIÓN INTERINA','ARTÍCULO 15'],sexo:['Masculino','Femenino'],procedencia:['Confianza B','Definitiva','Interina','Base','Otra']};
const api=(path,data)=>window.SICIPCentral.api('/api/confianza/'+path,data?{method:'POST',body:JSON.stringify(data)}:undefined);
const btn=(id,t)=>`<button type="button" data-act="${id}">${t}</button>`;
const fmt=s=>new Date(s).toLocaleString('es-MX',{timeZone:'America/Mazatlan'});
function field(x,d){
 const [k,...label]=x.split(' '),v=d[k]??'',attr='name="'+k+'" '+(['inicio','tipo','nombre','unidad','categoria','fecha','puesto'].includes(k)?'required':'');
 return `<label>${esc(label.join(' '))}${opciones[k]?`<select ${attr}><option value="">Seleccionar…</option>${opciones[k].map(y=>`<option ${y===v?'selected':''}>${y}</option>`).join('')}</select>`:`<input ${attr} type="${['inicio','fecha'].includes(k)?'date':'text'}" maxlength="200" value="${esc(v)}">`}</label>`;
}
export function abrir(button,uuid){
 const p=document.createElement('section');p.className='sicip-coberturas personal-module';p.dataset.sicipModulePanel='confianza';
 p.innerHTML=`<header class="coverage-head"><div><h1>Confianza B</h1><p>Propuesta de ocupación · CB-14 y nombramiento · CB-15</p></div></header><div class="coverage-actions">${btn('nuevo','Nuevo registro')+btn('lista','Relación')+btn('log','Impresiones')}</div><p role="status"></p><div data-content></div>`;
 window.SICIPModuleHost.mount(p,button);
 const find=s=>p.querySelector(s),box=find('[data-content]'),msg=t=>find('[role=status]').textContent=t;
 let sec=0,dirty=false;
 async function run(fn,b){
  if(b)b.disabled=true;
  try{await fn();}catch(e){msg(e.message);find('[role=status]').scrollIntoView({block:'center'});}finally{if(b)b.disabled=false;}
 }
 function nuevo(){
  ++sec;msg('Selecciona al candidato y la plaza de destino.');
  box.innerHTML='<form class="coverage-card"><div class="coverage-grid"><label>Trabajador<input name="m" required></label><label>Plaza a ocupar<input name="p" required inputmode="numeric" pattern="[0-9]+" list="cb-plazas" autocomplete="off"><datalist id="cb-plazas"></datalist></label></div><button class="primary">Cargar datos</button></form>';
  const f=find('form'),{m,p:pl}=f.elements;
  vincularBusquedaTrabajador(m,{notify:false,onSelect:x=>m.value=x.matricula});
  let timer;
  pl.oninput=()=>{clearTimeout(timer);const v=pl.value;find('datalist').innerHTML='';if(!/^\d+$/.test(v))return;
   timer=setTimeout(()=>run(async()=>{const rows=await api('plazas?p='+v);if(pl.isConnected&&pl.value===v)find('datalist').innerHTML=rows.map(r=>`<option value="${esc(r.plaza)}">${esc(r.categoria+' · '+r.unidad)}</option>`).join('');}),180);};
  f.onsubmit=e=>{e.preventDefault();run(async()=>{const r=await api('datos?'+new URLSearchParams(new FormData(f)));if(f.isConnected)editar({uuid:crypto.randomUUID(),version:0,datos:r.datos},r.aviso);},e.submitter);};
 }
 function editar(r,note=''){
  ++sec;dirty=false;const d=r.datos;msg(note||'Revisa los datos antes de imprimir.');
  box.innerHTML=`<form><h2>${esc(d.nombre)} · ${esc(d.matricula)}</h2><p>Plaza ${esc(d.plaza)} · Corte ${esc(d.corte)}</p>${Object.entries(grupos).map(([title,fields],i)=>`<details class="coverage-card" ${i<2?'open':''}><summary><b>${title}</b></summary><div class="coverage-grid">${fields.split('|').map(x=>field(x,d)).join('')}</div></details>`).join('')}<div class="coverage-actions"><button class="primary">Guardar cambios</button>${btn('CB14','Propuesta CB-14')+btn('CB15','Nombramiento CB-15')}</div></form>`;
  const f=find('form');f.oninput=()=>dirty=true;
  f.addEventListener('invalid',e=>e.target.closest('details').open=true,true);
  const guardar=async()=>{
   if(!f.reportValidity())return false;
   if(!r.version||dirty){
    const datos={...d,...Object.fromEntries(new FormData(f))};
    f.inert=true;
    try{r=await api('guardar',{uuid:r.uuid,version:r.version,datos});dirty=false;msg('Registro guardado en línea · '+r.id);}finally{f.inert=false;}
   }
   return true;
  };
  f.onsubmit=e=>{e.preventDefault();run(guardar,e.submitter);};
  for(const b of f.querySelectorAll('[data-act]'))b.onclick=()=>run(async()=>{
   if(!await guardar()||!f.isConnected)return;
   const t=b.dataset.act,dialog=mostrarDocumento(formato(r.datos,t),{titulo:t==='CB14'?'Propuesta CB-14':'Nombramiento CB-15'});
   const print=dialog.querySelector('[data-print]'),frame=dialog.querySelector('iframe'),status=dialog.querySelector('[data-status]');
   const original=print.onclick;
   frame.addEventListener('load',()=>{try{ajustar(frame.contentDocument);}catch(e){print.disabled=true;status.textContent=e.message;}});
   print.onclick=async()=>{print.disabled=true;try{await api(t,{uuid:r.uuid,version:r.version});original();}catch(e){status.textContent=e.message;}finally{print.disabled=false;}};
  },b);
 }
 async function lista(log){
  const token=++sec;msg('Consultando…');box.innerHTML='';
  const rows=await api(log?'impresiones':'historial');if(token!==sec)return;
  box.innerHTML=`<div class="coverage-card"><h2>${log?'Solicitudes de impresión':'Relación de Confianza B'}</h2><div class="coverage-actions"><input type="search" placeholder="Matrícula, nombre, plaza u operador" aria-label="Buscar"><input type="date" aria-label="Fecha del registro">${btn('excel','Excel')+btn('reporte','Imprimir relación')}</div><div style="overflow:auto"></div></div>`;
  const fecha=find('[type=date]'),search=find('[type=search]'),table=box.querySelector('[style]');
  const titles=['Registro','Matrícula','Nombre','Plaza','Categoría','Unidad','Tipo','Inicio','Quincena','Documento','Operador','Fecha'];
  const values=r=>[r.numero||r.id,...['matricula','nombre','plaza','categoria','unidad','tipo','inicio','quincena'].map(k=>r.datos[k]||''),r.accion||'Ambos',r.operador,fmt(r.fecha||r.actualizado)];
  let filtered;
  const html=actions=>`<table><thead><tr>${titles.map(t=>'<th>'+t+'</th>').join('')}${actions?'<th>Acciones</th>':''}</tr></thead><tbody>${filtered.map((r,i)=>`<tr>${values(r).map(v=>'<td>'+esc(v)+'</td>').join('')}${actions?`<td data-i="${i}">${btn('edit','Abrir')+btn('del','Eliminar')}</td>`:''}</tr>`).join('')}</tbody></table>`;
  const draw=()=>{filtered=rows.filter(r=>values(r).join(' ').toLowerCase().includes(search.value.trim().toLowerCase())&&(!fecha.value||new Date(r.fecha||r.actualizado).toLocaleDateString('en-CA',{timeZone:'America/Mazatlan'})===fecha.value));msg(filtered.length+' registros');table.innerHTML=html(!log);};
  search.oninput=fecha.onchange=draw;draw();
  table.onclick=e=>{const b=e.target.closest('button');if(!b)return;const r=filtered[b.closest('td').dataset.i];if(b.dataset.act==='edit')editar(r);else if(confirm('¿Eliminar de la relación el registro de '+r.datos.nombre+'? Se conserva la bitácora.'))run(async()=>{await api('eliminar',{uuid:r.uuid,version:r.version});await lista(false);},b);};
  const title='Confianza B · '+(log?'Solicitudes de impresión':'Relación de propuestas y nombramientos');
  find('[data-act=reporte]').onclick=()=>mostrarDocumento(`<style>@page{size:letter landscape;margin:10mm}body{font:12px Arial}img{height:58px;float:left;margin-right:20px}h2{color:#00563f}table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:9px}th,td{border:1px solid #999;padding:4px;overflow-wrap:anywhere}th{background:#e3eee8}tr{break-inside:avoid}</style><img src="/imss-logo.svg"><b>INSTITUTO MEXICANO DEL SEGURO SOCIAL</b><br>OOAD Baja California Sur · Departamento de Personal<h2>${title}</h2>${html(false)}`,{titulo:title});
  find('[data-act=excel]').onclick=e=>run(async()=>{
   if(!window.XLSX)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='/sicip-central/vendor/xlsx.full.min.js';s.onload=ok;s.onerror=()=>no(Error('No se pudo cargar Excel.'));document.head.append(s);});
   const X=window.XLSX,w=X.utils.book_new(),s=X.utils.aoa_to_sheet([['IMSS · OOAD Baja California Sur · Departamento de Personal'],[title],titles,...filtered.map(values)]);
   if(!log)filtered.forEach((r,i)=>{s['A'+(i+4)].l={Target:location.origin+'/?confianza='+r.uuid,Tooltip:'Abrir en SICIP'};});
   s['!cols']=titles.map(t=>({wch:['Nombre','Operador','Unidad','Categoría','Registro'].includes(t)?36:20}));s['!autofilter']={ref:'A3:L'+(3+filtered.length)};
   X.utils.book_append_sheet(w,s,'Confianza B');X.writeFile(w,'Confianza-B.xlsx');
  },e.target);
 }
 for(const b of p.querySelectorAll(':scope > .coverage-actions button'))b.onclick=()=>{if(dirty&&!confirm('¿Salir sin guardar los cambios?'))return;dirty=false;run(()=>b.dataset.act==='nuevo'?nuevo():lista(b.dataset.act==='log'),b);};
 if(uuid)run(async()=>{const row=(await api('historial')).find(r=>r.uuid===uuid);if(row)editar(row);else msg('Registro no disponible.');});
 else nuevo();
}
