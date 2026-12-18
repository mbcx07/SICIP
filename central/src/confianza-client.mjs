import {mostrarDocumento} from './documento-visor.mjs';
import {vincularBusquedaTrabajador} from './trabajador-search-client.mjs';
import {importeMensual,pesosMensuales,formato,ajustar,esc,prefijoPropuesta,sufijoPropuesta} from './confianza-print.mjs';

const grupos={
 'Nombramiento y propuesta':'tipo Tipo de nombramiento|inicio Inicio de labores|fecha Fecha de elaboración|numero Número de propuesta|convocatoria Convocatoria|emision Modalidad|oficio Oficio de la Comisión|motivo Motivo|lugar Lugar|ooad OOAD|quincena Quincena de inclusión',
 'Plaza a ocupar':'unidad Nombre de la unidad de servicio|puesto Clave y nombre del puesto|clave Clave de categoría|categoria Categoría|sueldo Sueldo mensual|marca Marca de ocupación|marcaTexto Descripción de marca|departamento Clave departamental|descripcion Departamento|area Área de responsabilidad|descanso Descansos|sexo Sexo señalado en la propuesta|turno Turno|claveHorario Clave de horario|horario Horario',
 'Candidato y procedencia':'nombre Nombre|origen Adscripción de origen|departamentoOrigen Clave departamental|ip Adscripción IP|procedencia Contratación de origen|modalidadOrigen Modalidad de Confianza B *|claveOrigen Clave de categoría|categoriaOrigen Categoría de origen|sueldoOrigen Sueldo mensual de origen|plazaOrigen Plaza de origen|especialidad Clave de especialidad|especialidadNombre Especialidad|umf Unidad de atención médica|rfc RFC|curp CURP|nss Número de afiliación',
 'Último ocupante y titular':'anterior Matrícula anterior|nombreAnterior Nombre anterior|baja Marca de baja|motivoBaja Motivo de baja|fechaBaja Fecha de baja|titular Matrícula titular|nombreTitular Nombre titular|bajaTitular Marca de baja titular|motivoTitular Motivo de baja titular|fechaTitular Fecha de baja titular|lugarTitular Lugar de baja',
 'Firmas':'jefe Jefe de unidad|firma Titular del OOAD|desarrollo Responsable de Desarrollo de Personal'
};
const opciones={tipo:['INTERINO','DEFINITIVO'],emision:['PRIMERA','SUBSECUENTE','HORIZONTAL','NOMINACIÓN INTERINA','ARTÍCULO 15'],sexo:['Masculino','Femenino'],procedencia:['Confianza B','Base','Otra'],modalidadOrigen:['Interina','Definitiva']};
const api=(path,data)=>window.SICIPCentral.api('/api/confianza/'+path,data?{method:'POST',body:JSON.stringify(data)}:undefined);
const btn=(id,t)=>`<button type="button" data-act="${id}">${t}</button>`;
const fmt=s=>new Date(s).toLocaleString('es-MX',{timeZone:'America/Mazatlan'});
function field(x,d){
 const [k,...label]=x.split(' '),v=d[k]??'',attr='name="'+k+'" '+(['inicio','tipo','nombre','unidad','categoria','fecha','puesto'].includes(k)?'required':'');
 if(k==='sueldo'||k==='sueldoOrigen')return `<label>${esc(label.join(' '))}<input ${attr} type="text" inputmode="decimal" maxlength="24" data-sueldo value="${esc(pesosMensuales(v))}"></label>`;
 if(k==='numero')return `<label>Folio de propuesta<span style="display:flex;align-items:center;gap:4px"><b>${prefijoPropuesta}</b><input name="numero" style="min-width:0" maxlength="191" value="${esc(sufijoPropuesta(v))}"></span></label>`;
 return `<label>${esc(label.join(' '))}${attr.includes('required')?' *':''}${opciones[k]?`<select ${attr}><option value="">Seleccionar…</option>${opciones[k].map(y=>`<option ${y===v?'selected':''}>${y}</option>`).join('')}</select>`:`<input ${attr} type="${['inicio','fecha'].includes(k)?'date':'text'}" maxlength="200" value="${esc(v)}">`}</label>`;
}
export function abrir(button,uuid){
 const p=document.createElement('section');p.className='sicip-coberturas personal-module';p.dataset.sicipModulePanel='confianza';
 p.innerHTML=`<header class="coverage-head"><div><h1>Confianza B</h1><p>Propuesta de ocupación · CB-14 y nombramiento · CB-15</p></div></header><div class="coverage-actions">${btn('nuevo','Nuevo movimiento')+btn('lista','Relación')+btn('log','Impresiones')+(['ADMIN','ADMINISTRADOR'].includes(window.SICIPCentral.user.rol)?btn('unidades','Unidades de servicio')+btn('firmas','Ajustes de firmas'):'')}</div><p role="status"></p><div data-content></div>`;
 window.SICIPModuleHost.mount(p,button);
 const find=s=>p.querySelector(s),box=find('[data-content]'),msg=t=>find('[role=status]').textContent=t;
 let sec=0,dirty=false;
 async function run(fn,b){
  if(b)b.disabled=true;
  try{await fn();}catch(e){msg(e.message);find('[role=status]').scrollIntoView({block:'center'});}finally{if(b)b.disabled=false;}
 }
 async function catalogoUnidades(){
  const token=++sec;box.innerHTML='';msg('Consultando unidades…');
  const data=await api('unidades');
  if(token!==sec)return;
  msg('');
  box.innerHTML=`<form class="coverage-card"><h2>Unidades de servicio · ${esc(data.quincena)}</h2>
   <p>Las correcciones se aplican a las nuevas propuestas y nombramientos de todas las plazas de la unidad. Los movimientos guardados conservan el nombre impreso.</p>
   <label>Unidad<select name="clave" required><option value="">Seleccionar unidad</option></select></label>
   <p data-base></p><label>Nombre de la unidad de servicio<input name="nombre" required maxlength="160" disabled></label>
   <div class="coverage-actions"><button type="submit" class="primary" disabled>Guardar nombre</button>
   <button type="button" data-restaurar disabled>Usar nombre del padrón</button></div></form>`;
  const form=box.querySelector('form'),{clave,nombre}=form.elements,save=form.querySelector('[type=submit]'),reset=form.querySelector('[data-restaurar]');
  const label=row=>row.clave+' · '+(row.nombre||'Sin nombre');
  for(const row of data.unidades)clave.add(new Option(label(row),row.clave));
  let row;
  const update=()=>{dirty=!!row&&nombre.value.trim()!==row.nombre;save.disabled=!dirty||!nombre.value.trim();reset.disabled=!row?.base||nombre.value===row.base;};
  clave.onchange=()=>{
   if(dirty&&!confirm('¿Descartar el nombre sin guardar?')){clave.value=row.clave;return;}
   row=data.unidades.find(r=>r.clave===clave.value);msg('');
   form.querySelector('[data-base]').textContent=row?row.plazas+' plazas · Nombre del padrón · '+(row.base||'Sin identificar'):'';
   nombre.disabled=!row;nombre.value=row?.nombre||'';update();
  };
  nombre.oninput=()=>{msg('');update();};
  reset.onclick=()=>{nombre.value=row.base;update();};
  form.onsubmit=async e=>{
   e.preventDefault();if(!dirty||box.inert)return;
   box.inert=true;
   try{
    Object.assign(row,await api('unidades',{clave:row.clave,corte:data.corte,version:row.version,nombre:nombre.value}));
    nombre.value=row.nombre;clave.selectedOptions[0].text=label(row);update();msg('Nombre guardado para la unidad '+row.clave+'.');
   }catch(error){msg(error.message);}finally{box.inert=false;}
  };
 }
 async function ajustes(){
  const token=++sec;box.innerHTML='';msg('Consultando firmas…');
  const data=await api('firmas');
  if(token!==sec)return;
  msg('');
  box.innerHTML=`<form class="coverage-card"><h2>Ajustes de firmas</h2>
   <p>Estos nombres se cargarán en los movimientos nuevos de todos los equipos. Los movimientos guardados conservarán sus firmas.</p>
   <div class="coverage-grid"><label>Titular del OOAD<input name="firma" required maxlength="100"></label>
   <label>Responsable de Desarrollo de Personal<input name="desarrollo" required maxlength="100"></label></div>
   <button type="submit" class="primary" disabled>Guardar firmas</button></form>`;
  const form=box.querySelector('form'),save=form.querySelector('button');
  const fill=()=>{for(const k of ['firma','desarrollo'])form.elements[k].value=data[k];dirty=false;save.disabled=true;};
  fill();
  form.oninput=()=>{msg('');dirty=['firma','desarrollo'].some(k=>form.elements[k].value.trim()!==data[k]);save.disabled=!dirty;};
  form.onsubmit=async e=>{
   e.preventDefault();if(!dirty||box.inert)return;
   box.inert=true;
   try{
    Object.assign(data,await api('firmas',{...Object.fromEntries(new FormData(form)),version:data.version}));
    fill();msg('Firmas guardadas para los próximos movimientos.');
   }catch(error){msg(error.message);}finally{box.inert=false;}
  };
 }
 function nuevo(){editar(null);}
 function editar(r){
  ++sec;dirty=false;msg('');
  const sections=Object.entries(grupos);
  box.innerHTML=`<section class="coverage-card">
   <h2>1. Trabajador y plaza a ocupar</h2>
   ${r?`<b>${esc(r.datos.nombre)} · Matrícula ${esc(r.datos.matricula)} · Plaza ${esc(r.datos.plaza)} · Corte ${esc(r.datos.corte)}</b>`:
   `<p>Selecciona una coincidencia o escribe la matrícula completa. Al indicar la plaza de destino, SICIP consulta el padrón automáticamente.</p>
   <div class="coverage-grid" data-picker><label>Trabajador<input name="m"></label><label>Plaza a ocupar<input name="p" inputmode="numeric" autocomplete="off" placeholder="Número de plaza" list="cb-plazas"><datalist id="cb-plazas"></datalist></label></div>
   <p data-lookup role="status" aria-live="polite"></p><button type="button" data-retry hidden>Reintentar consulta</button>`}
  </section>
  <form novalidate>
   <section class="coverage-card"><h2>2. Movimiento nominal</h2>
   <p>Revisa los datos del padrón. Selecciona el tipo de nombramiento y la fecha de inicio. Completa la clave y el nombre del puesto si no hay convocatoria. Los campos con * son obligatorios.</p>
   <p data-review></p>
   <div class="coverage-actions"><button type="submit" class="primary" data-save></button>${btn('CB14','Imprimir propuesta')+btn('CB15','Imprimir nombramiento')}</div>
   <p data-feedback role="status" aria-live="polite"></p></section>
   <fieldset style="min-width:0;border:0;padding:0;margin:0" data-fields></fieldset>
  </form>`;
  const f=box.querySelector('form'),fields=f.querySelector('fieldset'),save=f.querySelector('[data-save]'),feedback=f.querySelector('[data-feedback]');
  const prints=f.querySelectorAll('[data-act]'),lookup=box.querySelector('[data-lookup]'),retry=box.querySelector('[data-retry]');
  const m=box.querySelector('[name=m]'),pl=box.querySelector('[name=p]');
  const notice=(text,error=false)=>{feedback.textContent=text;feedback.style.color=error?'#a32028':'#00563f';};
  function actions(){
   save.textContent=r?.version?'Guardar cambios':'Registrar movimiento nominal';
   save.disabled=Boolean(r?.version&&!dirty);
   prints.forEach(b=>b.disabled=!r?.version||dirty);
  }
  function render(note=''){
   const d={...r?.datos};
   // El CB-14 guarda ambas marcas en un único valor de procedencia.
   if(opciones.modalidadOrigen.includes(d.procedencia)){
    d.modalidadOrigen=d.procedencia;
    d.procedencia='Confianza B';
   }
   fields.disabled=!r;
   fields.innerHTML=sections.map(([title,items],i)=>{
    const content=`<div class="coverage-grid">${items.split('|').map(x=>field(x,d)).join('')}</div>`;
    return i<2?`<section class="coverage-card"><h3>${title}</h3>${content}</section>`:
     `<details class="coverage-card"><summary style="cursor:pointer"><b>${title}</b> · Revisar y completar</summary>${content}</details>`;
   }).join('');
   for(const input of fields.querySelectorAll('[data-sueldo]')){
    input.onfocus=()=>{input.value=importeMensual(input.value)??input.value;input.select();};
    input.onblur=()=>{input.value=pesosMensuales(input.value);};
   }
   const origen=f.elements.procedencia,modalidad=f.elements.modalidadOrigen;
   function actualizarOrigen(){
    const confianza=origen.value==='Confianza B';
    modalidad.closest('label').style.display=confianza?'':'none';
    modalidad.required=confianza;
    modalidad.disabled=!confianza;
    if(!confianza)modalidad.value='';
   }
   origen.onchange=actualizarOrigen;
   actualizarOrigen();
   const numero=fields.querySelector('[name=numero]');
   numero.onchange=()=>{numero.value=sufijoPropuesta(numero.value);};
   const unit=fields.querySelector('[name=unidad]');
   const hint=document.createElement('small');
   hint.textContent=(d.claveUnidad?'Unidad '+d.claveUnidad+' · ':'')+'La edición aquí sólo aplica a este movimiento.';
   unit.after(hint);
   f.querySelector('[data-review]').textContent=note;
   notice(r?.version?'Registro guardado. Elige el formato que deseas imprimir.':r?'Revisa los apartados de abajo. Al registrar se habilitan las dos impresiones.':'Primero identifica al trabajador y la plaza para habilitar la captura.');
   actions();
  }
  render();
  let ticket=0,timer,plTimer,selected='',loaded='';
  if(!r){
   const key=()=>m.value.trim()+'|'+pl.value.trim();
   const consult=async()=>{
    clearTimeout(timer);
    const n=++ticket,mat=m.value.trim(),num=pl.value.trim();
    if(!f.isConnected||loaded===key())return;
    retry.hidden=true;
    if(!mat||!num||(!/^\d+$/.test(mat)&&mat!==selected)||!/^\d{1,15}$/.test(num)){
     lookup.textContent=!mat?'Indica la matrícula o busca al trabajador.':!/^\d+$/.test(mat)&&mat!==selected?'Selecciona al trabajador de la lista de coincidencias.':'Escribe el número de la plaza a ocupar.';
     return;
    }
    lookup.textContent='Consultando matrícula y plaza en el padrón…';
    try{
     const result=await api('datos?'+new URLSearchParams({m:mat,p:num}));
     if(n!==ticket||!f.isConnected)return;
     if(!result?.datos?.matricula)throw Error('No se recibió la ficha del trabajador.');
     const d=result.datos;
     r={uuid:crypto.randomUUID(),version:0,datos:d};
     render(result.aviso);loaded=key();
     lookup.textContent=[d.nombre,'Matrícula '+d.matricula,'Plaza '+d.plaza,d.categoria,d.unidad,'Quincena '+d.corte].filter(Boolean).join(' · ');
    }catch(e){if(n===ticket&&f.isConnected){r=null;loaded='';lookup.textContent=e.message;retry.hidden=false;}}
   };
   function changed(){
    clearTimeout(timer);++ticket;
    if(loaded&&key()!==loaded){
     if(box.inert)return;if(dirty&&!confirm('¿Cambiar de trabajador o plaza y descartar los cambios sin guardar?')){
      [m.value,pl.value]=loaded.split('|');selected=m.value;return;
     }
     r=null;loaded='';dirty=false;render();
    }
    if(!r){lookup.textContent='';retry.hidden=true;timer=setTimeout(consult,450);}
   }
   vincularBusquedaTrabajador(m,{notify:false,onClear:()=>{selected='';changed();},onSelect:x=>{selected=m.value=String(x.matricula);changed();consult();}});
   pl.oninput=()=>{
    changed();clearTimeout(plTimer);const v=pl.value.trim(),list=box.querySelector('datalist');list.replaceChildren();
    if(!/^\d+$/.test(v))return;
    plTimer=setTimeout(async()=>{
     try{const rows=await api('plazas?p='+v);if(pl.isConnected&&pl.value.trim()===v)list.innerHTML=rows.map(x=>`<option value="${esc(x.plaza)}">${esc(x.categoria+' · '+x.unidad)}</option>`).join('');}
     catch(e){if(!r&&pl.value.trim()===v)lookup.textContent=e.message;}
    },160);
   };
   pl.onchange=consult;retry.onclick=consult;
   pl.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();consult();}};
   save.onclick=e=>{if(!r){e.preventDefault();consult();lookup.scrollIntoView({block:'center'});}};
  }
  f.oninput=()=>{dirty=true;actions();notice('Cambios sin guardar. Guarda el movimiento antes de imprimir.');};
  f.onsubmit=async e=>{
   e.preventDefault();
   if(!r||f.inert)return;
   const missing=[...f.querySelectorAll('[required]')].filter(el=>!el.value.trim());
   if(missing.length){
    for(const el of missing){const section=el.closest('details');if(section)section.open=true;}
    const labels=missing.map(el=>el.closest('label').firstChild.textContent.replace(' *',''));
    notice('Completa estos campos para registrar el movimiento. '+labels.join(', '),true);
    missing[0].focus();missing[0].reportValidity();return;
   }
   const datos={...r.datos,...Object.fromEntries(new FormData(f))};
   for(const input of fields.querySelectorAll('[data-sueldo]')){
    const amount=importeMensual(input.value);
    if(amount===null){
     const section=input.closest('details');
     if(section)section.open=true;
     notice('Revisa el sueldo mensual. Usa hasta dos decimales, por ejemplo $12,578.88.',true);
     input.focus();return;
    }
    datos[input.name]=amount;
   }
   if(datos.procedencia==='Confianza B')datos.procedencia=datos.modalidadOrigen;
   delete datos.modalidadOrigen;
   datos.numero=prefijoPropuesta+sufijoPropuesta(datos.numero);
   box.inert=true;notice('Guardando el movimiento en SICIP…');
   try{
    r=await api('guardar',{uuid:r.uuid,version:r.version,datos});
    if(!f.isConnected)return;
    dirty=false;
    if(m){m.disabled=pl.disabled=true;clearTimeout(timer);++ticket;}
    actions();notice('Movimiento '+r.id+' registrado. Elige Imprimir propuesta o Imprimir nombramiento.');
   }catch(e){notice(e.message,true);}
   finally{box.inert=false;feedback.scrollIntoView({block:'center'});}
  };
  for(const b of prints)b.onclick=()=>run(async()=>{
   if(!r?.version||dirty||!f.isConnected)return;
   const t=b.dataset.act,dialog=mostrarDocumento(formato(r.datos,t,r),{titulo:t==='CB14'?'Propuesta CB-14':'Nombramiento CB-15'});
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
 for(const b of p.querySelectorAll(':scope > .coverage-actions button'))b.onclick=()=>{if(box.inert)return;if(dirty&&!confirm('¿Salir sin guardar los cambios?'))return;dirty=false;run(()=>b.dataset.act==='nuevo'?nuevo():b.dataset.act==='unidades'?catalogoUnidades():b.dataset.act==='firmas'?ajustes():lista(b.dataset.act==='log'),b);};
 if(uuid)run(async()=>{const row=(await api('historial')).find(r=>r.uuid===uuid);if(row)editar(row);else msg('Registro no disponible.');});
 else nuevo();
}
