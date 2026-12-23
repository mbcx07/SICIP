import {graficaGasto} from './gasto-unidad-client.mjs'
import {turnoNivelacion} from './cobertura-costos.mjs'
import {programa,impedimento,motivosExtra,motivoValido,periodoQ,validarCobertura} from './cobertura-reglas.mjs'
import {permiteMismoTitular,catalog,buildPlan,bloqueoInicio,controlHoras,cubreDescansos,salidaPendiente,horasPrograma} from './contratacion-domain.mjs'
const tipos={CONTRATO:'Solicitud de contrato',TIEMPO_EXTRA:'Solicitud de tiempo extraordinario',NIVELACION:'Solicitud de nivelación',GUARDIA_FESTIVA:'Solicitud de guardia festiva'}
const fecha=f=>f.split('-').reverse().join('/')
export function guia(form,{data,context,api,esc,cut,ready,calcular,programas,clear,initial,corteActivo}){
 const q=s=>form.querySelector(s),f=form.elements
 const [base,tit,sup,horario,firmas,obs]=form.querySelectorAll('section.coverage-card')
 const label=k=>f[k].closest('label'),rest=horario.querySelectorAll('.coverage-rest')
 const add=(parent,html)=>{const el=document.createElement('div');el.innerHTML=html;parent.append(el);return el}
 const pick=add(form,`<section class="coverage-card"><h2>¿Qué solicitud necesitas?</h2><div class="cg-options">${Object.entries(tipos).map(([k,t])=>`<button type="button" data-type="${k}">${t}</button>`).join('')}</div></section>`)
 pick.firstElementChild.insertAdjacentHTML('beforeend',`<div class="coverage-actions" style="margin-top:14px">
  <a href="/sicip-central/curso-solicitudes.pdf" target="_blank" rel="noopener" style="color:#00543c;font-weight:700;text-decoration:underline">Curso práctico de solicitudes · PDF</a>
 </div>`)
 form.prepend(pick)
 graficaGasto(pick,api,esc,corteActivo)
 const bar=add(form,'<strong></strong><progress max="4"></progress>')
 form.prepend(bar);bar.className='cg-bar'
 add(form,`<style>
 [data-coverage-form] [hidden]{display:none!important}
 .cg-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:14px}
 .sicip-coberturas .cg-options button{min-height:78px;display:flex;align-items:center;justify-content:center;text-align:center;border-radius:14px;padding:16px;color:#00543c;background:#f5faf7;border:1px solid #a9cabc;font-size:16px;white-space:normal}
 .sicip-coberturas .cg-options button:is(:focus,:hover){background:#00543c;color:white}
 .cg-bar{display:grid;gap:8px;color:#00543c;margin:12px 0}.cg-bar progress{width:100%;height:8px;accent-color:#006548}
 .cg-events{list-style:none;padding:0;max-height:260px;overflow:auto}.cg-events li{padding:9px;border-bottom:1px solid #d8e6de;overflow-wrap:anywhere}
 .cg-events small{display:block}.cg-review{background:#edf6f1;border-radius:10px;padding:12px;margin:10px 0;overflow-wrap:anywhere}
 [data-coverage-form] label.cg-check{display:flex;align-items:center;gap:9px;flex-direction:row}
 [data-coverage-form] label.cg-check input{width:18px;height:18px;flex:none;margin:0}
 </style>`)
 label('tipo').hidden=true
 base.querySelector('h2').textContent='Motivo y periodo'
 base.querySelector('p').remove()
 base.querySelector('.coverage-grid').prepend(label('motivo'))
 tit.after(base)
 tit.querySelector('h2').textContent='Titular y plaza'
 tit.querySelector('[data-picker] label').firstChild.textContent='Buscar por matrícula, nombre o plaza'
 sup.querySelector('h2').textContent='Persona que realizará la cobertura'
 sup.querySelector('.coverage-note').remove()
 for(const [i,dest] of [[0,tit],[1,sup]]){
  const h=rest[i].previousElementSibling
  h.textContent=i?'Descansos de quien cubre':'Descansos del titular'
  dest.append(h,rest[i])
  add(dest,'<small data-schedule="'+(i?'suplente':'titular')+'"></small>')
 }
 horario.querySelector('h2').textContent='Horario y horas de cobertura'
 const manual=document.createElement('div')
 manual.dataset.horarioManual=''
 manual.style.gridColumn='1 / -1'
 manual.innerHTML='<div style="display:flex;flex-wrap:wrap;gap:12px 24px">'+['Entrada','Salida'].map(turno=>
  '<div role="group" aria-label="'+turno+'"><strong>'+turno+'</strong><div style="display:flex;align-items:center;gap:6px;margin-top:5px">'+
  ['Hora','Minutos'].map((parte,i)=>`<input type="text" inputmode="numeric" autocomplete="off" maxlength="2" placeholder="${i?'MM':'HH'}" aria-label="${parte} de ${turno.toLowerCase()}" style="width:3.6rem;min-width:0;text-align:center;padding:10px 4px;font-variant-numeric:tabular-nums">`).join('<span>:</span>')+
  '</div></div>').join('')+'</div><small role="status"></small>'
 label('horario').after(manual)
 const partes=[...manual.querySelectorAll('input')],aviso=manual.querySelector('small')
 function calcularPrograma(){
  if(f.jornada_id.value.startsWith('CAL27-'))f.horas_dia.value=horasPrograma(data())??''
  calcular()
  actualizarHoras()
 }
 function mostrarManual(){
  manual.hidden=!especial()||!!f.horario_codigo.value
  label('horario').hidden=!manual.hidden
  if(manual.hidden)return
  const m=f.horario.value.match(/^\s*(\d{1,2})[.:]([0-5]\d)\s*(?:AL?|[-–])\s*(\d{1,2})[.:]([0-5]\d)\s*$/i)
  partes.forEach((el,i)=>{el.value=m?m[i+1].padStart(2,'0'):''})
  aviso.textContent='Formato de 24 horas'
 }
 partes.forEach((el,i)=>{
  el.oninput=()=>{
   el.value=el.value.replace(/\D/g,'').slice(0,2)
   const valores=partes.map(p=>p.value)
   const error=valores.some((v,k)=>Number(v)>(k%2?59:23))
   const listo=valores.every(v=>v.length===2)
   const [h,m,s,t]=valores
   const iguales=listo&&h===s&&m===t
   aviso.textContent=error?'Usa horas de 00 a 23 y minutos de 00 a 59.':iguales?'La entrada y la salida deben ser distintas.':'Formato de 24 horas'
   f.horario.value=listo&&!error&&!iguales?h+':'+m+' a '+s+':'+t:''
   calcularPrograma()
   if(f.horario.value)refresh(1)
   if(!error&&el.value.length===2)partes[i+1]?.focus()
  }
 })
 f.horario_codigo.addEventListener('change',()=>{
  if(!especial())return
  if(!f.horario_codigo.value)f.horario.value=''
  mostrarManual()
  calcularPrograma()
 })
 firmas.querySelector('h2').textContent='Firmas'
 obs.querySelector('h2').textContent='Conceptos y observaciones'
 obs.querySelector('.coverage-note').remove()
 const nivel=add(horario,`<h3>Pago de nivelación · Concepto 010</h3>
 <div class="coverage-grid"><label>Antigüedad de quien cubre (años completos)<input data-niv="antiguedad" type="number" min="0" max="40" step="1"></label>
 <label>Días laborados (ajustables)<input data-niv="dias" type="number" min="0.01" step="0.01"></label>
 <label>Turno de la plaza<select data-niv="turno"><option value="">Selecciona…</option><option value="MV">Matutino / Vespertino</option><option value="NO">Nocturno</option><option value="JA">Jornada acumulada</option></select></label>
 ${[['crm','Cumple requisito R51 / CRM'],['titular_61','Titular · Concepto 61'],['suplente_61','Suplente · Concepto 61']].map(([k,t])=>`<label>${t}<select data-niv="${k}"><option value="">Selecciona…</option><option value="SI">Sí</option><option value="NO">No</option></select></label>`).join('')}
 </div><details><summary>Revisar conceptos 50 y 20</summary><div class="coverage-grid">
 ${['titular','suplente'].flatMap(r=>[50,20].map(c=>`<label>${r==='titular'?'Titular':'Suplente'} · Concepto ${c}<input type="number" min="0" step="0.01" data-niv="${r}_${c}" value="${c===50?200:250}"></label>`)).join('')}
 </div></details>`)
 q('[data-summary]').before(nivel)
 const campo=k=>nivel.querySelector('[data-niv="'+k+'"]')
 for(const [k,v] of Object.entries(initial.nivelacion||{}))if(campo(k))campo(k).value=v
 let personaNivel=initial.suplente
 const route=add(form,'<label>Origen de la cobertura<select data-route><option value="ausencia">Ausencia de titular</option><option value="programa">Programa especial</option></select></label>')
 tit.before(route)
 const vacante=()=>f.motivo.value==='PLAZA_VACANTE'
 const programBox=add(base,'')
 const unidades=document.createElement('select')
 unidades.id='programas-unidades'
 const destino=document.createElement('label')
 destino.append('Unidad',unidades)
 programBox.append(destino)
 programBox.append(label('jornada_id'),q('[data-balance]'))
 label('jornada_id').firstChild.textContent='Programa autorizado para la unidad'
 const normativa=add(base,`<p data-advice></p><label>Justificación del tiempo extraordinario<select name="excepcion"><option value="">Ordinaria · hasta 19.5 h por quincena</option><option value="ART24">Art. 24 · Sin relevo en labores continuadas</option><option value="ART25">Art. 25 · Riesgo al suspender el servicio</option></select></label>
 <details><summary>Consultar fundamento · CCT 2025–2027</summary><p>Reglamento Interior de Trabajo, pp. 391–392. Art. 24: falta de relevo en labores urgentes e imprescindibles con orden superior, salvo los casos expresos de Casa de Máquinas, enfermería y personal médico de urgencias. Art. 25: sin comunicación con el superior, suspender la labor implicaría peligro para personas, equipo o instalaciones.</p><p>Cláusula 100, pp. 62–63. En viajes cortos en comisión fuera de la localidad se paga el tiempo laborado en exceso de la jornada ordinaria. Incluye acompañantes oficialmente autorizados.</p><p>Control de SICIP: los casos justificados se exceptúan del tope ordinario quincenal.</p></details>`)
 f.excepcion.value=initial.excepcion||''
 const justificar=add(base,'')
 justificar.append(label('observaciones_extra'))
 const eventos=[add(base,''),add(sup,'')]
 const confirma=add(base,'<label class="cg-check"><input type="checkbox" name="validado">Valido que la información del titular, el motivo y el periodo son correctos.</label>')
 const bolsa=add(sup,'')
 const report=add(sup,'<label>Motivo por el que no se contrata al personal con prioridad<select name="motivo_prioridad"><option value="">Selecciona el motivo…</option><option value="REPORTADO">Ya se reportó a Bolsa de Trabajo</option><option value="HORARIO">Incompatibilidad de horario que impide la contratación</option></select></label><input type="hidden" name="precedentes">')
 const resumen=add(form,'');firmas.before(resumen);resumen.className='cg-review'
 const acciones=q('[data-send]').parentElement
 const nav=add(form,'<p role="alert" class="coverage-error" data-error></p><div class="coverage-actions"><button type="button" data-back>Anterior</button><button type="button" data-next class="primary">Siguiente</button></div>')
 acciones.before(nav)
 q('[data-send]').textContent='Generar papeleta con QR'
 let step=0,info={},tokens=[0,0],consultas=['','']
 const saldoHoras=add(horario,'')
 saldoHoras.setAttribute('aria-live','polite')
 label('horas_dia').after(saldoHoras)
 const avisoPeriodo=document.createElement('span')
 avisoPeriodo.className='coverage-error'
 avisoPeriodo.setAttribute('role','alert')
 label('fin').append(avisoPeriodo)
 const avisoInicio=avisoPeriodo.cloneNode(false)
 label('inicio').append(avisoInicio)
 function actualizarPeriodo(){
  const descanso=bloqueoInicio(data())
  avisoInicio.textContent=descanso
  f.inicio.setCustomValidity(descanso)
  const inicio=f.inicio.value,fin=f.fin.value
  const [anio,mes,dia]=inicio.split('-').map(Number)
  f.fin.min=inicio
  f.fin.max=inicio?inicio.slice(0,8)+(dia<=15?15:new Date(Date.UTC(anio,mes,0)).getUTCDate()):''
  const error=inicio&&fin&&periodoQ(inicio)!==periodoQ(fin)
   ?'El periodo debe quedar en la misma quincena. Captura hasta el '+fecha(f.fin.max)+' y registra otra solicitud para la siguiente quincena.'
   :inicio&&fin&&fin<inicio?'El término no puede ser anterior al inicio.':''
  avisoPeriodo.textContent=error
  f.fin.setCustomValidity(error)
  if(step===1)q('[data-next]').disabled=!!(descanso||error)
 }
 for(const fechaCampo of [f.inicio,f.fin])fechaCampo.addEventListener('input',actualizarPeriodo)
 function actualizarHoras(){
  const d=data(),campo=f.horas_dia,activo=d.tipo==='TIEMPO_EXTRA'&&step===2
  saldoHoras.hidden=!activo
  campo.setCustomValidity('')
  campo.max='24'
  campo.removeAttribute('aria-invalid')
  const siguiente=q('[data-next]')
  siguiente.disabled=false
  actualizarPeriodo()
  if(!activo)return
  const pendiente=d.suplente&&consultas[1]!==d.suplente
  const plan=buildPlan(d)
  const estado=controlHoras(d,{...context(),...info},plan)
  campo.max=String(estado.max)
  const lineas=[]
  if(estado.jornada||info.disponibilidadTurno)lineas.push('Máximo por jornada: '+estado.max+' h')
  if(info.disponibilidadTurno)lineas.push(info.disponibilidadTurno.detalle)
  lineas.push('Papeleta: '+plan.total_horas+' h')
  if(pendiente)lineas.push('Verificando acumulado quincenal…')
  else if(d.suplente&&!estado.exento)lineas.push('Registradas: '+estado.usadas+' h','Total con esta solicitud: '+estado.total+' de '+estado.limite+' h')
  const error=estado.error||(!d.horas_dia||d.horas_dia<=0?especial()?'Completa el horario del programa.':'Captura las horas por jornada.':'')
  saldoHoras.innerHTML='<p class="coverage-note">'+esc(lineas.join(' · '))+'</p>'+(error?'<p class="coverage-error" role="alert">'+esc(error)+'</p>':'')
  campo.setCustomValidity(error)
  if(error)campo.setAttribute('aria-invalid','true')
  siguiente.disabled=!!(error||pendiente||info.bloqueoNivel||info.bloqueoHorario)
 }
 f.horas_dia.addEventListener('input',actualizarHoras)
 const fail=msg=>{q('[data-error][role=alert]').textContent=msg;return false}
 function motivos(){
  const actual=f.motivo.value,guard=f.tipo.value==='GUARDIA_FESTIVA'
  const opciones=[...catalog.motivos,{id:'GUARDIA_NO_FESTIVA'}].filter(m=>motivoValido(f.tipo.value,m.id)&&m.id!=='JORNADA_AUTORIZADA')
  f.motivo.innerHTML='<option value="">Selecciona el motivo</option>'+opciones.map(m=>`<option value="${m.id}">${esc(motivosExtra[m.id]||m.nombre)}</option>`).join('')+'<option hidden value="JORNADA_AUTORIZADA">PROGRAMA ESPECIAL</option>'
  f.motivo.value=especial()?'JORNADA_AUTORIZADA':opciones.some(m=>m.id===actual)?actual:guard?'GUARDIA_FESTIVA':''
 }
 const especial=()=>f.tipo.value==='TIEMPO_EXTRA'&&q('[data-route]').value==='programa'
 function display(){
  const te=f.tipo.value==='TIEMPO_EXTRA',pr=especial(),guard=f.tipo.value==='GUARDIA_FESTIVA'
  pick.hidden=step!==0;route.hidden=step!==1||!te;tit.hidden=step!==1||pr;base.hidden=step!==1
  nivel.hidden=f.tipo.value!=='NIVELACION'
  for(const el of nivel.querySelectorAll('[data-niv]'))el.disabled=nivel.hidden
  if(!nivel.hidden){
   const turno=turnoNivelacion(context().plaza)
   campo('turno').disabled=!!turno
   if(turno)campo('turno').value=turno
  }
  sup.hidden=step!==2;horario.hidden=step!==2;firmas.hidden=obs.hidden=resumen.hidden=step!==3
  nav.hidden=acciones.hidden=!step;q('[data-next]').hidden=step===3;q('[data-send]').hidden=step!==3
  bar.firstChild.textContent='Paso '+(step+1)+' de 4 · '+(step?tipos[f.tipo.value]:'Tipo de solicitud')
  bar.lastChild.value=step+1
  label('horario_codigo').hidden=!pr
  f.horario_codigo.disabled=!pr
  f.horario.readOnly=true
  mostrarManual()
  label('horario').firstChild.textContent=pr?'Horario del programa':'Horario de la plaza'
  label('horas_dia').hidden=!te
  f.horas_dia.required=te
  f.horas_dia.readOnly=pr
  if(pr&&step===2)calcularPrograma()
  actualizarHoras()
  horario.querySelector('h2').textContent=te?'Horario y horas de cobertura':'Horario y periodo'
  const sinTitular=vacante()
  rest[0].previousElementSibling.textContent=sinTitular?'Descansos de la plaza':'Descansos del titular'
  rest[0].nextElementSibling.hidden=sinTitular
  for(const el of [rest[1],rest[1].previousElementSibling,rest[1].nextElementSibling])el.hidden=f.tipo.value==='CONTRATO'
  q('[data-picker=titular] label').firstChild.textContent=sinTitular?'Buscar plaza vacante por número':'Buscar por matrícula, nombre o plaza'
  label('unidad').hidden=pr
  if(!pr)unidades.value=''
  const balance=q('[data-balance]')
  if(pr&&step===2)horario.append(balance)
  else programBox.append(balance)
  programBox.hidden=!pr;label('motivo').hidden=pr;normativa.hidden=!te||pr
  label('excepcion').hidden=f.motivo.value==='TRASLADO'||vacante()
  justificar.hidden=!te||pr||(!f.excepcion.value&&f.motivo.value!=='TRASLADO')
  if(justificar.hidden)obs.querySelector('.coverage-grid').append(label('observaciones_extra'))
  else justificar.append(label('observaciones_extra'))
  label('observaciones_extra').firstChild.textContent=justificar.hidden?'Observaciones':'Justificación obligatoria · se imprimirá en observaciones'
  label('observaciones_extra').hidden=!(te||guard)
  for(const k of ['observaciones','infectocontagiosidad','emanaciones'])label(k).hidden=te||guard
  confirma.querySelector('label').lastChild.textContent=pr?'Valido el programa, la unidad y el periodo.':'Valido que los datos, el motivo y el periodo son correctos.'
  q('[data-warnings]').hidden=step<2
  if(step===3){
   const d=data(),ctx=context()
   resumen.innerHTML=`<strong>${esc(tipos[d.tipo])}</strong><p>${esc(pr?f.jornada_id.selectedOptions[0]?.textContent:ctx.titular?.nombre||'Plaza vacante')} · ${esc(f.motivo.selectedOptions[0]?.textContent)}</p><p>${fecha(d.inicio)} al ${fecha(d.fin)} · ${te?buildPlan(d).total_horas+' h':buildPlan(d).jornadas+' jornadas'}</p>Cubre: ${esc(ctx.suplente?.nombre)} · ${esc(d.suplente)}`
   const costo=q('[data-cost]')
   if(!costo.hidden)add(resumen,'').textContent=costo.textContent
   if(pr)add(resumen,'').textContent=q('[data-balance]').textContent
  }
 }
 function go(n){step=n;fail('');calcular();display();bar.scrollIntoView({block:'center'})}
 function revisar(){
  const d=data(),z=context().plaza
  q('[data-budget]').textContent=d.tipo==='CONTRATO'?impedimento(z):''
  q('[data-budget]').className='coverage-error'
  const servicio=[z?.area_responsabilidad_nombre,z?.servicio,z?.departamento_nombre].join(' ')
  q('[data-advice]').textContent=/urgen|atenci[oó]n m[eé]dica continua/i.test(servicio)?'Servicio de urgencias o atención médica continua. Precisa si corresponde el artículo 24 o 25 del Reglamento Interior de Trabajo.':''
 }
 let bloqueoPago=''
 function refresh(i){
  const d=data(),mat=i?d.suplente:d.titular,node=eventos[i],token=++tokens[i]
  consultas[i]='';node.replaceChildren()
  if(i){info={};report.hidden=true;bolsa.replaceChildren();f.motivo_prioridad.value='';f.precedentes.value='';actualizarHoras()}
  else {bloqueoPago='';f.validado.checked=false;revisar()}
  if(!mat||!d.inicio||!ready()||!i&&especial())return
  const fin=d.fin>=d.inicio?d.fin:d.inicio
  node.textContent='Consultando ausencias…'
  api('/api/contratacion/consulta?'+new URLSearchParams({matricula:mat,rol:i?'suplente':'titular',corte:cut(),inicio:d.inicio,fin,plaza:d.plaza,tipo:d.tipo,motivo:d.motivo,jornada_id:d.jornada_id,horario:d.horario,horario_codigo:d.horario_codigo})).then(r=>{
   if(token!==tokens[i]||!form.isConnected)return
   consultas[i]=mat
   node.innerHTML=`<h3>${i?'Ausencias del periodo':'Ausencias y documentos del mes'}</h3>`+(r.ausencias.length?`<ul class="cg-events">${r.ausencias.map(a=>`<li><b>${esc(a.tipo)}</b> · ${esc(a.estado)} <small>${esc(fecha(a.inicio))} al ${esc(fecha(a.fin))} · ${esc(a.folio)}</small></li>`).join('')}</ul>${i?'<p class="coverage-alert">Hay registros en el periodo. Verifica la disponibilidad antes de continuar.</p>':''}`:'<p>Sin registros en las fuentes consultadas.</p>')
   if(r.incompleto)add(node,'<p class="coverage-alert">Consulta parcial. Verifica con Personal los trámites del sistema anterior.</p>')
   if(!i){
    bloqueoPago=r.bloqueoPago||''
    if(bloqueoPago){
     add(node,'<p class="coverage-error" role="alert">'+esc(bloqueoPago)+'</p>')
     const retry=document.createElement('button')
     retry.type='button';retry.textContent='Volver a verificar nivelación';retry.onclick=()=>refresh(0)
     node.append(retry)
    }
    return
   }
   info=r
   actualizarHoras()
   if(d.tipo==='NIVELACION'){
    if(personaNivel!==mat){
     for(const k of ['crm','suplente_61','antiguedad'])campo(k).value=''
     personaNivel=mat
    }
    if(!campo('antiguedad').value&&r.anios!=null)campo('antiguedad').value=r.anios
    calcular()
   }
   if(r.bloqueoHorario){add(node,'<p role="alert" class="coverage-error">'+esc(r.bloqueoHorario)+'</p>');return}
   if(d.tipo==='TIEMPO_EXTRA'&&r.bloqueoNivel){
    add(bolsa,'<p role="alert" class="coverage-error">'+esc(r.bloqueoNivel)+'</p><p class="coverage-note">Procedimiento 1A74-003-031 · apartado 5.2.13 · página 11. Para niveles superiores, el procedimiento contempla el pago con tope salarial.</p>')
    return
   }
   if(d.tipo==='TIEMPO_EXTRA'&&(d.excepcion||d.motivo==='TRASLADO'))bolsa.textContent='Excepción justificada al límite quincenal.'
   if(d.tipo!=='CONTRATO')return
   const referencia=r.circular?'<p><b>Categoría de la plaza '+esc(r.base)+' · Suplente '+esc(r.cat)+'</b><br>Oficio 09 E1 61 1A75/00459_GD · Anexo 1 · Política 5.2.55 del procedimiento 1A75-003-010. <a href="/api/contratacion/circular.pdf" target="_blank" rel="noopener">Ver circular (PDF)</a></p>'+([r.base,r.cat].includes('215600')?'<p>Para Químico Clínico verifica las carreras previstas en el CCT.</p>':''):''
   bolsa.innerHTML=referencia
   if(r.primerContrato&&!r.bloqueo)add(bolsa,'<p class="coverage-note">Observaciones de la papeleta · <b>1er contrato</b></p>')
   if(!r.lista){
    add(bolsa,'<p class="coverage-alert" role="alert">'+esc(r.bloqueo||(r.fuera?'La persona no figura en la lista de esta plaza.':'Bolsa de Trabajo pendiente de carga. El orden de prelación aún no se puede verificar.'))+'</p>')
    return
   }
   const corte=r.fechaBolsa?' · Zona '+esc(r.zonaBolsa)+' · '+esc(fecha(r.fechaBolsa)):''
   function listado(rows){
    return '<ol>'+rows.map(a=>{
     const estado=a.tc==='02'?'Interina vigente':a.ocupado?'Plaza vigente':a.contratos||'Sin contrato en el periodo'
     const texto=[a.nombre,a.matricula,a.tc&&'TC '+a.tc,estado].filter(Boolean).map(v=>esc(v)).join(' · ')
     return '<li>'+(a.matricula===mat?'<strong>'+texto+'</strong>':texto)+'</li>'
    }).join('')+'</ol>'
   }
   if(r.circular)add(bolsa,'<h3>Prioridad de la categoría de la plaza</h3>'+(r.original.length?listado(r.original):'<p>Sin suplentes en el listado de esta categoría para la zona.</p>'))
   add(bolsa,'<h3>Bolsa de Trabajo · Lugar '+r.lista.length+corte+'</h3>'+listado(r.lista))
   if(r.bloqueo)add(bolsa,'<p class="coverage-alert" role="alert">'+esc(r.bloqueo)+'</p>')
   if(r.pendientes.length){
    add(bolsa,'<p class="coverage-alert">Hay '+r.pendientes.length+' suplente(s) con prioridad sin contrato. Verifica si ya se reportaron a Bolsa de Trabajo o si su horario impide la contratación. Selecciona el motivo para continuar.</p>')
    report.hidden=false;f.precedentes.value=r.pendientes.join(',')
   }
  }).catch(e=>{if(token===tokens[i]){node.textContent=e.message;const b=document.createElement('button');b.type='button';b.textContent='Reintentar';b.onclick=()=>refresh(i);node.append(b)}})
 }
 function avanzar(){
  const d=data(),ctx=context()
  if(step===1){
   if(vacante()&&(!ctx.plaza||ctx.plaza.ocupante_matricula||d.titular))return fail('Busca una plaza vacante por número y selecciona la coincidencia.')
   if(!especial()&&(!ctx.plaza||(!d.titular&&!vacante())))return fail('Selecciona al titular y su plaza.')
   if(d.tipo==='CONTRATO'&&impedimento(ctx.plaza))return fail(impedimento(ctx.plaza))
   if(!d.motivo||!d.inicio||!d.fin||d.fin<d.inicio)return fail('Selecciona el motivo y un periodo válido.')
   if(periodoQ(d.inicio)!==periodoQ(d.fin))return fail('Divide la solicitud al día 15 o al cierre del mes. No puede cambiar de quincena.')
   const descanso=bloqueoInicio(d)
   if(descanso)return fail(descanso)
   const falta=salidaPendiente(d,ctx.plaza)
   if(falta&&d.inicio===d.fin)return fail(falta)
   if(cubreDescansos(d)&&!buildPlan(d).jornadas)return fail('El periodo debe incluir un descanso del titular.')
   if(!ready())return fail('Verifica que esté disponible el padrón de la quincena.')
   if(d.titular&&consultas[0]!==d.titular)return fail('Espera la consulta de ausencias o reintenta.')
   if(bloqueoPago)return fail(bloqueoPago)
   if(especial()&&!d.jornada_id)return fail('Selecciona un programa autorizado.')
   if(!justificar.hidden&&!d.observaciones_extra)return fail('Especifica la justificación en observaciones.')
   if(!d.validado)return fail('Marca la casilla de validación para continuar.')
   if(!d.unidad||!d.servicio)return fail('Completa la unidad y el servicio.')
   refresh(1);go(2)
  }else if(step===2){
   if(!ctx.suplente||(d.titular===d.suplente&&!permiteMismoTitular(d)))return fail('Elige otra persona para la cobertura.')
   if(info.bloqueoHorario)return fail(info.bloqueoHorario)
   if(d.tipo==='TIEMPO_EXTRA'&&info.bloqueoNivel)return fail(info.bloqueoNivel)
   if(consultas[1]!==d.suplente)return fail('Espera la consulta de disponibilidad o reintenta.')
   const falta=salidaPendiente(d,ctx.plaza)
   if(falta)return fail(falta)
   const exceso=controlHoras(d,{...ctx,...info},buildPlan(d)).error
   if(exceso)return fail(exceso)
   const errors=validarCobertura(d,{...ctx,...info},buildPlan(d))
   if(errors.length)return fail(errors.join(' '))
   calcular()
   if(q('[data-cost]').dataset.error)return fail(q('[data-cost]').dataset.error)
   if(especial()&&q('[data-balance]').classList.contains('coverage-error'))return fail('Revisa el aviso del programa sobre periodo, categoría o saldo.')
   if(especial()&&!d.jornada_id)return fail('Regresa y selecciona un programa autorizado.')
   if(!d.horario)return fail(especial()?'Indica el horario del programa.':'La plaza no tiene horario registrado. Solicita la corrección a Personal.')
   if(d.tipo==='TIEMPO_EXTRA'&&(!d.horas_dia||d.horas_dia<0||d.horas_dia>24))return fail('Revisa las horas por jornada.')
   go(3)
  }
 }
 q('[data-next]').onclick=avanzar
 q('[data-back]').onclick=()=>go(step-1)
 q('[data-route]').value=programa(initial)?'programa':'ausencia'
 function cambiar(){
  if(especial()){f.unidad.value='';f.servicio.value='';f.horario.value='';f.horario_codigo.value='';f.horas_dia.value='';clear();unidades.value='';queueMicrotask(programas)}
  if(!data().titular&&f.plaza.value)clear()
  f.excepcion.value='';f.jornada_id.value='';f.observaciones_extra.value=''
  motivos();display();refresh(0);calcular()
 }
 q('[data-route]').onchange=cambiar
 pick.querySelectorAll('button[data-type]').forEach(b=>b.onclick=()=>{
  if(f.tipo.value!==b.dataset.type){f.tipo.value=b.dataset.type;q('[data-route]').value='ausencia';f.motivo.value='';cambiar()}
  go(1)
 })
 form.addEventListener('change',e=>{
  if([f.inicio,f.fin,f.plaza].includes(e.target)||e.target.matches('[data-rest="titular"]')){
   campo('dias').value=''
   if(e.target===f.plaza)campo('titular_61').value=''
  }
  if(e.target===f.motivo&&((vacante()&&data().titular)||(!vacante()&&!data().titular&&f.plaza.value)))clear()
  if(step===1&&e.target===f.inicio&&f.fin.value&&f.fin.value<f.inicio.value)f.fin.value=''
  if(e.target===f.motivo)f.excepcion.value=''
  if(e.target===f.inicio)actualizarPeriodo()
  if(step===2&&especial()&&[f.horario,f.horario_codigo].includes(e.target))refresh(1)
  if([f.motivo,f.excepcion,f.plaza,f.jornada_id,f.fin].includes(e.target)){display();refresh(0)}
  if(step===1&&e.target!==f.validado&&!e.target.matches("[data-person-search]"))f.validado.checked=false
 })
 form.addEventListener('submit',e=>{if(step!==3){e.preventDefault();e.stopImmediatePropagation();avanzar()}},true)
 motivos();step=initial.tipo?1:0;display();refresh(0);report.hidden=true
 return {refresh,actualizarPeriodo,info:()=>info}
}
