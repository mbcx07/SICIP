import {saldoMes} from './especiales.mjs'
import {esAdmin} from './accesos.mjs';
import {costoCobertura,detalleCosto,pesos} from './cobertura-costos.mjs';
import {guia} from './cobertura-guia.mjs';
import {programa,motivosExtra} from './cobertura-reglas.mjs';
import {vincularBusquedaTrabajador} from './trabajador-search-client.mjs';
import {mostrarDocumento} from './documento-visor.mjs';
import './notificaciones-client.mjs';
import './recepcion-central-client.mjs';
import './pecv-worker-client.mjs';
import './personal-modules-client.mjs';
import './seguimiento-client.mjs';
import {displayName} from './domain.mjs';
import './contratacion-admin.mjs';
import {quincenaDe} from './contratacion-config.mjs';
import {horarioPlaza,TYPES,cubreDescansos,DAYS,ordenSemana,textoDescansos,catalog,buildPlan,check,sanitize,STAFF} from './contratacion-domain.mjs';
import {printCoverage} from './contratacion-print.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normal=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\//g,' ').trim();
const display=displayName;
const service=()=>window.SICIPCentral;
let panel=null,view=null,cache=null,navTimer;
const messages=(text,error=false)=>{const node=panel?.querySelector('[data-status]');if(node){node.textContent=text;node.className='coverage-status'+(error?' coverage-alert coverage-error':'');}};
function pestaña(bandeja){
 for(const el of panel.querySelectorAll('.coverage-head [data-list],.coverage-head [data-new]')){
  el.setAttribute('aria-pressed',String(el.hasAttribute('data-list')===bandeja))
 }
}
function header(){return '<style>.sicip-coberturas .coverage-head .coverage-actions button[aria-pressed]{background:white!important;color:#00543c!important;border:1px solid #84b4a5!important;border-radius:12px;padding:11px 16px}.sicip-coberturas .coverage-head .coverage-actions button[aria-pressed=true]{background:#00634b!important;border-color:#00634b!important;color:white!important;box-shadow:inset 0 -4px #d5ae59,0 3px 9px #00634b29;font-weight:700}.sicip-coberturas .coverage-head button[aria-pressed]:focus-visible{outline:3px solid #b48b36;outline-offset:3px}</style><header class="coverage-head"><div><h1>Solicitudes de Contratación</h1><p class="coverage-meta">Titular · suplente · periodo · descansos · corte de origen</p></div><div class="coverage-actions"><button type="button" data-new>Nueva solicitud</button><button type="button" data-list>'+ (esAdmin(service().user)?'Bandeja de coberturas':'Mis solicitudes')+'</button></div></header><p data-status class="coverage-status" role="status" aria-live="polite"></p><div data-content></div>';}
export async function openCoverage(button,mode='form',record=null){
 if(!STAFF.has(service().user?.rol))return;
 panel=document.createElement('section');panel.className='sicip-coberturas';panel.setAttribute('data-sicip-module-panel','contratacion');panel.innerHTML=header();window.SICIPModuleHost.mount(panel,button||document.querySelector('[data-coverage-new]'));panel.querySelector('[data-new]').onclick=()=>formView();panel.querySelector('[data-list]').onclick=()=>listView();view=panel.querySelector('[data-content]');
 if(mode==='list')return listView();await formView(record);
}
async function getData(){if(!cache){const s=await service().load();cache={...s,people:s.personas.map(p=>({...p,key:normal(p.nombre+' '+displayName(p.nombre)+' '+p.matricula+' '+p.categoria_padron)}))};}if(cache.corte!==service().current?.id){const s=await service().load();cache={...s,corte:service().current.id,people:s.personas.map(p=>({...p,key:normal(p.nombre+' '+displayName(p.nombre)+' '+p.matricula+' '+p.categoria_padron)}))};}return cache;}
async function formView(existing=null,prefill=null){
 pestaña(!!existing);const ownPanel=panel;messages('');view.innerHTML='<p>Cargando el padrón del corte…</p>';let s;try{s=await getData();}catch(error){messages(error.message,true);return;}if(panel!==ownPanel||!panel.isConnected)return;
 let programToken=0,wizard,record=existing,requestKey=crypto.randomUUID(),busy=false,dirty=false;
 if(record&&!['BORRADOR','DEVUELTA'].includes(record.estado)){readView(record);return;}
 const initial=prefill||record?.payload||sanitize({unidad:catalog.unidad,jefe:''});
 view.innerHTML=`<form data-coverage-form novalidate><p class="coverage-meta" data-record>${record?esc(record.folio)+' · '+esc(record.estado):'Nueva solicitud'} · Base central ${esc(service().current.quincena)}</p><section class="coverage-card"><h2>1. Periodo, tipo de cobertura y servicio</h2><p class="coverage-note">La fecha inicial determina la quincena del padrón. Se muestra el archivo de origen; cambiar de fecha no activa esa quincena para el resto del sistema.</p><div class="coverage-grid"><label>Inicio del periodo<input type="date" name="inicio" required></label><label>Término del periodo<input type="date" name="fin" required></label><label>Tipo de contratación<select name="tipo" required><option value="">Selecciona una opción</option>${Object.entries(TYPES).map(([id,label])=>`<option value="${id}">${esc(label)}</option>`).join('')}</select></label><label>Motivo de sustitución<select name="motivo" required><option value="">Selecciona el motivo</option>${catalog.motivos.map(m=>`<option value="${m.id}">${esc(m.nombre)}</option>`).join('')}</select></label><label>Unidad<input name="unidad" maxlength="250" required></label><label>Servicio solicitante<input name="servicio" maxlength="250" required></label></div></section>
 <section class="coverage-card"><h2>2. Titular y plaza que se cubren</h2><div class="coverage-picker" data-picker="titular"><label>Buscar titular por nombre o matrícula<input data-person-search autocomplete="off" placeholder="Escribe al menos dos caracteres"></label><div class="coverage-results" data-results></div><p class="coverage-picked" data-picked>Sin titular seleccionado</p></div><label>Plaza<select name="plaza" required><option value="">Selecciona primero al titular o una plaza sin ocupante</option></select></label><p data-plaza-info class="coverage-note"></p><p data-budget role="alert"></p></section>
 <section class="coverage-card"><h2>3. Suplente</h2><div class="coverage-picker" data-picker="suplente"><label>Buscar suplente por nombre o matrícula<input data-person-search autocomplete="off" placeholder="Busca en el padrón completo"></label><div class="coverage-results" data-results></div><p class="coverage-picked" data-picked>Sin suplente seleccionado</p></div><p class="coverage-note">Se usa el padrón vigente, incluyendo personas sin plaza. El código de contratación se conserva; seleccionar a una persona no acredita por sí mismo su elegibilidad.</p></section>
 <section class="coverage-card"><h2>4. Horario y descansos</h2><div class="coverage-grid"><label>Horario del catálogo<select name="horario_codigo"><option value="">Capturar horario manualmente</option>${catalog.horarios.map(h=>`<option value="${esc(h.codigo)}">${esc(h.codigo)} · ${esc(h.descripcion)}</option>`).join('')}</select></label><label>Horario de cobertura<input name="horario" required maxlength="250" placeholder="Ej. 07:00 a 15:00"></label><label>Horas solicitadas por jornada<input type="number" name="horas_dia" min="0.01" max="24" step="0.01" required></label></div><h3>Descansos</h3><div class="coverage-rest">${ordenSemana.map(i=>`<label><input type="checkbox" data-rest="titular" value="${i}">${DAYS[i]}</label>`).join('')}</div><h3>Descansos del suplente</h3><div class="coverage-rest">${ordenSemana.map(i=>`<label><input type="checkbox" data-rest="suplente" value="${i}">${DAYS[i]}</label>`).join('')}</div><p data-personal-jornada class="coverage-note"></p><input type="hidden" name="descansos_confirmados" value="1"><div data-summary class="coverage-summary"></div><p data-cost class="cg-review" role="status" hidden></p><label>Jornada autorizada<select name="jornada_id"><option value="">Selecciona una jornada cuando corresponda</option></select></label><p data-balance class="coverage-note" role="status"></p></section>
 <section class="coverage-card"><h2>5. Firmas</h2>${['jefe','dependencia'].map(role=>`<div class="coverage-picker" data-signer="${role}"><label>${role==='jefe'?'Jefe de servicio':'Jefe de dependencia'} · buscar por nombre o matrícula<input data-search autocomplete="off"></label><div class="coverage-results" data-results></div><p data-picked class="coverage-picked">Sin firmante seleccionado</p></div>`).join('')}</section><section class="coverage-card"><h2>6. Conceptos y observaciones</h2><p><label><input type="checkbox" name="infectocontagiosidad"> Solicitar pago de infectocontagiosidad</label></p><p><label><input type="checkbox" name="emanaciones"> Solicitar pago de emanaciones radioactivas</label></p><div class="coverage-grid"><label>Observaciones de sustitución / nivelación<textarea name="observaciones" maxlength="2000" rows="3"></textarea></label><label>Observaciones de tiempo extra / guardia<textarea name="observaciones_extra" maxlength="2000" rows="3"></textarea></label></div><p class="coverage-note">Se generan jornadas y horas solicitadas. El tabulador de nivelación se administra por quincena en Administración → Jornadas y tabuladores.</p></section><div data-warnings></div><div class="coverage-actions"><button type="button" data-save>Guardar borrador</button><button type="submit" class="primary" data-send>Enviar a Personal</button></div></form>`;
 const form=view.querySelector('form'),fields=form.elements;window.addEventListener('beforeunload',event=>{if(form.isConnected&&dirty){event.preventDefault();event.returnValue='';}});let titular=initial.titular,suplente=initial.suplente,selection=null,selectedCut=service().current,cutReady=true,jornadas=[],cutToken=0,programasCatalogo=null;const signers={jefe:initial.firmante_jefe||'',dependencia:initial.firmante_dependencia||''};
 function mostrarProgramas(old){
  const list=form.querySelector('#programas-unidades')
  jornadas=jornadas.map(j=>j.meses?saldoMes(j,fields.inicio.value):j)
  const opciones=jornadas.filter(j=>j.estado==='AUTORIZADA')
  const nombres=new Set([...(programasCatalogo?.unidades||[]),...opciones.map(j=>j.unidad)])
  const current=opciones.find(j=>j.id===old)?.unidad||fields.unidad.value
  list.replaceChildren(new Option('Selecciona una unidad',''),...[...nombres].sort((a,b)=>a.localeCompare(b,'es')).map(u=>new Option(u,u)))
  list.value=nombres.has(current)?current:''
  if(!programa(data()))return
  fields.unidad.value=list.value
  const eligible=opciones.filter(j=>j.unidad===list.value)
  fields.jornada_id.replaceChildren(new Option(!list.value?'Selecciona primero la unidad':eligible.length?'Selecciona un programa':'Sin jornadas autorizadas para esta quincena',''),...eligible.map(j=>new Option([j.clave,j.nombre,pesos(j.disponible/100),j.meses?(fields.inicio.value.startsWith('2027-')?'mes':'anual 2027'):j.horas+' h'].filter(Boolean).join(' · '),j.id)))
  fields.jornada_id.value=eligible.some(j=>j.id===old)?old:''
  drawBalance()
 }
 for(const [key,value]of Object.entries(initial)){const field=fields.namedItem(key);if(field){if(field.type==='checkbox')field.checked=value===true;else field.value=value??'';}}
 for(const role of ['titular','suplente'])for(const el of form.querySelectorAll(`[data-rest="${role}"]`))el.checked=(initial['descansos_'+role]||[]).includes(Number(el.value));
 function data(){const d={titular,suplente,metodo_jornadas:'EXCEL',dias_seleccionados:null,firmante_jefe:signers.jefe,firmante_dependencia:signers.dependencia,jefe:'',jefe_dependencia:''};for(const key of ['tipo','motivo','unidad','servicio','plaza','jornada_id','inicio','fin','horario_codigo','horario','horas_dia','observaciones','observaciones_extra'])d[key]=fields.namedItem(key).value;if(['TIEMPO_EXTRA','GUARDIA_FESTIVA'].includes(d.tipo))d.observaciones='';else d.observaciones_extra='';for(const key of ['infectocontagiosidad','emanaciones'])d[key]=fields.namedItem(key).checked;d.descansos_confirmados=true;d.validado=fields.validado?.checked;d.motivo_prioridad=fields.motivo_prioridad?.value||'';d.precedentes=fields.precedentes?.value;d.excepcion=fields.excepcion?.value;if(programa(d)){d.titular='';d.plaza=''}for(const role of ['titular','suplente'])d['descansos_'+role]=Array.from(form.querySelectorAll(`[data-rest="${role}"]:checked`),n=>Number(n.value));if(d.tipo==='NIVELACION')d.nivelacion=Object.fromEntries(Array.from(form.querySelectorAll('[data-niv]'),el=>[el.dataset.niv,el.value]))
 return sanitize(d);}
 function signerDraw(role){const root=form.querySelector('[data-signer="'+role+'"]'),p=s.byMat.get(signers[role]);root.querySelector('[data-picked]').textContent=p?display(p.nombre)+' · '+p.matricula:'Sin firmante seleccionado';root.querySelector('[data-results]').replaceChildren();}
 for(const role of ['jefe','dependencia']){const root=form.querySelector('[data-signer="'+role+'"]');vincularBusquedaTrabajador(root.querySelector('[data-search]'),{list:root.querySelector('[data-results]'),corte:()=>selectedCut.id,notify:false,onSelect:p=>{signers[role]=p.matricula;signerDraw(role);dirty=true;}});signerDraw(role);}
 async function loadSignerPrefs(){const mat=suplente;try{const prefs=await service().api('/api/contratacion/firmantes?trabajador='+encodeURIComponent(mat));if(suplente!==mat)return;signers.jefe=s.byMat.has(prefs.jefe)?prefs.jefe:'';signers.dependencia=s.byMat.has(prefs.dependencia)?prefs.dependencia:'';signerDraw('jefe');signerDraw('dependencia');}catch(e){messages(e.message,true);}}
 async function loadWorkerSchedule(role,mat){if(role==='suplente'&&fields.tipo.value==='CONTRATO')return;const selected=mat,cut=selectedCut.id,plaza=role==='titular'?fields.plaza.value:'';
 const boxes=form.querySelectorAll('[data-rest="'+role+'"]');boxes.forEach(x=>x.checked=false);
 try{const r=await service().api('/api/personal/jornadas?'+new URLSearchParams({matricula:mat,corte:cut,plaza}));if(role==='suplente'&&fields.tipo.value==='CONTRATO'||cut!==selectedCut.id||role==='titular'&&plaza!==fields.plaza.value||(role==='titular'?titular:suplente)!==selected||!form.isConnected)return;if(!r){form.querySelector('[data-schedule='+role+']').textContent='Confirma manualmente los descansos de '+role+'.';return;}const p=r.payload;if(role==='titular'&&fields.validado)fields.validado.checked=false;form.querySelectorAll(`[data-rest="${role}"]`).forEach(x=>x.checked=(p.descansos||[]).map(n=>(n+1)%7).includes(Number(x.value)));form.querySelector('[data-schedule='+role+']').textContent='Descansos de '+role+(r.quincena?' · quincena '+r.quincena:' · jornada compartida')+'. Confirma que correspondan a esta cobertura.';drawCalendar();}catch(e){messages('No se pudo recuperar la jornada: '+e.message,true);}}
 async function loadJornadas(){
  const token=++programToken
  const [items,cat]=await Promise.all([service().api('/api/contratacion/jornadas?quincena='+selectedCut.quincena),service().api('/api/contratacion/programas-especiales')])
  if(token!==programToken)return
  programasCatalogo=cat
  jornadas=items.concat(cat.asignaciones||[])
  mostrarProgramas(fields.jornada_id.value||(token===1?initial.jornada_id:''))
 }
 function drawBalance(){const j=jornadas.find(j=>j.id===fields.jornada_id.value),node=form.querySelector('[data-balance]');if(!j){node.textContent=fields.motivo.value==='JORNADA_AUTORIZADA'?'Elige una unidad con programa autorizado. Si no aparece, solicita la carga del programa a Personal.':'';return;}node.className='coverage-note'
 if(j.meses){
  const d=data(),c=costoCobertura(d,buildPlan(d),context()),importe=c?.importe_centavos||0
  const annual=saldoMes(j,''),monthly=d.inicio.startsWith('2027-')
  const fmt=n=>pesos(n/100)
  const warn=!monthly?'Selecciona una fecha de 2027 para ejercer el recurso.':!j.categorias.length?'Categorías pendientes de confirmar con Personal.':j.disponible<=0||importe>j.disponible?'Saldo insuficiente en el mes.':d.suplente&&!j.categorias.includes('*')&&!j.categorias.includes(String(context().suplente?.puesto_padron).trim())?'Categoría no autorizada para esta estrategia.':''
  node.classList.toggle('coverage-error',!!warn)
  node.textContent=j.clave+' · '+j.nombre+' · Autorizado anual '+fmt(annual.presupuesto_centavos)+' · Saldo anual '+fmt(annual.disponible)+(monthly?' · '+d.inicio.slice(0,7)+' · Autorizado '+fmt(j.presupuesto_centavos)+' · Comprometido '+fmt(j.reservado)+' · Disponible '+fmt(j.disponible)+' · Esta solicitud '+fmt(importe)+' · Saldo estimado '+fmt(j.disponible-importe):'')+' '+warn
  const detalle=document.createElement('details')
  detalle.innerHTML='<summary>Ver saldos mensuales de 2027</summary>'+j.meses.map((n,i)=>'<div>'+['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'][i]+' · '+fmt(n-j.reservas[i])+'</div>').join('')
  node.append(detalle)
  return
 }
 const d=data(),costo=costoCobertura(d,buildPlan(d),context()),amount=costo?.importe_centavos,fmt=n=>pesos(n/100);if(amount==null){node.textContent='Saldo disponible: '+fmt(j.disponible)+'. Selecciona a quien cubre y las horas para calcular el gasto.';return;}node.textContent=`Autorizado: ${fmt(j.presupuesto_centavos)} · Comprometido: ${fmt(j.reservado)} · Disponible: ${fmt(j.disponible)} · Esta captura: ${fmt(amount)} · Saldo estimado: ${fmt(j.disponible-amount)}. Se reserva al enviar.`;node.className='coverage-alert'+(amount>j.disponible?' coverage-error':'');}
 fields.jornada_id.onchange=()=>{const j=jornadas.find(j=>j.id===fields.jornada_id.value);if(j){fields.horas_dia.value=j.horas||'';fields.horas_dia.readOnly=!j.meses;fields.validado.checked=false;fields.motivo.value='JORNADA_AUTORIZADA';}drawCalendar();};fields.unidad.addEventListener('change',()=>loadJornadas().catch(e=>messages(e.message,true)));
 async function detectCut(){const token=++cutToken,day=fields.inicio.value;if(!day){cutReady=!record;return;}cutReady=false;const q=quincenaDe(day);try{const cuts=await service().api('/api/contratacion/cortes');if(token!==cutToken)return;const match=cuts.find(c=>c.quincena===q&&(record?.corte?c.id===record.corte:true))||cuts.find(c=>c.quincena===q);if(!match)throw Error('No está cargada la base de la quincena '+q+'. Cárgala en Administración para continuar.');if(selectedCut.id!==match.id){const tables=await Promise.all(['personas','plazas'].map(async table=>{const parts=[];for(let page=0;page<Math.ceil(match.counts[table]/1000);page++)parts.push(await service().api('/api/base/datasets/'+table+'?version='+match.id+'&page='+page));return parts.flat();}));if(token!==cutToken)return;const [personas,plazas]=tables;s={personas,plazas,byMat:new Map(personas.map(p=>[p.matricula,p])),byPlaza:new Map(plazas.map(z=>[z.plaza_id,z])),people:personas.map(p=>({...p,key:normal(p.nombre+' '+displayName(p.nombre)+' '+p.matricula+' '+p.categoria_padron)}))};if(!s.byMat.has(titular))titular='';if(!s.byMat.has(suplente))suplente='';picked('titular',titular);picked('suplente',suplente);plazaOptions(fields.plaza.value);for(const role of ['jefe','dependencia']){if(!s.byMat.has(signers[role]))signers[role]='';signerDraw(role);}}const cambioCorte=selectedCut.id!==match.id;selectedCut=match;cutReady=true;
 if(cambioCorte&&!record){if(titular)loadWorkerSchedule('titular',titular);if(suplente)loadWorkerSchedule('suplente',suplente);}form.querySelector('[data-record]').textContent=(record?.folio||'Nueva solicitud')+' · Base detectada '+q+' · '+match.source_name;messages('');await loadJornadas();wizard?.refresh(0);}catch(e){if(token!==cutToken)return;messages(e.message,true);form.querySelector('[data-record]').textContent='Base requerida: '+q+' · No disponible';}}
 fields.inicio.addEventListener('change',()=>{if(programa(data()))mostrarProgramas(fields.jornada_id.value)})
 fields.inicio.addEventListener('change',detectCut);
 function context(){return {plaza:s.byPlaza.get(fields.plaza.value),titular:s.byMat.get(titular),suplente:s.byMat.get(suplente)};}
 function drawCalendar(){wizard?.actualizarPeriodo();const d=data(),result=check(d,{...context(),...wizard?.info()},true),p=result.plan;
  const nota=form.querySelector('[data-cost]')
  nota.hidden=!d.tipo
  nota.dataset.error=''
  const dias=form.querySelector('[data-niv="dias"]')
  if(dias)dias.placeholder=String(p.dias.filter(x=>!x.descanso_titular).length)
  try{
   const costo=d.suplente?costoCobertura(d,p,context()):null
   nota.textContent=detalleCosto(costo)||(!d.suplente?'Selecciona a quien cubre para consultar la tarifa.':'Gasto sin calcular. Revisa la categoría y el periodo.')
   if(!costo&&d.tipo==='GUARDIA_FESTIVA')nota.dataset.error=nota.textContent
  }catch(error){nota.textContent=nota.dataset.error=error.message}
  form.querySelector('[data-summary]').innerHTML=`<div><b>${p.jornadas}</b>Jornadas solicitadas</div>${d.tipo==='TIEMPO_EXTRA'?`<div><b>${p.total_horas.toLocaleString('es-MX')}</b>Horas solicitadas</div>`:''}<div><b>${p.dias.length}</b>Días del periodo</div>`;drawBalance();form.querySelector('[data-warnings]').innerHTML=[...result.errors,...result.warnings].map(t=>`<p class="coverage-alert">${esc(t)}</p>`).join('');}
 function picked(role,mat){const person=s.byMat.get(mat),root=form.querySelector(`[data-picker="${role}"]`);root.querySelector('[data-picked]').innerHTML=person?`<b>${esc(display(person.nombre))}</b><br>Matrícula ${esc(person.matricula)} · ${esc(person.categoria_padron)} · TC ${esc(person.tipo_contratacion_codigo)}`:'Sin persona seleccionada';root.querySelector('[data-results]').replaceChildren();if(mat&&!programa(data())&&(role==='titular'||!titular&&fields.motivo.value!=='PLAZA_VACANTE')){service().api('/api/unidades/contexto?matricula='+encodeURIComponent(mat)).then(ctx=>{if(form.isConnected&&!programa(data())&&ctx.unidad&&(role==='titular'?titular:suplente)===mat){fields.unidad.value=ctx.unidad.nombre;loadJornadas();}}).catch(e=>messages(e.message,true));}}
 function plazaOptions(preferred=''){
  const vacant=!titular&&fields.motivo.value==='PLAZA_VACANTE'
  const rows=vacant?s.plazas.filter(z=>!z.ocupante_matricula&&z.plaza_id===preferred):titular?s.plazas.filter(z=>[z.titular_matricula,z.ocupante_matricula].includes(titular)):[]
  fields.plaza.innerHTML='<option value="">Selecciona una plaza</option>'+rows.map(z=>`<option value="${esc(z.plaza_id)}">${esc(z.plaza_id)} · ${esc(z.categoria)} · ${esc(z.servicio)}</option>`).join('');fields.plaza.value=preferred||(rows.length===1?rows[0].plaza_id:'');plazaChanged(false);
 }
 function plazaChanged(update=true){const z=context().plaza;form.querySelector('[data-plaza-info]').textContent=z?[z.categoria,z.servicio,z.departamento_nombre,'Horario: '+(z.horario||'No disponible')].filter(Boolean).join(' · '):'';const block=form.querySelector('[data-budget]');block.className=fields.tipo.value==='CONTRATO'&&z&&String(z.tipo_plaza_codigo)==='14'?'coverage-alert coverage-error':'';block.textContent=block.className?'El programa original marca esta plaza Cubre vacaciones base sin presupuesto para cobertura. Selecciona otra plaza.':'';if(!programa(data())){
   const h=horarioPlaza(z)
   if(z&&update)fields.servicio.value=z.servicio||z.departamento_nombre||''
   if(h.horario_codigo&&![...fields.horario_codigo.options].some(o=>o.value===h.horario_codigo))fields.horario_codigo.add(new Option(h.horario,h.horario_codigo))
   fields.horario_codigo.value=h.horario_codigo
   fields.horario.value=h.horario
   if(fields.tipo.value!=='TIEMPO_EXTRA'||update)fields.horas_dia.value=h.horas_dia??''
  }
  drawCalendar();}
 for(const role of ['titular','suplente']){
  const root=form.querySelector(`[data-picker="${role}"]`),input=root.querySelector('[data-person-search]'),results=root.querySelector('[data-results]');let timer;
  const vacantes=q=>{
   if(role!=='titular'||fields.tipo.value==='GUARDIA_FESTIVA'||!/^\d+$/.test(q))return []
   const prefix=q.replace(/^0+(?=\d)/,'')
   return s.plazas.filter(z=>!z.ocupante_matricula&&String(z.plaza_id).startsWith(prefix))
    .sort((a,b)=>Number(a.plaza_id)-Number(b.plaza_id)).slice(0,10)
    .map(z=>({vacante:z.plaza_id,valorLocal:z.plaza_id,etiquetaLocal:'Plaza vacante '+z.plaza_id+' · '+z.categoria+' · '+(z.servicio||z.departamento_nombre||'')}))
  }
  vincularBusquedaTrabajador(input,{list:results,corte:()=>selectedCut.id,notify:false,opcionesLocales:vacantes,
   onClear:()=>{
    if(role==='titular'){titular='';plazaOptions();form.querySelectorAll('[data-rest=titular]').forEach(el=>el.checked=false)}
    else suplente=''
    picked(role,'');wizard?.refresh(role==='titular'?0:1)
   },
   onSelect:p=>{
    const mat=p.matricula||''
    if(role==='titular'){
     titular=mat
     if(p.vacante)fields.motivo.value='PLAZA_VACANTE'
     else if(fields.motivo.value==='PLAZA_VACANTE'){fields.motivo.value='';fields.motivo.dispatchEvent(new Event('change',{bubbles:true}))}
     plazaOptions(p.vacante||'')
     if(titular)loadWorkerSchedule('titular',titular)
     if(fields.plaza.value)plazaChanged()
    }else{suplente=mat;loadWorkerSchedule('suplente',suplente);loadSignerPrefs()}
    picked(role,mat)
    if(p.vacante){
     root.querySelector('[data-picked]').textContent='Plaza vacante '+p.vacante
     const z=context().plaza,base=String(z.departamento||'').slice(0,6)
     fields.unidad.value=s.plazas.find(row=>row.departamento===base+'0000')?.departamento_nombre||z.jefatura||''
     fields.motivo.dispatchEvent(new Event('change',{bubbles:true}))
    }
    drawCalendar();wizard?.refresh(role==='titular'?0:1)
    loadJornadas().catch(e=>messages(e.message,true));dirty=true
   }})
  picked(role,initial[role])
  if(role==='titular'&&initial.motivo==='PLAZA_VACANTE'){
   input.value=initial.plaza;root.querySelector('[data-picked]').textContent='Plaza vacante '+initial.plaza
  }
 }
 plazaOptions(initial.plaza);if(initial.titular&&!initial.descansos_titular?.length)loadWorkerSchedule('titular',initial.titular);if(initial.suplente&&!initial.descansos_suplente?.length)loadWorkerSchedule('suplente',initial.suplente);
 fields.plaza.onchange=()=>{plazaChanged();if(titular)loadWorkerSchedule("titular",titular);dirty=true;};fields.horario_codigo.onchange=()=>{const h=catalog.horarios.find(h=>h.codigo===fields.horario_codigo.value);if(h){fields.horario.value=h.descripcion;if(!fields.jornada_id.value)fields.horas_dia.value=Math.round(h.minutos/60*100)/100;}drawCalendar();dirty=true;};
 form.oninput=e=>{if(e.target.closest('.gasto-unidad'))return;dirty=true;if(e.target.matches('[data-niv]'))drawCalendar();if(['inicio','fin','horas_dia'].includes(e.target.name)){if(e.target.name!=='horas_dia')selection=null;drawCalendar();}};
 form.onchange=e=>{if(e.target.closest('.gasto-unidad'))return;dirty=true;if(e.target.matches('[data-niv]'))drawCalendar();if(e.target.matches('[data-day]')){selection=Array.from(form.querySelectorAll('[data-day]:checked'),n=>n.dataset.day);drawCalendar();}else if(e.target.matches('[data-rest]')||['motivo','tipo'].includes(e.target.name)){selection=null;drawCalendar();}};


 const lock=value=>{busy=value;form.querySelectorAll('[data-save],[data-send]').forEach(b=>b.disabled=value);};
 async function saveDraft(){if(!cutReady)throw Error('Carga la base de la quincena detectada antes de guardar.');const payload=data();let saved;if(record)saved=await service().api('/api/contratacion/'+record.uuid,{method:'PUT',body:JSON.stringify({version:record.version,payload})});else{saved=await service().api('/api/contratacion',{method:'POST',body:JSON.stringify({request_key:requestKey,corte:selectedCut.id,payload})});if(JSON.stringify(saved.payload)!==JSON.stringify(payload))saved=await service().api('/api/contratacion/'+saved.uuid,{method:'PUT',body:JSON.stringify({version:saved.version,payload})});}record=saved;dirty=false;form.querySelector('[data-record]').textContent=saved.folio+' · '+saved.estado+' · Base central '+saved.quincena;return saved;}
 form.querySelector('[data-save]').onclick=async()=>{if(busy)return;lock(true);try{const r=await saveDraft();messages('Borrador '+r.folio+' guardado. Puedes continuarlo desde Mis solicitudes.');}catch(error){form.querySelector('[data-error]').textContent=error.message;messages(error.message,true);}finally{lock(false);}};
 form.onsubmit=async e=>{e.preventDefault();if(busy)return;if(!signers.jefe||!signers.dependencia){form.querySelector('[data-error]').textContent='Selecciona al jefe de servicio y al jefe de dependencia.';return}const result=check(data(),{...context(),...wizard.info()},false);if(result.errors.length){form.querySelector('[data-error]').textContent=result.errors.join(' ');return;}lock(true);try{const saved=await saveDraft(),sent=await service().api('/api/contratacion/'+saved.uuid+'/accion',{method:'POST',body:JSON.stringify({version:saved.version,accion:'ENVIAR'})});readView(sent);messages('Solicitud '+sent.folio+' en tránsito. Imprime la papeleta y entrégala a Personal.');previewPrint(sent);}catch(error){form.querySelector('[data-error]').textContent=error.message;messages(error.message,true);}finally{lock(false);}};
 wizard=guia(form,{corteActivo:service().current,data,context,api:path=>service().api(path),esc,cut:()=>selectedCut.id,ready:()=>cutReady,calcular:drawCalendar,programas:()=>loadJornadas().catch(e=>messages(e.message,true)),clear:()=>{titular='';fields.plaza.value='';picked('titular','');form.querySelector('[data-picker=titular] input').value='';form.querySelectorAll('[data-rest=titular]').forEach(x=>x.checked=false);plazaChanged(false)},initial});
 const selector=form.querySelector('#programas-unidades')
 selector.onchange=()=>{
  fields.unidad.value=selector.value
  fields.validado.checked=false
  fields.horas_dia.value=''
  mostrarProgramas('')
  drawCalendar()
 }
 await detectCut();await loadJornadas();drawCalendar();
}
async function listView(){pestaña(true);messages('');view.innerHTML='<section class="coverage-card"><h2>'+ (esAdmin(service().user)?'Bandeja de coberturas':'Mis solicitudes')+'</h2><label>Estado <select data-filter><option value="">Todos</option>'+['BORRADOR','ENVIADA','AUTORIZADA','DEVUELTA','CANCELADA'].map(s=>`<option>${s}</option>`).join('')+'</select></label><div class="coverage-actions"><button type="button" data-export>Exportar registros mostrados</button></div><div class="coverage-table" data-rows></div><button type="button" data-more hidden>Cargar más</button></section>';let records=[],next=null,busy=false;const own=view,filter=own.querySelector('[data-filter]');
 async function load(more=false){if(busy)return;busy=true;try{const response=await service().api('/api/contratacion?estado='+encodeURIComponent(filter.value)+(more&&next?'&before='+next:''));if(!own.isConnected)return;records=more?records.concat(response.solicitudes):response.solicitudes;next=response.next;own.querySelector('[data-rows]').innerHTML='<table><thead><tr><th>Folio</th><th>Tipo / motivo</th><th>Titular</th><th>Suplente</th><th>Periodo</th><th>Gasto estimado</th><th>Estado</th><th>Acción</th></tr></thead><tbody>'+records.map((r,i)=>`<tr><td>${esc(r.folio)}</td><td>${esc(TYPES[r.payload.tipo]||'Borrador')}<small>${esc(motivosExtra[r.payload.motivo]||catalog.motivos.find(m=>m.id===r.payload.motivo)?.nombre||'')}</small></td><td>${esc(display(r.snapshot.titular?.nombre)||'Sin titular')}</td><td>${esc(display(r.snapshot.suplente?.nombre)||'Pendiente')}</td><td>${esc(r.payload.inicio)}<br>${esc(r.payload.fin)}</td><td>${r.snapshot.costo?pesos(r.snapshot.costo.importe_centavos/100):'—'}</td><td>${esc(r.recibida?'Recibida en Personal':r.estado==='ENVIADA'?'En tránsito':r.estado)}</td><td><button type="button" data-open="${i}">Abrir</button></td></tr>`).join('')+'</tbody></table>';if(!records.length)own.querySelector('[data-rows]').innerHTML='<p>No hay solicitudes en esta vista.</p>';own.querySelector('[data-more]').hidden=!next;}catch(error){messages(error.message,true);}finally{busy=false;}}
 own.querySelector('[data-rows]').onclick=e=>{const b=e.target.closest('[data-open]');if(b)formView(records[Number(b.dataset.open)]);};filter.onchange=()=>load();own.querySelector('[data-more]').onclick=()=>load(true);own.querySelector('[data-export]').onclick=()=>exportCSV(records);window.addEventListener('sicip:unidades-cambiadas',()=>{if(own.isConnected)load();});await load();
}
function readView(r){
 pestaña(true);
 const d=r.payload,s=r.snapshot;view.innerHTML=`<section class="coverage-card"><h2>${esc(r.folio)} · ${esc(r.estado)}</h2><p>${esc(TYPES[d.tipo])} · ${esc(motivosExtra[d.motivo]||catalog.motivos.find(m=>m.id===d.motivo)?.nombre)}</p><p><b>Titular:</b> ${esc(display(s.titular?.nombre)||'Sin ocupante')} · ${esc(s.titular?.matricula)}</p><p><b>Suplente:</b> ${esc(display(s.suplente?.nombre))} · ${esc(s.suplente?.matricula)}</p>${s.primerContrato?'<p><b>1er contrato</b></p>':''}${d.precedentes&&(d.motivo_prioridad||d.reportado)?`<p><b>Personal con prioridad</b> · ${esc(d.precedentes)} · ${d.motivo_prioridad==='HORARIO'?'Incompatibilidad de horario':'Reportado a Bolsa de Trabajo'}</p>`:''}<p><b>Plaza:</b> ${esc(s.plaza?.plaza_id)} · ${esc(s.plaza?.categoria)}</p><p><b>Periodo:</b> ${esc(d.inicio)} al ${esc(d.fin)} · ${r.plan.jornadas} jornadas${d.tipo==='TIEMPO_EXTRA'?' · '+r.plan.total_horas+' horas solicitadas':''}</p>${s.costo?`<p class="coverage-note">${esc(detalleCosto(s.costo))}</p>`:''}<p><b>Horario:</b> ${esc(d.horario)}</p><p><b>${d.motivo==='PLAZA_VACANTE'?'Descansos de la plaza':'Descansos del titular'}:</b> ${esc(textoDescansos(d.descansos_titular)||'Sin descansos indicados')}${cubreDescansos(d)?'':`<br><b>Descansos suplente:</b> ${esc(textoDescansos(d.descansos_suplente)||'Sin descansos en el periodo')}`}</p><p>${esc(d.observaciones)}</p><p>${esc(d.observaciones_extra)}</p><p class="coverage-meta">Corte ${esc(r.quincena)} · versión ${r.version} · ${esc(new Date(r.updated_at).toLocaleString('es-MX'))}</p>${(s.warnings||[]).map(w=>`<p class="coverage-alert">${esc(w)}</p>`).join('')}<div class="coverage-actions"><button type="button" data-print>Vista de impresión</button>${r.estado==='ENVIADA'&&!r.recibida?'<button type="button" data-edit>Editar solicitud</button>':''}${r.estado!=='CANCELADA'&&(r.estado!=='AUTORIZADA'||esAdmin(service().user))?'<button type="button" data-action="CANCELAR">Cancelar solicitud</button>':''}${esAdmin(service().user)?'<button type="button" data-events>Ver historial</button>':''}</div><div data-event-list class="coverage-history"></div></section>`;
 const edit=view.querySelector('[data-edit]')
 if(edit)edit.onclick=async()=>{if(!confirm('La solicitud volverá a borrador. Al terminar, imprime y entrega la nueva versión.'))return;try{const draft=await service().api('/api/contratacion/'+r.uuid+'/accion',{method:'POST',body:JSON.stringify({version:r.version,accion:'REABRIR'})});await formView(draft)}catch(e){messages(e.message,true)}}
 view.querySelector('[data-print]').hidden=r.estado==='CANCELADA'
 view.querySelector('[data-print]').onclick=()=>previewPrint(r);
 if(view.querySelector('[data-events]'))view.querySelector('[data-events]').onclick=async()=>{try{const events=await service().api('/api/contratacion/'+r.uuid+'/eventos');view.querySelector('[data-event-list]').innerHTML='<ol>'+events.map(e=>`<li>${esc(e.fecha)} · ${esc(e.actor)} · ${esc(e.accion)}${e.detalle.comentario?' · '+esc(e.detalle.comentario):''}</li>`).join('')+'</ol>';}catch(error){messages(error.message,true);}};
 view.querySelectorAll('[data-action]').forEach(b=>b.onclick=async()=>{const action='CANCELAR',comment=prompt('Indica el motivo de cancelación:');if(comment===null)return;b.disabled=true;try{const updated=await service().api('/api/contratacion/'+r.uuid+'/accion',{method:'POST',body:JSON.stringify({version:r.version,accion:action,comentario:comment})});readView(updated);messages('Solicitud actualizada: '+updated.estado);}catch(error){messages(error.message,true);b.disabled=false;}});
}
function previewPrint(record){mostrarDocumento(printCoverage(record),{titulo:"Solicitud de cobertura"});}
function exportCSV(records){const safe=v=>{const s=String(v??'');return '"'+(/^[=+@\-\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';};const rows=[['Folio','Estado','Tipo','Motivo','Titular','Nombre titular','Suplente','Nombre suplente','Plaza','Inicio','Fin','Jornadas','Horas','Corte','Puesto presupuestado','Tabulador','Gasto estimado MXN'],...records.map(r=>[r.folio,r.estado,TYPES[r.payload.tipo],r.payload.motivo,r.payload.titular,r.snapshot.titular?.nombre,r.payload.suplente,r.snapshot.suplente?.nombre,r.payload.plaza,r.payload.inicio,r.payload.fin,r.plan.jornadas,r.payload.tipo==='TIEMPO_EXTRA'?r.plan.total_horas:'',r.quincena,r.snapshot.costo?.puesto,r.snapshot.costo?.tabulador,r.snapshot.costo?(r.snapshot.costo.importe_centavos/100).toFixed(2):''])];const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='coberturas-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function nav(){if(!STAFF.has(service()?.user?.rol))return;const jefe=document.querySelector('[data-sicip-jefe-servicio-root]');if(jefe&&!jefe.querySelector('[data-coverage-new]')){const target=jefe.lastElementChild,button=document.createElement('button');button.type='button';button.dataset.coverageNew='';button.setAttribute('data-sicip-custom-nav','1');button.dataset.sub='1';button.innerHTML='<span aria-hidden="true">📝</span> <span>Solicitudes de Contratación</span>';button.style.cssText=jefe.querySelector('[data-sub]')?.style.cssText||'width:100%;padding:12px 20px;border:0;text-align:left;background:transparent;color:white;cursor:pointer';button.onclick=e=>{e.stopPropagation();openCoverage(button);};target.appendChild(button);}const personal=document.querySelector('[data-sicip-depto-panel]');if(personal&&esAdmin(service().user)&&!personal.querySelector('[data-coverage-inbox]')){const b=document.createElement('button');b.type='button';b.dataset.coverageInbox='';b.dataset.sub='1';b.setAttribute('data-sicip-custom-nav','1');b.innerHTML='<span aria-hidden="true">📥</span> <span>Bandeja de coberturas</span>';b.style.cssText=personal.querySelector('button')?.style.cssText||'width:100%;padding:12px';b.onclick=e=>{e.stopPropagation();openCoverage(b,'list');};personal.appendChild(b);}}
window.SICIPContratacion={open:openCoverage,printHTML:printCoverage,buildPlan};
new MutationObserver(()=>{clearTimeout(navTimer);navTimer=setTimeout(nav,80);}).observe(document.documentElement,{childList:true,subtree:true});nav();
