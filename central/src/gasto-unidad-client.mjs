import {pesos} from './cobertura-costos.mjs'
const tipos={CONTRATO:'Sustitución',TIEMPO_EXTRA:'Tiempo extra',NIVELACION:'Nivelación',GUARDIA_FESTIVA:'Guardia'}
const meses='Ene Feb Mar Abr May Jun Jul Ago Sep Oct Nov Dic'.split(' ')
const dinero=n=>pesos(n/100)
const total=filas=>filas.reduce((s,r)=>s+(r.centavos||0),0)
export async function graficaGasto(pick,api,esc,corte){
 const card=document.createElement('section')
 card.className='coverage-card gasto-unidad'
 pick.append(card)
 card.innerHTML='<h2>Gasto estimado de coberturas</h2><p role="status">Consultando solicitudes…</p>'
 const estado=card.querySelector('p')
 try{
  const {filas,unidades,global,presupuesto,programas=[]}=await api('/api/contratacion/gastos-unidad')
  if(!unidades.length&&!global){estado.textContent='Sin unidad de servicio asignada. Consulta a Personal para vincular tu unidad.';return}
  const opciones=new Map(unidades.map(u=>[u.clave,u.nombre]))
  for(const r of filas)opciones.set(r.clave,r.unidad)
  const anio=String(corte?.quincena||new Date().getFullYear()).slice(0,4)
  const years=new Set([anio,...filas.map(r=>r.quincena.slice(0,4))])
  estado.remove()
  card.insertAdjacentHTML('beforeend',`<style>
  .gasto-unidad{min-width:0;max-width:100%;overflow-wrap:anywhere;margin-top:18px;text-align:center}
  .gasto-unidad .gu-filtros{display:flex;flex-wrap:wrap;justify-content:center;align-items:end;gap:12px}
  .gu-filtros label{min-width:0;max-width:100%}.gu-filtros select{max-width:100%}
  .gu-total{margin:18px auto 6px;color:#00543c;font-size:clamp(20px,4vw,31px);font-weight:800;overflow-wrap:anywhere}
  .gu-meses{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px;align-items:end;margin:14px 0}
  .gasto-unidad .gu-meses button{display:grid;justify-items:center;align-items:end;grid-template-rows:104px auto;gap:6px;min-width:0;padding:4px 0;font-size:12px;color:#174b40;background:transparent;border:1px solid transparent;border-radius:8px}
  .gu-meses i{width:65%;max-width:42px;border-radius:5px 5px 1px 1px;background:#08765a}
  .gu-meses button[aria-pressed=true]{border-color:#af8841;background:#fff7e6}.gu-meses button[aria-pressed=true] i{background:#b48a40}
  .gu-montos{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));gap:8px}
  .gu-montos div{background:#edf6f2;padding:12px 5px;border-radius:10px;overflow-wrap:anywhere}.gu-montos b{display:block;margin-top:6px}
  @media(max-width:600px){.gu-meses{grid-template-columns:repeat(6,minmax(0,1fr))}.gasto-unidad .gu-meses button{grid-template-rows:65px auto}}
  </style><div class="gu-filtros">${global?'<label>Unidad de servicio<select data-gu-unidad><option value="*">Todas las unidades</option></select></label>':'<strong>'+esc(unidades[0].nombre)+'</strong>'}
  <label>Año<select data-gu-anio></select></label></div><div data-gu-body></div>
  <p class="coverage-note">Estimación por mes de la quincena solicitada. Incluye solicitudes en tránsito y autorizadas. No acredita pago en nómina.</p>`)
  const unidad=card.querySelector('[data-gu-unidad]'),year=card.querySelector('[data-gu-anio]'),body=card.querySelector('[data-gu-body]')
  if(unidad)for(const [clave,nombre] of opciones)unidad.add(new Option(nombre,clave))
  for(const y of years)year.add(new Option(y,y))
  let mes=Number(corte?.quincena?.slice(-3))?Math.ceil(Number(corte.quincena.slice(-3))/2):new Date().getMonth()+1
  function draw(){
   const anuales=filas.filter(r=>r.quincena.startsWith(year.value))
   const rows=anuales.filter(r=>!unidad||unidad.value==='*'||r.clave===unidad.value)
   const numero=r=>Math.ceil(Number(r.quincena.slice(-3))/2)
   const importes=meses.map((_,i)=>total(rows.filter(r=>numero(r)===i+1)))
   const max=Math.max(1,...importes)
   const actuales=rows.filter(r=>numero(r)===mes)
   const faltan=rows.reduce((n,r)=>n+r.solicitudes-r.calculadas,0)
   body.innerHTML=`<div class="gu-total">${dinero(total(rows))}</div> Total de ${year.value}
    <div class="gu-meses">${meses.map((m,i)=>`<button type="button" data-mes="${i+1}" aria-pressed="${mes===i+1}" title="${m} · ${dinero(importes[i])}" aria-label="${m} · ${dinero(importes[i])}"><i style="height:${importes[i]?Math.max(4,importes[i]/max*100):2}%"></i>${m}</button>`).join('')}</div>
    <p aria-live="polite"><b>${meses[mes-1]} · ${dinero(total(actuales))}</b> · Acumulado a ese mes ${dinero(total(rows.filter(r=>numero(r)<=mes)))}</p>
    <div class="gu-montos">${Object.entries(tipos).map(([key,label])=>`<div>${label}<b>${dinero(total(actuales.filter(r=>r.tipo===key)))}</b></div>`).join('')}</div>
    ${faltan?'<p class="coverage-alert">Solicitudes sin cálculo excluidas del año: '+faltan+'</p>':''}`
   if(unidad?.value==='*'){
    const lista=[...opciones].map(([k,n])=>[n,anuales.filter(r=>r.clave===k)]).filter(([,a])=>a.length).sort((a,b)=>total(b[1])-total(a[1]))
    if(lista.length)body.insertAdjacentHTML('beforeend','<h3>Unidades con solicitudes</h3><div class="coverage-table"><table><thead><tr><th>Unidad</th><th>'+meses[mes-1]+'</th><th>Acumulado</th></tr></thead><tbody>'+lista.map(([n,a])=>'<tr><td>'+esc(n)+'</td><td>'+dinero(total(a.filter(r=>numero(r)===mes)))+'</td><td>'+dinero(total(a.filter(r=>numero(r)<=mes)))+'</td></tr>').join('')+'</tbody></table></div>')
   }
  }
  body.onclick=e=>{const b=e.target.closest('[data-mes]');if(b){mes=Number(b.dataset.mes);draw();body.querySelector('[data-mes="'+mes+'"]').focus({preventScroll:true})}}
  year.onchange=draw
  if(unidad)unidad.onchange=draw
  draw()
  panelPresupuesto(card,presupuesto,global,esc)
  panelEspeciales(card,programas)
  const jump=document.createElement('button')
  jump.type='button'
  jump.textContent='Ver presupuesto de programas especiales 2027'
  jump.onclick=()=>{const panel=card.querySelector('[data-especiales]');panel.focus({preventScroll:true});panel.scrollIntoView({block:'start'})}
  pick.firstElementChild.querySelector('.coverage-actions').prepend(jump)
 }catch(error){estado.textContent=error.message;const btn=document.createElement('button');btn.type='button';btn.textContent='Reintentar';btn.onclick=()=>{card.remove();graficaGasto(pick,api,esc,corte)};card.append(btn)}
}

function panelPresupuesto(card,datos,global,esc){
 const panel=document.createElement('section')
 card.append(panel)
 if(!datos){
  panel.innerHTML='<p>Sin presupuesto vinculado a esta adscripción. Consulta a Personal.</p>'
  return
 }
 panel.innerHTML=`<hr><h2>Presupuesto 2027</h2><div class="gu-filtros">
 <label>Unidad presupuestal<select data-pres-unidad></select></label>
 <label>Concepto<select data-pres-tipo><option value="">Todos los conceptos</option></select></label></div>
 <div data-pres-detalle></div><p class="coverage-note">Saldo estimado frente a solicitudes vigentes de la adscripción. El tiempo extra ordinario excluye programas especiales. El ejercido 2026 se muestra como referencia y no se descuenta del presupuesto 2027.</p>`
 const unidad=panel.querySelector('[data-pres-unidad]'),tipo=panel.querySelector('[data-pres-tipo]'),detalle=panel.querySelector('[data-pres-detalle]')
 if(global)unidad.add(new Option('Todas las unidades presupuestales',''))
 for(const u of datos.unidades)unidad.add(new Option(u.clave+' · '+u.nombre,u.clave))
 unidad.disabled=!global
 for(const [k,v] of Object.entries(tipos))tipo.add(new Option(v,k))
 function render(){
  const us=datos.unidades.filter(u=>!unidad.value||u.clave===unidad.value)
  const solicitudes=datos.gasto.filter(r=>(!unidad.value||r.clave===unidad.value)&&(!tipo.value||r.tipo===tipo.value))
  const partidas=tipo.value?[tipo.value]:Object.keys(tipos)
  const suma=(a,i)=>us.reduce((s,u)=>s+partidas.reduce((t,k)=>t+(u.datos[a]?.[k]?.[i]||0),0),0)
  const filas=meses.map((nombre,i)=>({nombre,ejercido:suma(2026,i),pres:suma(2027,i),gasto:total(solicitudes.filter(r=>Math.ceil(Number(r.quincena.slice(-3))/2)===i+1))}))
  const anual=filas.reduce((s,r)=>s+r.pres,0),usado=total(solicitudes)
  const max=Math.max(1,...filas.map(r=>Math.max(r.pres,r.gasto)))
  let acumulado=0
  const saldo=v=>'<b style="color:'+(v<0?'#a52039':'#00543c')+'">'+dinero(v)+'</b>'
  detalle.innerHTML=`<div class="gu-total">${dinero(anual)}</div>Presupuesto anual
   <div class="gu-montos"><div>Solicitado en 2027<b>${dinero(usado)}</b></div><div>Saldo anual estimado${saldo(anual-usado)}</div></div>
   ${!unidad.value&&datos.sinClave?'<p class="coverage-alert">Sin asignación presupuestal: '+dinero(datos.sinClave)+'</p>':''}
   ${solicitudes.some(r=>r.faltantes)?'<p class="coverage-alert">Hay solicitudes sin cálculo que no se descontaron.</p>':''}
   <div class="coverage-table" style="overflow-x:auto"><table style="min-width:690px"><thead><tr><th>Mes</th><th>Ejercido 2026</th><th>Presupuesto 2027</th><th>Solicitado 2027</th><th>Saldo mensual</th><th>Saldo acumulado</th></tr></thead><tbody>
   ${filas.map(r=>{
    acumulado+=r.pres-r.gasto
    const barra=(n,color)=>dinero(n)+'<div style="height:5px;border-radius:8px;background:'+color+';width:'+Math.max(0,n/max*100)+'%"></div>'
    return '<tr><th>'+r.nombre+'</th><td>'+dinero(r.ejercido)+'</td><td>'+barra(r.pres,'#13785f')+'</td><td>'+barra(r.gasto,'#b48a40')+'</td><td>'+saldo(r.pres-r.gasto)+'</td><td>'+saldo(acumulado)+'</td></tr>'
   }).join('')}</tbody></table></div>
   ${!tipo.value||tipo.value==='NIVELACION'?'<p class="coverage-note">Nivelación ajustada proporcionalmente al presupuesto autorizado de $7,934,284.00.</p>':''}`
 }
 unidad.onchange=tipo.onchange=render
 render()
}

function panelEspeciales(card,programas){
 const panel=document.createElement('section')
 panel.dataset.especiales=''
 panel.tabIndex=-1
 panel.style.scrollMarginTop='100px'
 card.append(panel)
 panel.innerHTML='<hr><h2>Programas especiales · Presupuesto 2027</h2>'
 if(!programas.length){
  panel.insertAdjacentHTML('beforeend','<p>No hay asignaciones de programas especiales vinculadas a esta adscripción para 2027.</p>')
  return
 }
 panel.insertAdjacentHTML('beforeend',`<style>
 [data-especiales] .gu-filtros label{flex:1 1 270px;min-width:0}
 [data-especiales] select{width:100%;text-overflow:ellipsis}
 [data-especiales] .gu-meses span{display:flex;width:88%;gap:2px;height:100%;align-items:end;justify-content:center}
 [data-especiales] .gu-meses i{width:40%;max-width:26px}
 [data-especiales] .gu-meses button i:first-child{background:#08765a}
 [data-especiales] .gu-meses button i:last-child{background:#ba862e}
 [data-especiales] .gu-meses button[aria-pressed=true]{background:#fff3d8;border:1px solid #ba862e}
 [data-especiales] .gu-meses button{height:100%}
 [data-especiales] th,[data-especiales] td{white-space:nowrap;text-align:right}
 </style><div class="gu-filtros"><label>Unidad del programa<select data-pe-unidad></select></label>
 <label>Programa o estrategia<select data-pe-programa></select></label></div>
 <p data-pe-nombre></p><div data-pe-resumen></div>
 <p><b style="color:#08765a">■ Autorizado</b>　<b style="color:#925f04">■ Solicitado</b> · Selecciona un mes</p>
 <div class="gu-meses" data-pe-barras></div>
 <div aria-live="polite" data-pe-mes></div>
 <details><summary style="cursor:pointer;padding:12px">Ver los 12 meses y saldos acumulados</summary>
 <div class="coverage-table" style="overflow-x:auto"><table style="min-width:680px"><thead><tr><th>Mes</th><th>Autorizado</th><th>Solicitado</th><th>Saldo del mes</th><th>Saldo acumulado</th></tr></thead><tbody></tbody></table></div></details>
 <p class="coverage-note">El saldo mensual descuenta solicitudes vigentes del programa. El acumulado es informativo. Cada solicitud se valida contra la asignación de su unidad, estrategia y mes.</p>`)
 const q=s=>panel.querySelector(s),unidad=q('[data-pe-unidad]'),programa=q('[data-pe-programa]')
 const unidades=new Map(programas.map(j=>[j.adscripcion,j.unidad]))
 if(unidades.size>1)unidad.add(new Option('Todas las unidades disponibles',''))
 for(const [k,n] of [...unidades].sort((a,b)=>a[1].localeCompare(b[1],'es')))unidad.add(new Option(k===n?k:k+' · '+n,k))
 unidad.disabled=unidades.size===1
 const hoy=new Date()
 let mes=hoy.getFullYear()===2027?hoy.getMonth():0,filas=[]
 const sumar=(a,k,i)=>a.reduce((v,j)=>v+j[k][i],0)
 const saldo=n=>`<b style="color:${n<0?'#a52039':'#00543c'}">${dinero(n)}</b>`
 function detalle(){
  const r=filas[mes]
  q('[data-pe-mes]').innerHTML=`<h3>${meses[mes]} 2027</h3><div class="gu-montos"><div>Autorizado<b>${dinero(r.pres)}</b></div><div>Solicitado<b>${dinero(r.usado)}</b></div><div>Saldo mensual${saldo(r.saldo)}</div><div>Saldo acumulado${saldo(r.acum)}</div></div>`
  q('[data-pe-barras]').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mes)))
 }
 function render(){
  const rows=programas.filter(j=>(!unidad.value||j.adscripcion===unidad.value)&&(!programa.value||j.estrategia===programa.value))
  q('[data-pe-nombre]').textContent=programa.value?programa.selectedOptions[0].textContent:new Set(rows.map(j=>j.estrategia)).size+' estrategias · '+rows.length+' asignaciones'
  let anual=0,solicitado=0
  filas=meses.map((m,i)=>{
   const pres=sumar(rows,'meses',i),usado=sumar(rows,'reservas',i)
   anual+=pres;solicitado+=usado
   return {m,pres,usado,saldo:pres-usado,acum:anual-solicitado}
  })
  q('[data-pe-resumen]').innerHTML=`<div class="gu-total">${dinero(anual)}</div>Autorizado anual<div class="gu-montos"><div>Solicitado en 2027<b>${dinero(solicitado)}</b></div><div>Saldo anual${saldo(anual-solicitado)}</div></div>`
  const top=Math.max(1,...filas.flatMap(r=>[r.pres,r.usado]))
  const barra=n=>`<i style="height:${n?Math.max(2,n/top*100):0}%"></i>`
  q('[data-pe-barras]').innerHTML=filas.map((r,i)=>{
   const title=r.m+' · Autorizado '+dinero(r.pres)+' · Solicitado '+dinero(r.usado)
   return `<button type="button" data-pe-idx="${i}" title="${title}" aria-label="${title}"><span>${barra(r.pres)}${barra(r.usado)}</span>${r.m}</button>`
  }).join('')
  q('tbody').innerHTML=filas.map(r=>`<tr><th>${r.m}</th><td>${dinero(r.pres)}</td><td>${dinero(r.usado)}</td><td>${saldo(r.saldo)}</td><td>${saldo(r.acum)}</td></tr>`).join('')
  detalle()
 }
 function cambiarUnidad(){
  const items=new Map(programas.filter(j=>!unidad.value||j.adscripcion===unidad.value).map(j=>[j.estrategia,j.clave+' · '+j.nombre]))
  programa.replaceChildren(new Option('Todos los programas',''))
  for(const [id,n] of [...items].sort((a,b)=>a[1].localeCompare(b[1],'es')))programa.add(new Option(n,id))
  render()
 }
 q('[data-pe-barras]').onclick=e=>{const b=e.target.closest('button');if(b){mes=Number(b.dataset.peIdx);detalle()}}
 unidad.onchange=cambiarUnidad
 programa.onchange=render
 cambiarUnidad()
}
