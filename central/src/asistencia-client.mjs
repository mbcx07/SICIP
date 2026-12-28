import {panelPersonal} from './panel-personal.mjs'
import {mostrarDocumento} from './documento-visor.mjs'
import {puede,esAdmin} from './accesos.mjs'
import {contorno} from './asistencia-mapa.mjs'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const turno=['Todos los turnos','Matutino','Vespertino','Nocturno','Móvil','Jornada acumulada']
const semana=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']
const nombres={directorio:'Buscar suplente de TXT',visita:'Reporte diario de ausentismo',monitor:'Seguimiento de ausencias'}
const fecha=n=>new Date(Date.now()-7*3600000+n*86400000).toISOString().slice(0,10)
const mx=f=>f.split('-').reverse().join('/')
const pct=n=>n==null?'—':n.toFixed(1)+' %'
const estado={verde:'Cobertura completa',rojo:'Sin cobertura',amarillo:'Cobertura parcial',gris:'Sin ausencias registradas'}
const marca=r=>'<b class="adot '+r.color+'">'+estado[r.color]+'</b>'
const coords={'LA PAZ':[-110.31,24.14],'GRO NGO.':[-114.06,27.97],'CD. CONST.':[-111.66,25.03],'SN JOSE CABO':[-109.70,23.06],'CABO SN LUCAS':[-109.92,22.89],'BAHIA ASUNCION':[-114.30,27.14],'PTO SN CARLOS':[-112.1,24.79],'STA ROSALIA':[-112.27,27.34],'PTO LOPEZ MATEOS':[-112.12,25.19],LORETO:[-111.35,26.01],'ISLA CEDROS PUEBLO':[-115.18,28.1],INSURGENTES:[-111.78,25.26],'BAHIA TORTUGAS':[-114.9,27.69],'LA BOCANA':[-113.7,26.8],MIRAFLORES:[-109.77,23.37],'LOS PLANES':[-109.94,23.97],'LA RIVERA':[-109.58,23.59]}
const style=`<style>
.adi{color:#153f36;text-align:left}.adi .arow{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin:14px 0}
.adi :is(button,.wa){font:inherit;font-weight:600;background:#006349;color:white;border:0;padding:10px 15px;border-radius:9px;cursor:pointer;text-decoration:none}
.adi :is(button,.wa):hover{background:#014132}.adi button.danger{background:#99263d}
.adi :is(input,select){width:auto;max-width:100%;padding:9px;border:1px solid #b9cfc7;border-radius:7px}.adi input[type=checkbox]{width:18px;height:18px;vertical-align:middle}
.adi article,.adi details{background:white;border:1px solid #d2e4df;padding:16px;border-radius:14px;margin:12px 0}.adi summary{cursor:pointer;font-weight:bold}
.adi table{width:100%;font-size:14px;border-collapse:collapse}.adi td,.adi th{padding:10px;text-align:left;border-bottom:1px solid #d7e7e3}.adi th{background:#00543e;color:white}
.adi .adot:before{content:'● ';color:var(--dot)}.adi .verde{--dot:#00855d}.adi .rojo{--dot:#c62546}.adi .amarillo{--dot:#d39500}.adi .gris{--dot:#788693}
.adi .amap{display:grid;grid-template-columns:minmax(310px,57%) 1fr;gap:16px}.adi svg{width:100%;max-height:550px;background:#e4f3f5;border-radius:16px}.adi g{cursor:pointer;pointer-events:bounding-box}.adi g:hover circle,.adi g:focus circle{stroke:#00352b;stroke-width:4}.adi .alist{max-height:370px;overflow:auto}.adi button.aitem{display:block;background:white;color:#164538;text-align:left;border:1px solid #d9e8e3;margin:5px 0;width:100%}.adi button.aitem:hover{background:#ecf8f2}.adi .akpi{flex:1;min-width:100px}.adi strong{display:block;font-size:22px}.adi [role=alert]{color:#a5213c}@media(max-width:820px){.adi .amap{display:block}}
.adi g circle{transition:stroke-width .18s ease}.adi g:hover text,.adi g:focus text{fill:#006345;text-decoration:underline}.adi .aitem{transition:box-shadow .2s}.adi .aitem[aria-pressed=true],.adi .aitem:hover{box-shadow:inset 4px 0 #00745b}.adi button:disabled{opacity:.55;cursor:default}</style>`
const opts=a=>a.map(x=>'<option>'+esc(x)+'</option>').join('')
const api=(m,d)=>window.SICIPCentral.api('/api/asistencia/'+m,{method:'POST',body:JSON.stringify(d)})
function abrir(m,b){
 const dir=m==='directorio',vis=m==='visita'
 const root=panelPersonal('asistencia-'+m,b,nombres[m],style+'<div class="adi"><div class="arow"><label>Fecha <input type="date" id="af" value="'+fecha(0)+'" '+(dir?'min':'max')+'="'+fecha(0)+'"></label>'+(vis?'<button id="aim" disabled>Imprimir reporte</button>':'')+'<select aria-label="Turno"  id="at">'+turno.map((t,i)=>dir&&!i?'':'<option value="'+(i||'')+'">'+t+'</option>').join('')+'</select>'+'<button id="actualiza">Actualizar</button></div><div role="alert"></div><div id="ac"></div></div>')
 if(dir||vis)root.querySelector('.pm-eyebrow').textContent=dir?'Solicitudes personales':'Jefe de Servicio'
 const q=s=>root.querySelector(s),out=q('#ac'),error=q('[role=alert]')
 let seq=0,servicio='',unidad=''
 const run=fn=>async()=>{error.textContent='';try{await fn()}catch(e){error.textContent=e.message;error.scrollIntoView({block:'nearest'})}}
 const cargar=run(async()=>{
  const n=++seq,f=q('#af').value,t=q('#at').value
  if(vis)q('#aim').disabled=true
  out.textContent='Consultando…'
  const post=d=>api(m,{fecha:f,turno:t,unidad,...d})
  if(vis&&esAdmin(window.SICIPCentral.user)&&!q("#aunidad")){
   const {unidades}=await api("monitor",{fecha:f})
   if(n!==seq)return
   const select=document.createElement("select");select.id="aunidad";select.setAttribute("aria-label","Unidad")
   select.add(new Option("Selecciona la unidad",""))
   for(const x of unidades)if(x.clave!=="?")select.add(new Option(x.nombre,x.clave))
   select.onchange=()=>{unidad=select.value;cargar()};q("#at").after(select)
  }
  if(vis&&q("#aunidad")&&!unidad){out.textContent="Elige una unidad para consultar la lista.";return}
  const data=await post(dir?{op:'perfil'}:{})
  if(n!==seq)return
  if(dir)return directorio(data,out,q,post,run,cargar,f,t)
  if(!vis)return monitor(data,out,q)
  const pendientes=data.personas.filter(x=>!x.ciclo&&!x.motivo)
  const personas=data.personas.filter(x=>x.trabaja||x.motivo)
  const servicios=[...new Set([...personas,...pendientes].map(x=>x.servicio))].sort()
  out.innerHTML='<h2>'+esc(data.unidad)+'</h2><div class="arow"><select aria-label="Servicio" id="as"><option value="">Todos los servicios</option>'+opts(servicios)+'</select><input id="abus" placeholder="Nombre, matrícula o plaza"></div><div id="alist"></div>'+(pendientes.length?'<details><summary>'+pendientes.length+' plazas sin jornada vinculada</summary><p>Falta el calendario de trabajo y descansos para esta matrícula y plaza. Personal debe verificarlo antes de registrar faltas. Estos casos no cuentan como inasistencias.</p><div id="sinrol"></div></details>':'')
  if(servicios.includes(servicio))q('#as').value=servicio
  function pintar(){
   servicio=q('#as').value
   if(q('#sinrol')){
    const sin=pendientes.filter(r=>!servicio||r.servicio===servicio)
    q('#sinrol').parentElement.hidden=!sin.length
    q('#sinrol').previousElementSibling.previousElementSibling.textContent=sin.length+' plazas sin jornada vinculada'
    q('#sinrol').innerHTML=sin.map(r=>'<p>'+esc([r.nombre,r.id,r.plaza,r.categoria,r.servicio].join(' · '))+'</p>').join('')
   }
   const rows=personas.filter(x=>!servicio||x.servicio===servicio)
   const list=rows.filter(x=>(x.nombre+' '+x.id+' '+x.plaza).toLowerCase().includes(q('#abus').value.toLowerCase()))
   q('#aim').disabled=false
   q('#aim').onclick=()=>imprimir(data,rows,servicio,t)
   q('#alist').innerHTML='<p>'+list.length+' registros · La impresión incluye todas las incidencias del servicio y turno seleccionados.</p><div style="overflow:auto"><table><tr><th>Trabajador / plaza</th><th>Servicio y horario</th><th>Incidencia y cobertura</th><th>Visita</th></tr>'+list.map((r,i)=>'<tr><td>'+esc(r.nombre)+'<br>'+esc(r.id+' · '+r.plaza)+'<br>'+esc(r.categoria)+'</td><td>'+esc(r.servicio)+'<br>'+esc(r.horario)+'</td><td>'+esc(r.motivo||(r.trabaja?r.revisado?'Presente':'Sin ausencia':'Verificar jornada'))+'<br>'+esc(r.cobertura)+'<br>'+esc(r.nota)+'</td><td data-i="'+i+'">'+(r.falta?'<button data-e="RETIRO">Retirar falta</button>':r.trabaja&&!r.motivo?'<button data-e="PRESENTE">Presente</button> <button class="danger" data-e="F">Falta</button>':'')+'</td></tr>').join('')+'</table></div>'
   out.querySelectorAll('[data-e]').forEach(btn=>btn.onclick=run(async()=>{
    const r=list[btn.parentNode.dataset.i],estado=btn.dataset.e
    const nota=prompt(btn.textContent+' · '+r.nombre+(estado==='F'?'\nSe bloquearán TXT y pases de entrada de esa fecha.':'')+'\nObservaciones',r.nota)
    if(nota===null)return
    await post({estado,id:r.id,plaza:r.plaza,version:r.version,nota})
    await cargar()
   }))
  }
  q('#as').onchange=q('#abus').oninput=pintar;pintar()
 })
 q('#af').onchange=q('#at').onchange=q('#actualiza').onclick=cargar
 if(vis)q('#af').oninput=()=>{q('#aim').disabled=true}
 cargar()
}
function imprimir(d,rows,s,t){
 const codes=['F','L','I','C','B','V','P']
 mostrarDocumento('<html><style>body{font:12px Arial}table{border-collapse:collapse;width:100%}th,td{border:1px solid;padding:5px}footer{text-align:center;margin:65px auto 0;border-top:1px solid;width:320px}@page{size:letter landscape}.adi g circle{transition:stroke-width .18s ease}.adi g:hover text,.adi g:focus text{fill:#006345;text-decoration:underline}.adi .aitem{transition:box-shadow .2s}.adi .aitem[aria-pressed=true],.adi .aitem:hover{box-shadow:inset 4px 0 #00745b}.adi button:disabled{opacity:.55;cursor:default}</style><img src="/imss-logo.svg" width="54" style="float:left;margin-right:15px"><h2>Instituto Mexicano del Seguro Social · Reporte diario de ausentismo</h2>OOAD 03 Baja California Sur · '+esc(d.unidad)+' · '+esc(s||'Todos los servicios')+' · '+turno[t||0]+'<p>Reporte del '+mx(d.fecha)+' · Elaboración '+mx(fecha(0))+'</p><table><thead><tr><th>Nombre</th><th>Matrícula</th>'+codes.map(k=>'<th>'+k+'</th>').join('')+'<th>Observaciones</th></tr></thead>'+rows.filter(x=>x.motivo||x.nota||x.cobertura).map(x=>'<tr><td>'+esc(x.nombre)+'</td><td>'+esc(x.id)+'</td>'+codes.map(k=>'<td>'+(x.claves.includes(k)?'X':'')+'</td>').join('')+'<td>'+esc([x.servicio,x.motivo,x.cobertura,x.nota].filter(Boolean).join(' · '))+'</td></tr>').join('')+'</table><p>F Falta · L Licencia · I Incapacidad · C Comisión · B Beca · V Vacaciones · P Pase de entrada o salida</p><footer>'+esc(d.jefe)+'<br>Nombre y firma del jefe de servicio</footer>1A74-009-020 · Procedimiento 1A74-003-034, anexo 8</html>')
}
function directorio({yo:y,oferta:o,celular,firma},out,q,post,run,cargar,f,t){
 out.innerHTML=(o?'<button class="danger" id="retira">Retirar mi publicación</button>':'')
 if(o)q('#retira').onclick=run(async()=>{await post({op:'retirar'});await cargar()})
 if(!y){out.insertAdjacentHTML('beforeend','<p>Se requiere plaza de base o contrato de suplente vigente para esta fecha. Verifica tus datos con Personal.</p>');return}
 const checks=(items,key,ids)=>ids.map(i=>'<label><input type="checkbox" name="'+key+'" value="'+i+'" '+(o?.[key].includes(i)?'checked':'')+'> '+items[i]+'</label>').join('')
 out.insertAdjacentHTML('beforeend','<article><h2>'+esc(y.nombre)+' · '+esc(y.id)+'</h2>'+esc([y.categoria,y.unidad,y.ads,y.localidad].join(' · '))+'<p>'+esc(y.turno)+' · '+esc(y.horario)+' · Descansos '+esc(y.dias.map(i=>semana[i]).join(', ')||'por verificar')+'</p><label><input id="conf" type="checkbox"> Confirmo mi categoría y adscripción</label><div class="arow"><select id="loc" aria-label="Localidad"><option value="">Todas las localidades</option>'+opts(Object.keys(coords).sort())+'</select><button id="bus">Buscar disponibilidad</button></div><div id="res"></div></article><details><summary>¿Quieres que otros trabajadores de SICIP te contacten para solicitarte un TXT?</summary><p>Es voluntario. Puedes retirar tu publicación en cualquier momento. La disponibilidad semanal no autoriza el trámite.</p><label><input type="checkbox" id="ok"> Verifiqué mi horario, descansos y celular</label><div class="arow"><label>Celular <input type="tel" id="cel" maxlength="10" value="'+esc(o?.celular||celular)+'"></label><label>Cotización por TXT en pesos <input id="precio" type="number" min="0" step=".01" value="'+esc(o?.precio)+'"></label></div>Días disponibles<div class="arow">'+checks(semana,'dias',[1,2,3,4,5,6,0])+'</div>Turnos disponibles<div class="arow">'+checks(turno,'turnos',[1,2,3,4,5].map(String))+'</div><textarea id="nota" maxlength="300" placeholder="Observaciones opcionales. Evita datos sensibles.">'+esc(o?.nota)+'</textarea><p><label><input type="checkbox" id="cons"> Autorizo compartir mi nombre, matrícula, categoría, unidad, adscripción, localidad, celular, disponibilidad, cotización y observaciones con trabajadores de SICIP para gestionar TXT, incluido el contacto por WhatsApp.</label></p><button id="pub">Publicar mi disponibilidad</button></details>')
 const enviar=d=>post({firma,confirmo:q('#conf').checked,...d})
 const values=k=>Array.from(out.querySelectorAll('input[name='+k+']:checked'),x=>x.value)
 q('#pub').onclick=run(async()=>{
  if(!q('#precio').value)throw Error('Indica tu cotización.')
  await enviar({op:'publicar',contacto:q('#ok').checked,consentimiento:q('#cons').checked,celular:q('#cel').value,precio:Number(q('#precio').value),nota:q('#nota').value,dias:values('dias').map(Number),turnos:values('turnos')})
  await cargar()
 })
 const res=q('#res')
 q('#bus').onclick=run(async()=>{
  res.textContent=''
  const rows=await enviar({op:'buscar',localidad:q('#loc').value})
  res.innerHTML=rows.map(r=>{
   const texto='Hola, '+r.nombre+'. Soy '+y.nombre+'. ¿Tienes disponibilidad para cubrirme por TXT el '+mx(f)+' en el turno '+turno[t]+' en '+(y.unidad||y.ads||y.localidad)+(y.unidad||y.ads?', '+y.localidad:'')+'? Encontré tu disponibilidad en SICIP. Gracias.'
   return '<article><b>'+esc(r.nombre+' · '+r.id)+'</b><p>'+esc([r.categoria,r.unidad,r.ads,r.localidad,r.celular].join(' · '))+'</p>'+esc(r.nota)+'<div class="arow">'+r.precio.toLocaleString('es-MX',{style:'currency',currency:'MXN'})+'<a class="wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/52'+esc(r.celular)+'?text='+encodeURIComponent(texto)+'">Solicitar por WhatsApp</a></div></article>'
  }).join('')||'Sin suplentes disponibles para esta búsqueda.'
 })
}
const indicadores=r=>'<div class="arow">'+Object.entries({'Plazas':r.plazas,'Esperados':r.esperados,'Ausencias':r.ausencias,'Cubiertas':r.cubiertas,'Sin cubrir':r.pendientes,'Inasistencia':pct(r.indice),'Cobertura':pct(r.cobertura),'Sin rol':r.sinRol}).map(([k,v])=>'<div class="akpi">'+k+'<strong>'+v+'</strong></div>').join('')+'</div>'+marca(r)
function tablaMetas(i){
 return '<details><summary class="adot '+i.color+'">Ausentismo no programado · '+i.ocupadas+' plazas ocupadas · desde '+mx(i.inicio)+'</summary><div style="overflow:auto"><table><tr><th>Incidencia</th><th>Días</th><th>Porcentaje</th><th>Meta</th></tr>'+i.rubros.map(r=>'<tr><td class="adot '+r.color+'">'+r.nombre+'</td><td>'+r.dias+'</td><td>'+pct(r.valor)+'</td><td>'+pct(r.meta)+'</td></tr>').join('')+'</table></div></details>'
}
function mapa(grupos,us){
 const colores={verde:'#00745b',rojo:'#be2445',amarillo:'#d99709',gris:'#7a8c92'}
 const etiquetas={'GRO NGO.':'Guerrero Negro','CD. CONST.':'Cd. Constitución','CABO SN LUCAS':'Cabo San Lucas','SN JOSE CABO':'San José del Cabo','STA ROSALIA':'Santa Rosalía','ISLA CEDROS PUEBLO':'Isla Cedros','PTO SN CARLOS':'Pto. San Carlos','PTO LOPEZ MATEOS':'Pto. López Mateos'}
 const lados=[0,0]
 return '<svg viewBox="-145 -10 790 520" aria-label="Unidades por localidad"><path d="'+contorno+'" fill="#cee6d7" stroke="#589982"/><text x="350" y="56" font-size="14" fill="#386e78">Golfo de California</text><text x="-55" y="417" font-size="14" fill="#386e78">Océano Pacífico</text>'+grupos.map((k,i)=>{
  const [lon,lat]=coords[k],x=(116+lon)*65,y=(29-lat)*72
  const right=['GRO NGO.','STA ROSALIA','LORETO','INSURGENTES','LA PAZ','LOS PLANES','LA RIVERA','SN JOSE CABO'].includes(k)
  const u=us.filter(a=>a.localidad===k),color=['rojo','amarillo','verde','gris'].find(c=>u.some(a=>a.indicador.color===c))
  const tx=right?Math.min(437,Math.max(230,x+42)):Math.max(48,Math.min(x-35,195)),ty=Math.max(y-8,lados[+right]+27)
  lados[+right]=ty
  const etiqueta=u.length===1?u[0].nombre:(etiquetas[k]||k.toLowerCase().replace(/\b\w/g,a=>a.toUpperCase()))
  const title=u.map(a=>a.nombre+' · '+a.plazas+' plazas · Cobertura '+pct(a.cobertura)).join('\n')
  return '<g role="button" tabindex="0" data-town="'+i+'" aria-label="'+esc(k)+'"><title>'+esc(title)+'</title><path d="M'+x+' '+y+' L'+tx+' '+ty+'" fill="none" stroke="#588782"/><circle cx="'+x+'" cy="'+y+'" r="6" stroke="white" stroke-width="2" fill="'+colores[color]+'"/><text x="'+(tx+(right?4:-4))+'" y="'+(ty+4)+'" font-size="15" font-weight="600" text-anchor="'+(right?'start':'end')+'" fill="#143f39">'+esc(etiqueta.length>22?etiqueta.slice(0,21)+'…':etiqueta)+'</text></g>'
 }).join('')+'</svg>'
}
function monitor({global:g,unidades:us},out,q){
 const breve=x=>x.plazas+' plazas · Inasistencia '+pct(x.indice)+' · Cobertura '+pct(x.cobertura)
 const grupos=[...new Set(us.map(x=>x.localidad))].filter(k=>Object.hasOwn(coords,k)).sort((a,b)=>coords[b][1]-coords[a][1])
 out.innerHTML='<article><h2>Baja California Sur</h2>'+indicadores(g)+tablaMetas(g.indicador)+'<p>Mapa por ausentismo quincenal al día seleccionado. Días por incidencia ÷ (plazas ocupadas × 15) × 100. Verde por debajo del 80 % de la meta, amarillo desde el 80 % hasta la meta y rojo al superarla. Cada localidad muestra el mayor nivel de alerta. La cobertura diaria se mide por separado. Los resultados dependen de las incidencias registradas en SICIP.</p><p>Los registros sin rol quedan pendientes de validar. Las ubicaciones son aproximadas por localidad.</p></article><div class="amap"><div><b id="elegida">Selecciona una localidad para ver sus unidades</b>'+mapa(grupos,us)+'</div><div><div class="arow"><button id="all">Todas las unidades</button><input id="find" placeholder="Buscar unidad"></div><b id="town"></b><div class="alist"></div></div></div><div id="detalle"></div>'
 function detalle(x){
  q('#detalle').innerHTML='<article><h2>'+esc(x.nombre)+'</h2>'+indicadores(x)+tablaMetas(x.indicador)+x.turnos.map(r=>'<hr><h3>'+esc(turno[Number(r.turno)]||'Turno '+r.turno)+'</h3>'+indicadores(r)+tablaMetas(r.indicador)).join('')+'</article>'
  q('#detalle').scrollIntoView({block:'nearest'})
 }
 function lista(k){
  q('#town').textContent=k||'Todas las unidades'
  const rows=us.filter(x=>k?x.localidad===k:x.nombre.toLowerCase().includes(q('#find').value.toLowerCase()))
  q('.alist').innerHTML=rows.map(x=>'<button class="aitem"><span class="adot '+x.indicador.color+'">'+esc(x.nombre)+'</span>'+' · '+esc(x.localidad||'Sin ubicación')+'<br>'+breve(x)+'<br>'+marca(x)+'</button>').join('')
  q('.alist').scrollTop=0
  out.querySelectorAll('.aitem').forEach((b,i)=>b.onclick=()=>{
   const r=rows[i]
   out.querySelectorAll('.aitem').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===b)))
   q('#elegida').textContent=r.nombre
   q('#elegida').className='adot '+r.indicador.color
   detalle(r)
  })
  return rows
 }
 out.querySelectorAll('[data-town]').forEach((b,i)=>{
  b.onmouseenter=b.onfocus=()=>lista(grupos[i])
  b.onclick=()=>{const rows=lista(grupos[i]);if(rows.length===1)q('.aitem').click();else q('.alist').scrollIntoView({block:'nearest'})}
  b.onkeydown=e=>{if(e.key==='Enter')b.onclick()}
 })
 q('#all').onclick=()=>{q('#find').value='';lista()}
 q('#find').oninput=()=>lista()
 lista()
}
function nav(){
 const u=window.SICIPCentral?.user
 if(!u)return
 for(const [m,sel] of Object.entries({directorio:'[data-worker-pecv-nav]',visita:'[data-coverage-new]',monitor:'[data-central-exams]'})){
  const a=document.querySelector(sel)
  if(m==='monitor'&&!esAdmin(u)&&!['AREA_PERSONAL','FUERZA_TRABAJO'].includes(u.rol))continue
  if(!a||document.querySelector('[data-asist="'+m+'"]')||m!=='directorio'&&!esAdmin(u)&&!puede(u,m==='monitor'?'personal.faltas':'jefe.historial'))continue
  const b=document.createElement('button')
  b.type='button';b.dataset.asist=m;b.dataset.sicipCustomNav='1';b.dataset.sub='1';b.className=a.className;b.style.cssText=a.style.cssText
  if(m==='monitor'){delete b.dataset.sub;b.dataset.accessId='personal.faltas'}
  b.textContent=nombres[m];b.onclick=e=>{e.stopPropagation();abrir(m,b)};a.after(b)
 }
}
let timer
new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(nav,90)}).observe(document.documentElement,{childList:true,subtree:true})
nav()
