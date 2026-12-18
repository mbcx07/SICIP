import {flujo,imprimirRelacion} from './pd44-relaciones.mjs';
import catalogo from './pd44-catalogo.json' with {type:'json'};
import {vincularBusquedaTrabajador} from './trabajador-search-client.mjs'
import {mostrarDocumento} from './documento-visor.mjs';
import {mountCalculoPD44} from './pd44-calculo-client.mjs';
import {displayName} from './domain.mjs';
import {OPERACIONES,ESTADOS,REPORTES,conceptosPD44,quincenaFecha} from './pd44-domain.mjs';
import {pd44HTML} from './pd44-print.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S=()=>window.SICIPCentral,A=(p,opt)=>S().api(p,opt),post=(p,d)=>A(p,{method:'POST',body:JSON.stringify(d)}),options=(map,current='')=>Object.entries(map).map(([k,v])=>`<option value="${esc(k)}" ${k===current?'selected':''}>${esc(v)}</option>`).join('');
export async function openPD44(button){
 const p=document.createElement('section');p.className='sicip-coberturas personal-module';p.dataset.sicipModulePanel='pd44';p.innerHTML='<header class="coverage-head"><div><p>Departamento de Personal</p><h1>Reclamaciones · Inclusión y exclusión</h1><p>PD44 · Formato 1A74-009-141</p></div><button type="button" data-new disabled>Nueva reclamación</button></header><p data-message role="status" aria-live="polite"></p><div data-body></div>';window.SICIPModuleHost.mount(p,button);const body=p.querySelector('[data-body]'),status=p.querySelector('[data-message]');let rows=[],cfg,cuts,view='list',selected,page=0,more=false,busy=false,drawRows;
 const msg=(t,error=false)=>{status.textContent=t;if(error)status.scrollIntoView({block:'nearest'});status.className=error?'coverage-alert coverage-error':'coverage-note';};
 const create=p.querySelector('[data-new]');
 async function work(fn,b){if(busy)return;busy=true;create.disabled=true;msg('');if(b)b.disabled=true;try{await fn();}catch(e){msg(e.message,true);}finally{busy=false;if(b)b.disabled=false;create.disabled=!cfg?.permisos.capturar;}}
 const field=(name,label,value='',type='text',required=true)=>`<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${required?'required':''} ${type==='text'?'maxlength="250"':''}></label>`;
 const area=(name,label,value='',required=false,max=4000)=>`<label>${esc(label)}<textarea name="${name}" maxlength="${max}" ${required?'required':''}>${esc(value)}</textarea></label>`;
 const getData=f=>Object.fromEntries(new FormData(f));
 window.addEventListener('sicip:unidades-cambiadas',()=>{if(p.isConnected&&view==='list'&&cfg){selection.clear();page=0;loadList();}});
 const filters=new URLSearchParams(),selection=new Map();
 let total=0,sequence=0,units=[];
 const unitOptions=()=>units.map(u=>`<option value="${esc(u.clave)}">${esc(u.nombre)}</option>`).join('');
 async function refresh(){
  const seq=++sequence;
  const data=await A('/api/pd44?'+filters+'&page='+page);
  if(seq!==sequence)return false;
  rows=data.reclamaciones;more=data.mas;total=data.total;return true;
 }
 function deadline(r){
  if(r.estado!=='EN_REVISION'||!r.payload.asignacion?.fecha)return '';
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mazatlan'}).format(new Date());
  const days=45-Math.floor((Date.parse(today)-Date.parse(r.payload.asignacion.fecha))/86400000);
  return `<b style="color:${days<=0?'#ad1837':days<=10?'#905400':'#00654c'}">${days<0?'Vencida · '+(-days)+' días':days===0?'Vence hoy':days+' días restantes'}</b>`;
 }
 async function loadList(){
  view='list';create.hidden=!cfg.permisos.capturar;
  body.innerHTML='<p role="status">Consultando reclamaciones…</p>';
  try{if(await refresh()&&p.isConnected&&view==='list')list();}
  catch(error){
   if(view!=='list'||!p.isConnected)return;
   msg(error.message,true);
   body.innerHTML='<button type="button">Reintentar consulta</button>';
   body.querySelector('button').onclick=loadList;
  }
 }
 function list(){
  msg('');view='list';create.hidden=!cfg.permisos.capturar;const perms=cfg.permisos;
  body.innerHTML=`<style>
  .pd-list{background:white;border:1px solid #dae5df;border-radius:16px;padding:16px;min-width:0}
  .pd-list .pd-filters{display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr;gap:12px}
  .pd-list label,.pd-list input,.pd-list select{min-width:0;max-width:100%}
  .pd-list .pd-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:14px 0}
  .pd-list .pd-scroll{overflow:auto;border-radius:12px;scrollbar-color:#80ac9b #eef5f2;max-height:64vh}
  .pd-list .pd-scroll table{table-layout:fixed;width:100%;min-width:920px;border-collapse:collapse;font-size:13px}
  .pd-list .pd-scroll :is(td,th){padding:11px 6px;text-align:center;vertical-align:middle;white-space:normal;overflow-wrap:anywhere;line-height:1.35}
  .pd-list th{position:sticky;top:0;background:#00543e;color:white}
  .pd-list td{border-bottom:1px solid #deeae4}
  .pd-list tr:nth-child(even){background:#f5f9f7}
  .pd-list .pd-scroll input[type=checkbox],.pd-list input[type=checkbox]{width:18px;height:18px;min-height:0;accent-color:#00644b;vertical-align:middle}
  .pd-list small,.pd-list td b{display:block;margin-top:4px}
  .pd-list small{color:#45645b;font-size:12px}
  @media(max-width:950px){.pd-list .pd-filters{grid-template-columns:1fr 1fr}}
  @media(max-width:580px){.pd-list .pd-filters{grid-template-columns:1fr}.pd-list{padding:10px}}
  </style><section class="pd-list"><form class="pd-filters">
  <label>Trabajador, matrícula, folio o motivo<input type="search" name="q" autocomplete="off"></label>
  <label>Analista<input type="search" name="analista" placeholder="Nombre o matrícula"></label>
  <label>Unidad<select name="unidad"><option value="">${perms.central?'Preferencia de SICIP':'Mi unidad'}</option>${perms.central?'<option value="todas">Todas las unidades</option>':''}${perms.admin?'<option value="pendiente">Sin unidad vinculada</option>':''}${unitOptions()}</select></label>
  <label>Estado<select name="estado"><option value="">Todos</option>${options(ESTADOS)}</select></label></form>
  <div class="pd-bar"><strong data-count></strong><button data-reset>Limpiar filtros</button>
  ${perms.analiza?'<button data-mine>Asignadas a mí</button>':''}
  <button data-export>Exportar página</button><button data-refresh>Actualizar</button></div>
  <div class="pd-bar"><b data-n></b><button data-clear>Desmarcar</button><button data-send="OOAD">Enviar al OOAD e imprimir relación</button>
  ${perms.recibe?'<button data-send="ASIGNAR">Derivar a analista</button>':''}
  ${perms.analiza?'<button data-send="UNIDAD">Devolver a unidad</button>':''}
  </div><div data-job></div><div data-saved role="status"></div>${perms.admin?`<form data-link class="pd-bar"><label>Unidad de origen<select required><option value="">Seleccionar…</option>${unitOptions()}</select></label><button>Vincular folios seleccionados</button></form>`:''}<div class="pd-scroll"></div>
  <div class="pd-bar"><button data-prev>Anterior</button><span data-page></span><button data-next>Siguiente</button></div></section>`;
  const el=s=>body.querySelector(s),f=el('form');
  for(const [k,v] of filters)if(f.elements[k])f.elements[k].value=v;
  vincularBusquedaTrabajador(f.elements.q,{notify:false,onSelect:change});
  vincularBusquedaTrabajador(f.elements.analista,{notify:false,onSelect:change});
  f.elements.q.placeholder='Nombre, matrícula, folio o motivo';
  f.elements.analista.placeholder='Nombre o matrícula del analista';
  const sync=()=>{
   el('[data-n]').textContent=selection.size+' seleccionados';
   el('[data-all]').checked=rows.length>0&&rows.every(r=>selection.has(r.id));
   for(const b of body.querySelectorAll('[data-send]'))b.disabled=!selection.size;
  };
  function draw(){
   if(el('[data-link]'))el('[data-link]').style.display=filters.get('unidad')==='pendiente'?'flex':'none';
   el('[data-count]').textContent=total.toLocaleString('es-MX')+(total===1?' reclamación':' reclamaciones');
   el('[data-page]').textContent='Página '+(page+1)+' de '+Math.max(1,Math.ceil(total/100));
   el('[data-prev]').disabled=!page;el('[data-next]').disabled=!more;
   el('.pd-scroll').innerHTML=`<table><thead><tr><th style="width:5%"><input type="checkbox" data-all aria-label="Seleccionar página"></th><th style="width:12%">Folio · Alta</th><th style="width:21%">Trabajador</th><th style="width:16%">Unidad</th><th style="width:10%">Concepto</th><th style="width:14%">Analista</th><th style="width:15%">Seguimiento</th><th style="width:7%">Ver</th></tr></thead><tbody>
   ${rows.map((r,i)=>{
    const d=r.payload,s=r.snapshot;
    return `<tr><td><input type="checkbox" data-i="${i}" aria-label="Seleccionar ${r.folio}" ${selection.has(r.id)?'checked':''}></td>
     <td><b>${r.folio}</b><small>${esc(r.created_at.length>10?new Date(r.created_at).toLocaleDateString('es-MX',{timeZone:'America/Mazatlan'}):r.created_at.split('-').reverse().join('/'))}</small></td>
     <td>${esc(s.nombre||'Sin identificar')}<small>${esc(r.matricula)}</small></td><td>${esc(s.unidad_nombre||s.adscripcion||'Por validar')}</td>
     <td title="${esc(d.motivo)}">${esc(d.concepto||'—')}</td><td>${esc(d.respondio?.nombre||d.asignacion?.nombre||d.operativo||d.analista_previo||'—')}</td>
     <td>${esc(ESTADOS[r.estado])}${deadline(r)}${['UNIDAD','ASIGNAR','OOAD'].map(k=>d[k]&&(k!=='ASIGNAR'||perms.central)?'<button type="button" data-reprint="'+esc(d[k])+'">Reimprimir · '+({OOAD:'OOAD',ASIGNAR:'Analista',UNIDAD:'Unidad'})[k]+'</button>':'').join('')}<small>${esc(d.resolucion||'')}</small></td><td><button data-open="${i}">Ver</button></td></tr>`;
   }).join('')}</tbody></table>${rows.length?'':'<p>Sin resultados para estos filtros.</p>'}`;
   el('.pd-scroll').scrollTop=0;
   const mark=(i,v)=>{const r=rows[i];if(v)selection.set(r.id,r);else selection.delete(r.id);sync();};
   el('[data-all]').onchange=e=>{const v=e.target.checked;body.querySelectorAll('[data-i]').forEach(x=>{x.checked=v;mark(x.dataset.i,v);});};
   body.querySelectorAll('[data-i]').forEach(x=>x.onchange=()=>mark(x.dataset.i,x.checked));
   body.querySelectorAll('[data-open]').forEach(x=>x.onclick=()=>work(()=>detail(rows[x.dataset.open].uuid),x));
   body.querySelectorAll('[data-reprint]').forEach(b=>b.onclick=()=>work(async()=>imprimirRelacion(await flujo('relacion?codigo='+encodeURIComponent(b.dataset.reprint))),b));
   sync();
  }
  draw();
  if(!perms.capturar)msg('Tu cuenta necesita una unidad de servicio asignada para registrar reclamaciones.',true);
  let timer;
  async function reload(){try{if(await refresh()&&view==='list'&&f.isConnected)draw();}catch(error){msg(error.message,true);}}
  function change(){
   sequence++;filters.delete('mias');for(const [k,v] of new FormData(f))filters.set(k,v);
   page=0;selection.clear();el('[data-job]').replaceChildren();clearTimeout(timer);timer=setTimeout(reload,220);
  }
  f.oninput=change;f.onsubmit=e=>{e.preventDefault();change();};
  el('[data-reset]').onclick=()=>{f.reset();change();};
  if(el('[data-mine]'))el('[data-mine]').onclick=()=>{f.reset();f.elements.estado.value='EN_REVISION';change();filters.set('mias','1');};
  if(el('[data-link]'))el('[data-link]').onsubmit=e=>{e.preventDefault();const unidad=e.target.querySelector('select').value;
   work(async()=>{await flujo('vincular',{unidad,casos:[...selection.values()].map(({id,version})=>({id,version}))});selection.clear();await reload();},e.submitter);};
  el('[data-prev]').onclick=()=>{page--;reload();};el('[data-next]').onclick=()=>{page++;reload();};
  el('[data-refresh]').onclick=()=>{selection.clear();reload();};
  el('[data-clear]').onclick=()=>{selection.clear();el('[data-job]').replaceChildren();draw();};
  el('[data-export]').onclick=()=>{
   const csv=[['Folio','Matrícula','Trabajador','Unidad','Concepto','Motivo','Elaboró','Analista','Estado','Respuesta'],...rows.map(r=>[r.folio,r.matricula,r.snapshot.nombre,r.snapshot.unidad_nombre,r.payload.concepto,r.payload.motivo,r.creator,r.payload.respondio?.nombre||r.payload.asignacion?.nombre||r.payload.analista_previo,ESTADOS[r.estado],r.payload.conclusion])];
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv.map(row=>row.map(x=>'"'+String(x??'').replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));a.download='Reclamaciones.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  body.querySelectorAll('[data-send]').forEach(b=>b.onclick=()=>{
   const action=b.dataset.send,job=el('[data-job]');
   const chosen=[...selection.values()],expected={OOAD:'ENVIADA',ASIGNAR:'RECIBIDA_PERSONAL',UNIDAD:'ATENDIDA'}[action];
   const wrong=chosen.filter(r=>r.estado!==expected),missing=chosen.filter(r=>!r.snapshot.unidad_clave);
   const folios=items=>items.slice(0,5).map(r=>r.folio).join(', ')+(items.length>5?'…':'');
   let warning='';
   if(!chosen.length)warning='Selecciona al menos un folio.';
   else if(chosen.length>500)warning='Selecciona hasta 500 folios por relación.';
   else if(wrong.length)warning='Selecciona únicamente folios en estado «'+ESTADOS[expected]+'». Revisa '+folios(wrong)+'.';
   else if(action!=='ASIGNAR'&&missing.length)warning='Falta vincular la unidad de '+folios(missing)+'. '+(perms.admin?'Usa el filtro «Sin unidad vinculada» para asignarla.':'Solicita la vinculación a Administración.');
   else if(action!=='ASIGNAR'&&new Set(chosen.map(r=>r.snapshot.unidad_clave)).size>1)warning='La relación requiere una sola unidad. Filtra por unidad y selecciona sus folios.';
   job.innerHTML=`<dialog style="width:min(90vw,540px);border:1px solid #ccdcd5;border-radius:16px;color:#123d33" aria-labelledby="pd-job-title"><form>
    <h3 id="pd-job-title">${esc(b.textContent)}</h3>
    <p>${chosen.length} folio(s) · ${esc([...new Set(chosen.map(r=>r.snapshot.unidad_nombre||r.snapshot.unidad_clave||'Sin unidad'))].join(', '))}</p>
    <div style="max-height:20vh;overflow:auto">${chosen.map(r=>esc(r.folio)).join(', ')}</div>
    ${!warning&&action==='ASIGNAR'?'<label>Derivar a · nombre o matrícula del analista<input name="analista" required list="pd-analistas"></label><datalist id="pd-analistas"></datalist>':''}
    <p role="alert" style="color:#932238">${esc(warning)}</p>
    <div class="coverage-actions">${warning?'':'<button class="primary">Confirmar e imprimir relación</button>'}<button type="button">${warning?'Revisar selección':'Cancelar'}</button></div></form></dialog>`;
   const dialog=job.querySelector('dialog'),form=dialog.querySelector('form'),cancel=form.querySelector('[type=button]');
   cancel.onclick=()=>dialog.close();dialog.oncancel=e=>{if(cancel.disabled)e.preventDefault();};
   dialog.onclose=()=>dialog.remove();dialog.showModal();
   if(form.elements.analista)wirePicker(form.elements.analista,form.querySelector('datalist'),()=>cfg.corte||S().current?.id);
   form.onsubmit=e=>{e.preventDefault();if(warning)return;work(async()=>{
    cancel.disabled=true;
    let result;
    try{
     if(typeof window.qrcode!=='function')throw Error('No se cargó el generador de QR. Recarga la página antes de enviar.');
     result=await flujo(action,{casos:chosen.map(({id,version})=>({id,version})),analista:form.elements.analista?.value});
    }catch(error){form.querySelector('[role=alert]').textContent=error.message;cancel.disabled=false;return;}
    dialog.close();selection.clear();sync();
    const saved=el('[data-saved]');
    saved.innerHTML=`Relación registrada · ${result.cantidad} folio(s). <button type="button">Volver a imprimir relación</button>`;
    const retry=saved.querySelector('button');
    retry.onclick=()=>work(()=>imprimirRelacion(result.relacion),retry);
    try{imprimirRelacion(result.relacion);}catch{msg('La relación quedó registrada. Usa «Volver a imprimir relación» sin repetir el envío.',true);}
    await reload();
   },e.submitter);};
  });
 }
 async function wirePicker(input,list,corte){let seq=0,timer;input.oninput=()=>{const ticket=++seq;clearTimeout(timer);timer=setTimeout(async()=>{if(input.value.length<2)return;try{const found=await A('/api/pd44/personas?corte='+encodeURIComponent(corte())+'&q='+encodeURIComponent(input.value));if(ticket===seq)list.innerHTML=found.map(x=>`<option value="${esc(x.matricula)}">${esc(x.nombre)}</option>`).join('');}catch(e){msg(e.message,true);}},200);};}
 function original(existing){
  sequence++;view='form';
  const d=existing?.payload||{},key=crypto.randomUUID(),corte=existing?.corte||cfg.corte||S().current?.id;
  create.hidden=true;
  body.innerHTML=`<section data-lookup class="coverage-card"><h2>Nueva reclamación PD44</h2>
    <div class="coverage-picker">${field('matricula','Matrícula, nombre o plaza')}</div>
    <div class="coverage-actions"><button type="button" data-cancel>Volver</button></div>
    </section><div data-capture></div>`;
  const lookup=body.querySelector('[data-lookup]'),mat=lookup.querySelector('input'),target=body.querySelector('[data-capture]');
  lookup.querySelector('[data-cancel]').onclick=loadList;
  vincularBusquedaTrabajador(mat,{corte:()=>corte,notify:false,onSelect:person=>work(async()=>{
   mat.disabled=true;
   msg('Cargando datos del trabajador…');
   try{
    const {persona,corte:base}=await A('/api/pd44/trabajador?'+new URLSearchParams({matricula:person.matricula,corte}));
    if(!lookup.isConnected)return;
    if(!persona)throw Error('No se pudo consultar el padrón. Vuelve a seleccionar al trabajador.');
    msg('');
    render(persona,base);
   }finally{mat.disabled=false;}
  })});
  mat.placeholder='Matrícula, nombre o plaza';
  mat.focus();
  if(existing)render(existing.snapshot,{id:corte,quincena:existing.quincena});
  function render(persona,base){
   lookup.hidden=true;
   const choose=(name,label,values,value)=>`<label>${label}<select name="${name}" required><option value="">Seleccionar…</option>${options(Object.fromEntries(values.map(v=>[v,v])),value)}</select></label>`;
   const unidad=d.dependencia||persona.adscripcion;
   target.innerHTML=`<form class="coverage-card"><h2>${esc(persona.nombre)}</h2>
    <p>Matrícula ${esc(persona.matricula)} · ${esc(persona.categoria)} · Padrón ${esc(base.quincena)}</p>
    <div class="coverage-grid">
    ${cfg.permisos.admin&&units.length?`<label>Unidad que elabora<select name="unidad" required><option value="">Seleccionar…</option>${unitOptions()}</select></label>`:''}
    ${choose('dependencia','Adscripción',[...new Set([unidad,...catalogo.ADSCRIP].filter(Boolean))],unidad)}
    ${field('pago','Falta de pago',d.pago,'text',false)}
    ${field('descuento','Descuento indebido',d.descuento,'text',false)}
    ${field('del','Del',d.del,'date')}${field('al','Al',d.al,'date')}
    ${choose('concepto','Concepto reclamado',conceptosPD44,d.concepto)}
    ${choose('anio','Año de incidencia',Array.from({length:new Date().getFullYear()-2016},(_,i)=>String(2018+i)),d.anio)}
    ${choose('soporte','Documentos que anexa',catalogo.ANEXA,d.soporte)}
    </div>${area('motivo','Motivo de la reclamación',d.motivo,true)}
    <div class="coverage-grid">${field('jefe','Jefe de la dependencia · nombre o matrícula',d.jefe)}
    <label>Elabora<input value="${esc(S().user.nombre)} · ${esc(S().user.matricula)}" readonly></label></div>
    <div class="coverage-actions"><button class="primary">Registrar documento</button>
    <button type="button" data-back>${existing?'Cancelar':'Cambiar trabajador'}</button></div></form>`;
   const f=target.querySelector('form'),x=f.elements;
   if(x.unidad)x.unidad.value=existing?.snapshot.unidad_clave||cfg.permisos.unidad||'';
   x.jefe.readOnly=!!existing;
   if(!existing)vincularBusquedaTrabajador(x.jefe,{corte:()=>corte,notify:false});
   x.del.min='2018-01-01';x.al.min=d.del||x.del.min;
   x.del.onchange=()=>{x.al.min=x.del.value||x.del.min;x.anio.value=x.del.value.slice(0,4);};
   f.querySelector('[data-back]').onclick=()=>{if(existing)return list();target.replaceChildren();lookup.hidden=false;mat.value='';mat.dispatchEvent(new Event('input'));mat.focus();};
   f.addEventListener('invalid',e=>{
    const label=e.target.closest('label')?.firstChild?.textContent;
    msg('Revisa '+(label||'el campo indicado')+'. '+e.target.validationMessage,true);
   },true);
   f.onsubmit=e=>{e.preventDefault();work(async()=>{
    const input={...getData(f),levanta:S().user.matricula,original:true,matricula:persona.matricula,corte,request_key:key};
    let r=existing?await post('/api/pd44/'+existing.uuid+'/accion',{version:existing.version,accion:'EDITAR',payload:input}):await post('/api/pd44',input);
    if(['BORRADOR','DEVUELTA'].includes(r.estado)){
     try{r=await post('/api/pd44/'+r.uuid+'/accion',{version:r.version,accion:'ENVIAR'});}
     catch(err){await detail(r.uuid);throw Error('Folio '+r.folio+' guardado. Comprueba el envío a Personal antes de imprimir. '+err.message);}
    }
    await detail(r.uuid);
    if(r.estado==='ENVIADA')body.querySelector('[data-print]').click();
   },e.submitter);};
  }
 }
 function capture(existing=null){if(!existing||existing.payload.original)return original(existing);view='form';const d=existing?.payload||{};let source=null,step=1,key=crypto.randomUUID();
 body.innerHTML=`<nav class="pm-tabs" aria-label="Pasos"><span data-step>1. Trabajador y base de datos</span></nav><form data-lookup class="coverage-card"><h2>1. Identifica al trabajador y la incidencia</h2><div class="coverage-grid">${field('matricula','Trabajador · nombre o matrícula',existing?.matricula||'')}${field('del','Inicio de incidencia',d.del||'','date')}${field('al','Fin de incidencia',d.al||'','date')}<label>Base histórica<select name="corte"><option value="">Automática según inicio de incidencia</option>${cuts.map(c=>`<option value="${c.id}" ${c.id===existing?.corte?'selected':''}>${esc(c.quincena)} · ${esc(c.source_name)}</option>`).join('')}</select></label></div>${area('motivo_fuente','Justificación si eliges una base de otra quincena',d.motivo_fuente,false,500)}<datalist id="pd44-people"></datalist><p data-source></p><button type="submit" class="primary">Buscar y continuar</button><button type="button" data-cancel>Volver</button></form><div data-capture></div>`;
 const lookup=body.querySelector('form'),result=body.querySelector('[data-capture]');if(existing){lookup.matricula.readOnly=true;lookup.corte.disabled=true;}lookup.matricula.setAttribute('list','pd44-people');wirePicker(lookup.matricula,body.querySelector('datalist'),()=>lookup.corte.value||cfg.corte||S().current?.id);lookup.querySelector('[data-cancel]').onclick=loadList;
 lookup.onsubmit=e=>{e.preventDefault();work(async()=>{const q=quincenaFecha(lookup.del.value);source=await A('/api/pd44/trabajador?matricula='+encodeURIComponent(lookup.matricula.value)+'&quincena='+q+(lookup.corte.value?'&corte='+encodeURIComponent(lookup.corte.value):''));if(source.sin_corte){source=null;throw Error('No existe una base para '+q+'. Carga esa quincena o selecciona otro corte y justifica su uso.');}if(source.fuente_distinta&&!lookup.motivo_fuente.value.trim())throw Error('Justifica el uso de la base de otra quincena.');lookup.querySelector('[data-source]').textContent=source.persona.nombre+' · '+source.persona.categoria+' · '+source.persona.adscripcion+' · Base '+source.corte.quincena;for(const i of lookup.querySelectorAll('input,select,textarea'))i.disabled=true;lookup.querySelector('[type=submit]').hidden=true;drawForm();},lookup.querySelector('[type=submit]'));};
 function drawForm(){step=2;body.querySelector('[data-step]').textContent='2. Solicitud y responsables';result.innerHTML=`<form class="coverage-card"><h2>2. Datos de la solicitud</h2><div class="coverage-grid"><label>Solicitud de<select name="operacion" required><option value="">Seleccionar…</option>${options(OPERACIONES,d.operacion)}</select></label>${field('concepto','Concepto o contador',d.concepto||'')}${field('quincena_proceso','Quincena de proceso · AAAAQQQ',d.quincena_proceso||'')}${field('anexos','Número de anexos documentales',d.anexos||0,'number',false)}${field('ooad','OOAD · número y descripción',d.ooad||'03 Baja California Sur')}${field('dependencia','Nombre de la dependencia',d.dependencia||source.persona.adscripcion)}</div><datalist id="pd44-conceptos">${conceptosPD44.map(c=>`<option value="${c}">`).join('')}</datalist><p>Quincena de incidencia: <b>${quincenaFecha(lookup.del.value)}</b>. Los conceptos heredados de PD44 son referencias; no implican una regla de cálculo validada.</p>${area('motivo','Motivo de la reclamación',d.motivo,true)}${area('fundamento','Fundamento normativo o contractual',d.fundamento,true,1500)}${area('soporte','Documentos de soporte que acompañan',d.soporte,false,1000)}<div class="coverage-grid">${field('pago','Falta de pago · descripción',d.pago||'','text',false)}${field('descuento','Descuento indebido · descripción',d.descuento||'','text',false)}${field('jefe','Jefe de dependencia · buscar nombre o matrícula',d.jefe||'')}</div><datalist id="pd44-boss"></datalist><p>El trabajador y su categoría se recuperan del padrón. Las firmas se recaban en el documento impreso.</p><p class="coverage-note">Después de guardar puedes preparar los campos SIAP con el tabulador diario de la quincena de incidencia. No equivale a un pago autorizado.</p><div class="coverage-actions"><button type="submit" class="primary">Revisar solicitud</button><button type="button" data-edit-source>Cambiar trabajador o fechas</button></div></form>`;
 const form=result.querySelector('form');form.concepto.setAttribute('list','pd44-conceptos');form.jefe.setAttribute('list','pd44-boss');wirePicker(form.jefe,result.querySelector('#pd44-boss'),()=>source.corte.id);if(existing)form.jefe.readOnly=true;
 form.querySelector('[data-edit-source]').onclick=()=>{for(const i of lookup.querySelectorAll('input,select,textarea'))i.disabled=false;if(existing)lookup.corte.disabled=true;lookup.querySelector('[type=submit]').hidden=false;result.replaceChildren();};
 form.onsubmit=e=>{e.preventDefault();const input={...getData(form),matricula:lookup.matricula.value,corte:source.corte.id,del:lookup.del.value,al:lookup.al.value,motivo_fuente:lookup.motivo_fuente.value,request_key:key};const summary=document.createElement('section');summary.className='coverage-card';summary.innerHTML=`<h2>3. Revisa antes de guardar</h2><p>${esc(source.persona.nombre)} · ${esc(input.matricula)}</p><p>${esc(OPERACIONES[input.operacion])} · ${esc(input.concepto)} · ${esc(input.del)} al ${esc(input.al)}</p><p>Base ${esc(source.corte.quincena)} · Proceso ${esc(input.quincena_proceso)}</p><p>${esc(input.motivo)}</p><button type="button" data-save class="primary">Guardar borrador en SICIP</button><button type="button" data-back>Corregir</button>`;form.hidden=true;result.appendChild(summary);summary.querySelector('[data-back]').onclick=()=>{summary.remove();form.hidden=false;};summary.querySelector('[data-save]').onclick=e=>work(async()=>{const r=existing?await post('/api/pd44/'+existing.uuid+'/accion',{version:existing.version,accion:'EDITAR',payload:input}):await post('/api/pd44',input);await detail(r.uuid);msg('Borrador '+r.folio+' guardado en línea.');},e.currentTarget);};
 }
 }
 async function detail(id){const r=await A('/api/pd44/'+id);selected=r;view='detail';create.hidden=!cfg.permisos.capturar;const d=r.payload;body.innerHTML=`<section class="coverage-card"><div class="coverage-head"><h2>${esc(r.folio)} · ${esc(ESTADOS[r.estado])}</h2><button type="button" data-back>Volver</button></div><h3>${esc(r.snapshot.nombre)}</h3><p>Matrícula ${esc(r.matricula)} · ${esc(r.snapshot.categoria)} · ${esc(r.snapshot.adscripcion)}</p><p>${esc(OPERACIONES[d.operacion]||'Reclamación')} · concepto ${esc(d.concepto)} · ${esc(d.del)} al ${esc(d.al)}</p><p>Base ${esc(r.quincena)} · Incidencia ${esc(d.quincena_incidencia)}${d.quincena_proceso?" · Proceso "+esc(d.quincena_proceso):""}</p><p>${esc(d.motivo)}</p><p>${esc(d.fundamento)}</p>${d.original?`<p>Adscripción: ${esc(d.dependencia)} · Año de incidencia: ${esc(d.anio)} · Anexos: ${esc(d.soporte)}</p><p>Falta de pago: ${esc(d.pago||'—')} · Descuento indebido: ${esc(d.descuento||'—')}</p><p>Levantó: ${esc(d.levanta)} · Registró en SICIP: ${esc(r.creator)}</p>`:''}<p>${esc(r.analisis.mensaje)}</p>${(r.payload.calculos||[]).map(x=>`<details><summary>Análisis guardado · reporte ${x.indice+1}</summary><p>${esc(x.categoria)} · ${esc(x.base)} · tarifa de quincena ${esc(x.tabulador.quincena)}</p><p>${esc(x.tabulador.nombre)} · preparado ${esc(x.fecha)}</p><p>Cifra de control ${esc(x.campos['CIFRA CONTROL'])} · suma sin redondear ${esc(x.control_exacto)}</p><p>${esc(x.formula_control)}. Los valores son campos de captura SIAP; no representan pago neto.</p></details>`).join('')}<div class="coverage-actions"><button type="button" data-print>Imprimir 1A74-009-141</button>${['BORRADOR','DEVUELTA'].includes(r.estado)?'<button type="button" data-edit>Editar</button><button type="button" data-action="ENVIAR">Enviar a Personal</button>':''}${r.estado==='ENVIADA'?'<button type="button" data-receive>Registrar entrega física</button>':''}${cfg.permisos.analista&&r.estado==='RECIBIDA_PERSONAL'?'<button type="button" data-action="REVISAR">Iniciar revisión</button>':''}${cfg.permisos.autorizar&&r.estado==='EN_REVISION'?'<button type="button" data-action="PROCEDENTE">Procedente</button><button type="button" data-action="IMPROCEDENTE">Improcedente</button>':''}${cfg.permisos.siap&&r.estado==='PROCEDENTE'?'<button type="button" data-action="ACTUALIZAR_SIAP">Registrar actualización SIAP</button>':''}${cfg.permisos.autorizar&&['IMPROCEDENTE','ACTUALIZADA_SIAP'].includes(r.estado)?'<button type="button" data-action="CONCLUIR">Concluir</button>':''}${cfg.permisos.analista&&['ENVIADA','RECIBIDA_PERSONAL','EN_REVISION'].includes(r.estado)?'<button type="button" data-action="DEVOLVER">Devolver</button>':''}${['BORRADOR','DEVUELTA','ENVIADA'].includes(r.estado)?'<button type="button" data-action="CANCELAR">Cancelar</button>':''}</div><div data-action-form></div><small data-version>Versión ${r.version}. Consulta compartida en línea.</small></section>${cfg.permisos.analista||cfg.permisos.analiza?'<section class="coverage-card" data-reports></section>':''}<section class="coverage-card"><h2>Bitácora</h2><div data-history></div></section>`;
 body.querySelector('[data-back]').onclick=()=>work(async()=>{selection.clear();page=0;await refresh();list();});body.querySelector('[data-edit]')?.addEventListener('click',()=>capture(r));body.querySelector('[data-receive]')?.addEventListener('click',e=>work(async()=>{await post('/api/seguimiento/recepcion',{folio:r.folio,matricula:r.matricula});await detail(id);msg('Entrega registrada; se generó el aviso al trabajador.');},e.currentTarget));
 body.querySelector('[data-print]').onclick=()=>{const q=window.qrcode(0,'M');q.addData(r.folio);q.make();mostrarDocumento(pd44HTML(r,{qr:`<img alt="QR del folio" src="${q.createDataURL(6,24)}">`}),{titulo:'Solicitud 1A74-009-141'});};
 body.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{const action=b.dataset.action,target=body.querySelector('[data-action-form]');target.innerHTML=`<form class="coverage-card"><h3>${esc(b.textContent)}</h3>${['DEVOLVER','CANCELAR'].includes(action)?area('motivo','Motivo', '',true,1000):''}${['PROCEDENTE','IMPROCEDENTE'].includes(action)?area('resolucion','Resolución',d.resolucion,true,2000)+field('atencion','Fecha de atención',d.atencion||'','date'):''}${action==='ACTUALIZAR_SIAP'?field('referencia_siap','Referencia de captura efectiva en SIAP')+'<label><input type="checkbox" name="confirmado" required> Confirmo que la actualización ya se realizó en SIAP</label>':''}${action==='CONCLUIR'?area('conclusion','Conclusión',d.conclusion,true):''}<button type="submit">Confirmar</button><button type="button" data-dismiss>Cerrar</button></form>`;const f=target.querySelector('form');f.querySelector('[data-dismiss]').onclick=()=>target.replaceChildren();f.onsubmit=e=>{e.preventDefault();work(async()=>{await post('/api/pd44/'+r.uuid+'/accion',{...getData(f),confirmado:f.elements.namedItem('confirmado')?.checked===true,accion:action,version:r.version});await detail(id);msg('Movimiento guardado.');},f.querySelector('[type=submit]'));};});
 const history=await A('/api/pd44/'+id+'/eventos');
 body.querySelector('[data-history]').innerHTML='<ol>'+history.map(h=>`<li>${esc(h.fecha)} · ${esc(h.actor)} · ${esc(h.accion)}<details><summary>Ver detalle</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(JSON.stringify(JSON.parse(h.detalle),null,2))}</pre></details></li>`).join('')+'</ol>';
 if(d.original){
  const assigned=r.estado==='EN_REVISION'&&d.asignacion?.matricula===S().user.matricula;
  const target=body.querySelector('[data-action-form]');
  body.querySelectorAll('[data-action]').forEach(b=>{
   if(!['ENVIAR','CANCELAR'].includes(b.dataset.action)||d.historico)b.remove();
  });
  if(!r.created_at||r.estado==='VALIDAR')body.querySelector('[data-print]')?.remove();
  if(!cfg.permisos.recibe)body.querySelector('[data-receive]')?.remove();
  if(cfg.permisos.analiza&&r.estado==='RECIBIDA_PERSONAL')msg('Selecciona el folio en la bandeja y pulsa Derivar a analista.');
  const box=document.createElement('section');target.before(box);
  box.innerHTML=`<h3>Seguimiento de la reclamación</h3>
   <p>Unidad de origen · ${esc(r.snapshot.unidad_nombre||'Por identificar')}</p>
   <p>Elaboró · ${esc(r.snapshot.elaboro||r.creator||'Sin identificar')} · Analista · ${esc(d.asignacion?.nombre||d.analista_previo||'Sin asignar')}</p>
   ${d.asignacion?`<p>Asignación · ${esc(d.asignacion.fecha)} · ${deadline(r)}</p>`:''}
   ${d.recepcion_previa>'0000-00-00'?'<p>Recepción original · '+esc(d.recepcion_previa)+'</p>':''}
   ${d.resolucion?`<h3>${esc(d.resolucion)}</h3><p>${esc(d.conclusion)}</p><p>${esc(d.causa)} · ${esc(d.atencion)} · Respondió ${esc(d.respondio?.nombre||d.operativo||d.analista_previo)}</p>`:''}
   <div class="coverage-actions">${[['OOAD','Envío al OOAD'],['ASIGNAR','Derivación a analista'],['UNIDAD','Retorno a unidad']].map(([k,label])=>d[k]&&(k!=='ASIGNAR'||cfg.permisos.central)?`<button data-code="${esc(d[k])}">Imprimir · ${label}</button>`:'').join('')}</div>
   ${assigned?`<form class="coverage-card"><div class="coverage-grid">
    <label>Resolución<select name="resultado"><option>Procedente</option><option>Improcedente</option><option>Previamente pagada</option></select></label>
    <label>Quincena de pago (AAAAQQQ)<input name="quincena" maxlength="7" required></label></div>
    ${area('respuesta','Respuesta para el trabajador','',true,2000)}
    <button class="primary">Concluir análisis y notificar al trabajador</button></form>`:''}`;
  box.querySelectorAll('[data-code]').forEach(b=>b.onclick=()=>work(async()=>imprimirRelacion(await flujo('relacion?codigo='+b.dataset.code)),b));
  if(assigned){
   const f=box.querySelector('form');
   f.elements.resultado.onchange=()=>{f.elements.quincena.required=f.elements.resultado.value==='Procedente';};
   f.onsubmit=e=>{e.preventDefault();work(async()=>{
    await flujo('resolver',{casos:[{id:r.id,version:r.version}],...getData(f)});
    selection.clear();await detail(id);msg('Respuesta registrada. La notificación se agregó a la cola de SICIP.');
   },e.submitter);};
  }
  if(!assigned||d.historico)body.querySelector('[data-reports]')?.remove();
  if(d.historico||!assigned)return;
 }
 if(!d.original&&(d.asignacion||cfg.permisos.analista&&['RECIBIDA_PERSONAL','EN_REVISION'].includes(r.estado))){
  const box=document.createElement('section')
  box.className='coverage-card'
  body.querySelector('[data-action-form]').before(box)
  box.innerHTML='<h3>Asignación de analista</h3><p>'+esc(d.asignacion?d.asignacion.nombre+' · '+d.asignacion.fecha:'Sin asignar')+'</p>'
  if(cfg.permisos.analista&&['RECIBIDA_PERSONAL','EN_REVISION'].includes(r.estado)){
   const form=document.createElement('form')
   box.append(form)
   form.innerHTML='<div class="coverage-grid"><div class="coverage-picker"><label>Buscar analista por matrícula o nombre<input autocomplete="off" required></label><div class="coverage-results"></div></div>'+field('derivacion','Fecha de derivación',new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Mazatlan'}).format(new Date()),'date')+'</div><button type="submit">Guardar asignación</button>'
   const input=form.querySelector('input')
   let mat=''
   input.addEventListener('input',()=>{mat=''})
   vincularBusquedaTrabajador(input,{list:form.querySelector('.coverage-results'),corte:()=>cfg.corte||S().current?.id,notify:false,onSelect:p=>{mat=p.matricula;input.value=displayName(p.nombre)+' · '+mat}})
   form.onsubmit=e=>{e.preventDefault();work(async()=>{
    if(!mat)throw Error('Selecciona una coincidencia del padrón.')
    await post('/api/pd44/'+id+'/accion',{accion:'ASIGNAR',version:r.version,analista:mat,derivacion:form.elements.derivacion.value})
    await detail(id);msg('Asignación guardada.')
   },form.querySelector('button'))}
  }
 }
 if(body.querySelector("[data-reports]")){reportForm(r);if(['BORRADOR','DEVUELTA','ENVIADA','RECIBIDA_PERSONAL','EN_REVISION'].includes(r.estado))await mountCalculoPD44(body.querySelector('[data-reports]'),r,{api:A,onSaved:detail});}
 }
 function reportForm(r){const target=body.querySelector('[data-reports]');target.innerHTML=`<h2>Uso exclusivo de Personal del OOAD</h2><p>Captura del analista. Las cifras de control e importes no se calculan sin reglas y tabulador validados.</p><form>${Object.entries(REPORTES).map(([g,fields])=>`<details><summary>${{fijos:'Conceptos fijos',historicos:'Histórico de acumulados',una_vez:'Conceptos por una vez'}[g]}</summary>${Array.from({length:5},(_,i)=>`<fieldset><legend>Reporte ${i+1}</legend><div class="coverage-grid">${fields.map((f,j)=>field(g+'_'+i+'_'+j,f,r.payload.reportes?.[g]?.[i]?.[f]||'','text',false).replace('maxlength="250"','maxlength="120"')).join('')}</div></fieldset>`).join('')}</details>`).join('')}${area('observaciones','Observaciones',r.payload.observaciones,false,2000)}<button type="submit">Guardar reportes</button></form>`;const f=target.querySelector('form');f.querySelector('button').disabled=!['BORRADOR','DEVUELTA','ENVIADA','RECIBIDA_PERSONAL','EN_REVISION'].includes(r.estado);f.onsubmit=e=>{e.preventDefault();work(async()=>{const values=getData(f),reportes={};for(const [g,fields]of Object.entries(REPORTES))reportes[g]=Array.from({length:5},(_,i)=>Object.fromEntries(fields.map((field,j)=>[field,values[g+'_'+i+'_'+j]])));await post('/api/pd44/'+r.uuid+'/accion',{accion:'REPORTES',version:r.version,reportes,observaciones:values.observaciones});await detail(r.uuid);msg('Reportes guardados.');},f.querySelector('button'));};}
 create.onclick=()=>{
  if(!cfg?.permisos.capturar||busy)return;
  msg('');
  try{capture();}catch(error){msg(error.message,true);}
 };
 async function init(){
  create.disabled=true;
  body.innerHTML='<p role="status">Preparando Reclamaciones…</p>';
  try{
   const [config,catalog]=await Promise.all([A('/api/pd44/config'),A('/api/unidades/catalogo')]);
   cfg=config;cuts=[];
   units=catalog.filter(x=>x.activo&&(cfg.permisos.central||x.clave===cfg.permisos.unidad));
   create.disabled=!cfg.permisos.capturar;
   create.hidden=create.disabled;
   msg('');
   await loadList();
  }catch(error){
   msg(error.message,true);
   body.innerHTML='<button type="button">Reintentar carga</button>';
   body.querySelector('button').onclick=init;
  }
 }
 await init();
 const timer=setInterval(async()=>{if(!p.isConnected){clearInterval(timer);return;}if(document.hidden||busy)return;try{if(view==='detail'){const r=await A('/api/pd44/'+selected.uuid);if(r.version!==selected.version){const n=body.querySelector('[data-version]');if(n)n.textContent='Hay una versión nueva ('+r.version+'). Vuelve a abrir el folio antes de guardar.';}}}catch(e){msg('No se pudo actualizar la consulta: '+e.message,true);}},5000);
}
