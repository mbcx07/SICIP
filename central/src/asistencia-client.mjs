import {vincularBusquedaTrabajador} from './trabajador-search-client.mjs'
import {sedes} from './sedes-bcs.mjs'
import {panelPersonal} from './panel-personal.mjs'
import {mostrarDocumento} from './documento-visor.mjs'
import {puedeMonitorear,puede,esAdmin} from './accesos.mjs'
import {contorno} from './asistencia-mapa.mjs'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const turno=['Todos los turnos','Matutino','Vespertino','Nocturno','Móvil','Jornada acumulada']
const semana=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado']
const nombres={directorio:'Buscar suplente de TXT',visita:'Reporte diario de ausentismo',monitor:'Monitor de Ausentismo'}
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
.adi .alist{max-height:280px;overflow:auto}.adi button.aitem{background:white;color:#153f36;border:1px solid #bfdacf;display:block;width:100%;text-align:left}.adi .akpi{flex:1;min-width:100px}.adi strong{display:block;font-size:22px}.adi [role=alert]{color:#a5213c}@media(max-width:820px){.adi .amap{display:block}}
.adi g circle{transition:stroke-width .18s ease}.adi g:hover text,.adi g:focus text{fill:#006345;text-decoration:underline}.adi .aitem{transition:box-shadow .2s}.adi .aitem[aria-pressed=true],.adi .aitem:hover{box-shadow:inset 4px 0 #00745b}.adi button:disabled{opacity:.55;cursor:default}
.adi.visita-diaria{min-width:0;overflow-wrap:anywhere}
.visita-diaria article{display:flex;align-items:flex-start;gap:10px;border:1px solid #cddfd9;border-radius:14px;padding:14px;margin-bottom:10px;background:white}
.visita-diaria article details{min-width:0;flex:1;text-align:left}
.visita-diaria summary{cursor:pointer;color:#074939}
.visita-diaria summary span,.visita-diaria summary b{display:block;font-size:14px;margin-top:5px;color:#45605a;font-weight:400}
.visita-diaria summary b{font-weight:700;color:#00674b}
.visita-diaria summary b.falta{color:#a41c32}
.visita-diaria .ficha{border-top:1px solid #cddfd9;margin-top:12px;padding-top:12px}
.visita-diaria .vpersona{display:flex;align-items:center;gap:12px;background:#eef7f3;padding:10px;border-radius:12px}
.visita-diaria .vpersona>div{position:relative;flex:0 0 104px;width:104px;height:124px;border-radius:10px;overflow:hidden;background:#cde6dc;display:grid;place-items:center;font-size:26px}
.visita-diaria .vpersona img{position:absolute;inset:0;width:100%!important;height:100%!important;object-fit:contain!important;background:#eef7f3}
.visita-diaria .vpersona[data-foto]{cursor:zoom-in}
.visita-diaria .vpersona[data-foto]:focus-visible{outline:3px solid #00604b}
.visita-diaria .vpersona+ .vpersona{margin-top:10px}
dialog.foto-visita{padding:14px;width:min(94vw,560px);max-height:94dvh;border:0;border-radius:14px;text-align:center;color:#104339}
dialog.foto-visita::backdrop{background:#071e1bcc}
dialog.foto-visita img{display:block;width:100%!important;height:auto!important;max-height:70dvh;object-fit:contain!important;margin:10px auto}
dialog.foto-visita button{background:#00604b;color:white;padding:12px 24px;border:0;border-radius:9px}
.visita-diaria .vpersona section{min-width:0;font-size:14px}
@media(max-width:680px){
 .adi.visita-diaria .arow,.adi.visita-diaria article{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
 .adi.visita-diaria :is(label,input,button,select,details,.arow>*){width:100%;min-width:0!important;max-width:100%;box-sizing:border-box;white-space:normal}
 .adi.visita-diaria :is(input,select,button){min-height:44px;font-size:16px}
 .adi.visita-diaria #alist p{text-align:left}
 .adi.visita-diaria article details{margin:0;padding:0;border:none}
 .adi.visita-diaria #alist strong{font-size:16px;line-height:1.35}
 .adi.visita-diaria .vpersona{display:grid;justify-items:center;text-align:center}
 .adi.visita-diaria h2{font-size:18px}
}
</style>`
const opts=a=>a.map(x=>'<option>'+esc(x)+'</option>').join('')
const api=(m,d)=>window.SICIPCentral.api('/api/asistencia/'+m,{method:'POST',body:JSON.stringify(d)})
function abrir(m,b){
 const dir=m==='directorio',vis=m==='visita'
 const root=panelPersonal('asistencia-'+m,b,nombres[m],style+'<div class="adi"><div class="arow"><label>Fecha <input type="date" id="af" value="'+fecha(0)+'" '+(dir?'min':'max')+'="'+fecha(0)+'"></label>'+(vis?'<button id="aim" disabled>Imprimir reporte</button>':'')+'<select aria-label="Turno"  id="at">'+turno.map((t,i)=>dir&&!i?'':'<option value="'+(i||'')+'">'+t+'</option>').join('')+'</select>'+'<button id="actualiza">Actualizar</button></div><div role="alert"></div><div id="ac"></div></div>')
 if(dir||vis)root.querySelector('.pm-eyebrow').textContent=dir?'Solicitudes personales':'Jefe de Servicio'
 const q=s=>root.querySelector(s),out=q('#ac'),error=q('[role=alert]')
 if(vis){
  const hora=new Date(Date.now()-7*3600000).getUTCHours()
  q('#at').value=hora<7||hora>=21?'3':hora<14?'1':'2'
  q('.adi').classList.add('visita-diaria')
 }
 let elegido=null
 let seq=0,servicio='',unidad=''
 const run=fn=>async()=>{error.textContent='';try{await fn()}catch(e){error.textContent=e.message;error.scrollIntoView({block:'nearest'})}}
 const cargar=run(async()=>{
  const n=++seq,f=q('#af').value,t=q('#at').value
  if(vis)q('#aim').disabled=true
  out.textContent='Consultando…'
  const post=d=>api(m,{fecha:f,turno:t,unidad,...d})
  if(vis&&esAdmin(window.SICIPCentral.user)&&!q("#aunidad")){
   const contexto=await post({op:"contexto"})
   if(n!==seq)return
   const select=document.createElement("select");select.id="aunidad";select.setAttribute("aria-label","Unidad")
   select.add(new Option("Selecciona la unidad",""))
   for(const x of contexto.unidades)select.add(new Option(x.nombre,x.clave))
   select.value=unidad=contexto.unidad
   select.onchange=()=>{elegido=null;q('#volverLista').hidden=true;q('#abus').value='';unidad=select.value;cargar()};q("#at").after(select)
  }
  if(vis&&q("#aunidad")&&!unidad){out.textContent="Busca a un trabajador o elige una unidad para consultar la lista.";return}
  const data=await post(dir?{op:'perfil'}:vis&&elegido?{turno:''}:{})
  if(n!==seq)return
  if(dir)return directorio(data,out,q,post,run,cargar,f,t)
  if(!vis)return monitor(data,out,q,post,f,t)
  const delTurno=data.personas.filter(r=>!t||r.turno===t)
  const pendientes=delTurno.filter(x=>!x.ciclo&&!x.motivo)
  const personas=delTurno.filter(x=>x.trabaja||x.motivo||x.relevos.length)
  const servicios=[...new Set([...personas,...pendientes].map(x=>x.servicio))].sort()
  out.innerHTML='<h2>'+esc(data.unidad)+'</h2><div class="arow"><select aria-label="Servicio" id="as"><option value="">Todos los servicios</option>'+opts(servicios)+'</select></div><div id="alist"></div>'+(pendientes.length?'<details><summary>'+pendientes.length+' plazas sin calendario de trabajo y descansos</summary><p>SICIP no encontró los días de trabajo y descanso para esta matrícula y plaza en el corte actual. El turno por sí solo no indica si correspondía trabajar ese día. Estos casos no se cuentan como faltas.</p><div id="sinrol"></div></details>':'')
  if(servicios.includes(servicio))q('#as').value=servicio
  function pintar(){
   servicio=q('#as').value
   if(q('#sinrol')){
    const sin=pendientes.filter(r=>!servicio||r.servicio===servicio)
    q('#sinrol').parentElement.hidden=!!elegido||!sin.length
    q('#sinrol').previousElementSibling.previousElementSibling.textContent=sin.length+' plazas sin calendario de trabajo y descansos'
    q('#sinrol').innerHTML=sin.map(r=>'<p>'+esc([r.nombre,r.id,r.plaza,r.categoria,r.servicio].join(' · '))+'</p>').join('')
   }
   const rows=personas.filter(x=>!servicio||x.servicio===servicio)
   const list=elegido?data.personas.filter(r=>r.id===elegido.matricula&&r.plaza===elegido.plaza):rows
   function situacion(r){
    const motivos=[]
    if(t&&r.turno!==t)motivos.push(turno[r.turno]?'Turno asignado '+turno[r.turno].toLowerCase()+'. La consulta es del turno '+turno[t].toLowerCase()+'.':'Sin turno identificado.')
    if(!r.trabaja){
     if(r.ciclo)motivos.push('Descanso programado el '+semana[new Date(f+'T12:00:00Z').getUTCDay()].toLowerCase()+' según el calendario de la plaza.')
     else motivos.push('Sin calendario de trabajo y descansos. No se puede confirmar si le corresponde trabajar.')
    }
    if(r.motivo)motivos.push(r.motivo)
    return motivos.join(' ')||'Sin ausencia'
   }
   q('#aim').disabled=false
   q('#aim').onclick=()=>imprimir(data,rows,servicio,t)
   q('#alist').innerHTML='<p>'+(elegido?(list.length?'Consulta individual':'Plaza no disponible'):list.length+(list.length===1?' registro':' registros'))+' · La impresión incluye las incidencias del servicio y turno seleccionados.</p>'+list.map((r,i)=>`
    <article data-i="${i}">
     <details><summary><strong>${esc(r.nombre)}</strong>
      <span>${esc(r.id+' · Plaza '+r.plaza+' · '+r.categoria)}</span>
      <span>${esc([r.servicio,r.horario].filter(Boolean).join(' · '))}</span>
      <b class="${r.falta?'falta':''}">${esc(situacion(r))}${r.relevos.some(s=>s.falta)?' · Falta del suplente':''}</b>
     </summary><div class="ficha"></div></details>
     ${t&&r.turno!==t?'':r.falta?'<button data-e="RETIRO">Retirar falta</button>':r.trabaja&&!r.motivo&&r.id!==window.SICIPCentral.user.matricula?'<button class="danger" data-e="F">Falta</button>':''}
    </article>`).join('')
   q('#alist').querySelectorAll('details').forEach((el,i)=>el.ontoggle=()=>{
    const ficha=el.querySelector('.ficha'),r=list[i]
    if(!el.open||ficha.childElementCount)return
    function perfil(persona,tipo,rol){
     const params=new URLSearchParams({fecha:f,unidad,id:r.id,plaza:r.plaza,tipo})
     if(tipo!=='titular')params.set('suplente',persona.id)
     return `<div class="vpersona"><div><span>${esc(persona.nombre.slice(0,1))}</span><img alt="Foto de ${esc(persona.nombre)}" src="/api/asistencia/foto-visita?${esc(params)}"></div><section>${esc(rol)}<br><strong>${esc(persona.nombre)}</strong><br>${esc(persona.id)}<br><small>Cargando foto…</small></section></div>`
    }
    function relevo(s,j){
     const titulo=s.tipos.join(' / ')
     const accion=s.falta?'Retirar falta del suplente':'Reportar falta del suplente'
     const puedeEditar=s.id!==window.SICIPCentral.user.matricula&&!s.justificado
     return perfil(s,s.tipos.includes('TXT')?'txt':'suplente','Cubre por '+titulo)+
      (s.falta?'<p style="color:#a41c32"><strong>Falta del suplente</strong> '+esc(s.nota)+'</p>':s.justificado?'<p>Ausencia justificada</p>':'')+
      (puedeEditar?`<button type="button" class="${s.falta?'':'danger'}" data-relevo="${j}" data-e="${s.falta?'RETIRO':'F'}">${accion}</button>`:'')
    }
    ficha.innerHTML=perfil(r,'titular','Titular')+
     '<p>'+esc([turno[r.turno],r.horario,r.servicio].filter(Boolean).join(' · '))+'</p><p><strong>'+esc(f.split('-').reverse().join('/'))+'</strong> · '+esc(situacion(r))+'</p>'+
     r.relevos.map(relevo).join('')+
     (r.nota?'<p>Observaciones · '+esc(r.nota)+'</p>':'')
    ficha.querySelectorAll('[data-e]').forEach(vincularFalta)
    ficha.querySelectorAll('img').forEach(img=>{
     const tarjeta=img.closest('.vpersona'),aviso=tarjeta.querySelector('small')
     function mostrar(){
      const modal=document.createElement('dialog')
      modal.className='foto-visita'
      modal.setAttribute('aria-label',img.alt)
      const cerrar=document.createElement('button')
      cerrar.textContent='Cerrar';cerrar.onclick=()=>modal.close()
      modal.append(img.alt,img.cloneNode(),cerrar)
      modal.onclose=()=>modal.remove()
      modal.onclick=e=>{if(e.target===modal)modal.close()}
      document.body.append(modal);modal.showModal()
     }
     function listo(){
      if(!img.naturalWidth){img.remove();aviso.textContent='Foto no disponible';return}
      tarjeta.dataset.foto='';tarjeta.tabIndex=0;tarjeta.setAttribute('role','button')
      aviso.textContent='Ampliar foto'
      tarjeta.onclick=mostrar
      tarjeta.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();mostrar()}}
     }
     if(img.complete)listo()
     else img.onload=img.onerror=listo
    })
   })
   if(elegido&&list.length)q('#alist details').open=true
   function vincularFalta(btn){btn.onclick=run(async()=>{
    const titular=list[btn.closest('article').dataset.i],estado=btn.dataset.e
    const r=btn.hasAttribute('data-relevo')?titular.relevos[btn.dataset.relevo]:titular
    const nota=prompt(btn.textContent+' · '+r.nombre+(estado==='F'?'\nSe bloquearán TXT y pases de entrada de esa fecha.':'')+'\nObservaciones',r.nota)
    if(nota===null)return
    await post({estado,id:titular.id,suplente:r===titular?undefined:r.id,plaza:titular.plaza,version:r.version,nota})
    await cargar()
   })}
   out.querySelectorAll('[data-e]').forEach(vincularFalta)
  }
  q('#as').onchange=pintar;pintar()
 })
 q('#af').onchange=q('#at').onchange=q('#actualiza').onclick=cargar
 if(vis){
  out.insertAdjacentHTML('beforebegin','<label for="abus">Buscar trabajador en cualquier turno</label><input type="search" id="abus" style="width:100%"><button type="button" id="volverLista" hidden>Volver a la lista</button>')
  const limpiar=()=>{if(elegido){elegido=null;q('#volverLista').hidden=true;cargar()}}
  q('#volverLista').onclick=()=>{q('#abus').value='';limpiar()}
  vincularBusquedaTrabajador(q('#abus'),{
   buscar:async texto=>api('visita',{op:'buscar',q:texto}),display:true,notify:false,onClear:limpiar,
   onSelect:r=>{
    elegido=r;servicio='';unidad=r.unidad
    if(q('#aunidad'))q('#aunidad').value=unidad
    q('#volverLista').hidden=false
    cargar()
   }
  })
 }
 if(vis)q('#af').oninput=()=>{q('#aim').disabled=true}
 cargar()
}
function imprimir(d,rows,s,t){
 rows=rows.flatMap(r=>[r,...r.relevos.filter(x=>x.falta).map(x=>({...x,claves:['F'],servicio:r.servicio,motivo:'Falta en '+x.tipos.join(' / ')+' · Plaza '+r.plaza+' · Titular '+r.nombre}))])
 const codes=['F','L','I','C','B','V','P']
 mostrarDocumento('<html><style>body{font:12px Arial}table{border-collapse:collapse;width:100%}th,td{border:1px solid;padding:5px}footer{text-align:center;margin:65px auto 0;border-top:1px solid;width:320px}@page{size:letter landscape}.adi g circle{transition:stroke-width .18s ease}.adi g:hover text,.adi g:focus text{fill:#006345;text-decoration:underline}.adi .aitem{transition:box-shadow .2s}.adi .aitem[aria-pressed=true],.adi .aitem:hover{box-shadow:inset 4px 0 #00745b}.adi button:disabled{opacity:.55;cursor:default}</style><img src="/imss-logo.svg" width="54" style="float:left;margin-right:15px"><h2>Instituto Mexicano del Seguro Social · Reporte diario de ausentismo</h2>OOAD 03 Baja California Sur · '+esc(d.unidad)+' · '+esc(s||'Todos los servicios')+' · '+turno[t||0]+'<p>Reporte del '+mx(d.fecha)+' · Elaboración '+mx(fecha(0))+'</p><table><thead><tr><th>Nombre</th><th>Matrícula</th>'+codes.map(k=>'<th>'+k+'</th>').join('')+'<th>Observaciones</th></tr></thead>'+rows.filter(x=>x.motivo||x.nota||x.cobertura).map(x=>'<tr><td>'+esc(x.nombre)+'</td><td>'+esc(x.id)+'</td>'+codes.map(k=>'<td>'+(x.claves.includes(k)?'X':'')+'</td>').join('')+'<td>'+esc([x.servicio,x.motivo,x.cobertura,x.nota].filter(Boolean).join(' · '))+'</td></tr>').join('')+'</table><p>F Falta · L Licencia · I Incapacidad · C Comisión · B Beca · V Vacaciones · P Pase de entrada o salida</p><footer>'+esc(d.jefe)+'<br>Nombre y firma del jefe de servicio</footer>1A74-009-020 · Procedimiento 1A74-003-034, anexo 8</html>')
}
const catalogoCSS=`<style>
.adi .txtMarket,.adi .txtMarket *{box-sizing:border-box}
.adi .txtMarket label:has(input[type=checkbox]){display:grid!important;grid-template-columns:20px minmax(0,1fr);align-items:start;gap:10px;text-align:left;line-height:1.45;margin:0;padding:9px 0;cursor:pointer}
.adi .txtMarket label input[type=checkbox]{display:block;position:static;width:18px!important;height:18px!important;margin:2px 0 0!important;accent-color:#006747}
.adi .txtMarket .checks,.adi .txtMarket .contacto{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,175px),1fr));gap:9px;margin:8px 0 18px}
.adi .txtMarket details{container-type:inline-size}
@container (min-width:790px){.adi .txtMarket .checks{grid-template-columns:repeat(7,minmax(0,1fr))}.adi .txtMarket .checks:has(input[name=turnos]){grid-template-columns:repeat(5,minmax(0,1fr))}}
@container (max-width:789px){.adi .txtMarket .checks{grid-template-columns:repeat(auto-fit,minmax(min(100%,135px),1fr))}}
.adi .txtMarket .checks label:has(input){font-size:14px;padding:10px 12px;border:1px solid #ccdcd6;border-radius:10px;background:white;align-items:center}
.adi .txtMarket .checks label:has(input:checked){background:#e6f5ed;border-color:#007451}
.adi .txtMarket .contacto label,.adi .txtMarket .servicios{display:flex;flex-direction:column;justify-content:flex-end;gap:6px;text-align:left;min-width:0}
.adi .txtMarket .contacto input,.adi .txtMarket textarea,.adi .txtMarket #filtroTxt{width:100%;margin:0;min-width:0}
.adi .txtMarket textarea{padding:12px;border-radius:10px;border:1px solid #aac9bb;resize:vertical}
.adi .txtMarket .ofertasAdmin summary{color:#00543e;padding:6px 0}
.adi .txtMarket .ofertasAdmin{min-width:0;overflow-wrap:anywhere}
.adi .txtMarket .offers{min-width:0}

.adi .txtMarket{background:#f4f7f5;padding:clamp(10px,2vw,26px);border-radius:22px}
.adi .txtMarket .heroTxt{background:radial-gradient(circle at 93% -120%,#b5e5bb55 0 32%,transparent 32% 40%,#92dbbf22 40% 49%,transparent 49%),linear-gradient(115deg,#07372f,#006747);color:white;padding:24px;border-radius:18px}
.adi .heroTxt h2{font-size:26px;text-align:left;color:white;margin:5px 0}
.adi .heroTxt small{letter-spacing:2px;color:#b6ebcc;font-weight:700}
.adi .txtMarket .offers{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(100%,285px),1fr))}
.adi .txtMarket article.offer{display:flex;flex-direction:column;position:relative;margin:0;overflow:hidden;padding:0 20px 20px;border-radius:20px;box-shadow:0 5px 18px #1148320b;transition:box-shadow .2s;max-width:470px;overflow-wrap:anywhere}
.adi .txtMarket article.offer:hover{box-shadow:0 9px 24px #11483222}
.adi .offer .banner{background:linear-gradient(120deg,#cdeee2,#f1f7e1);height:88px;margin:0 -20px 48px;padding:20px;text-align:right}
.adi .offer .avatar{position:absolute;top:28px;left:16px;display:grid;place-items:center;width:98px;height:98px;background:#155944;color:white;border-radius:50%;border:5px solid white;font-size:29px;font-weight:bold;overflow:hidden}
.adi .avatar img{position:absolute;width:100%;height:100%;object-fit:cover}
.adi .offer h3{font-size:18px;margin:0 0 4px;text-align:left;color:#113c30}
.adi .offer p{margin:8px 0;font-size:14px;line-height:1.45}
.adi .offer .tag{display:inline-block;padding:5px 10px;margin:3px;border-radius:18px;background:#e6f4ed;color:#005b40;font-size:13px;font-weight:600}
.adi .offer .week{display:flex;gap:5px;padding:12px 0}
.adi .week span{border-radius:10px;padding:7px 0;text-align:center;flex:1;font-size:12px;background:#f0f2f2;color:#596c65}
.adi .week span.on{background:#006a4d;color:white;font-weight:bold}
.adi .offer .wa{display:block;text-align:center;border-radius:25px;background:#063f33;color:white;padding:13px;margin-top:auto}
.adi .offer .weekTitle,.adi .offer p.offerField{margin:6px 0;font-size:14px;text-align:left}.adi .offer p.offerField b{font-weight:700;color:#113c30}.adi .offer p.offerField:last-of-type{margin-bottom:16px;white-space:pre-wrap}
.adi .txtMarket article.offer a.wa{position:static;cursor:pointer}
.adi .offer .wa::after{content:"";position:absolute;inset:0;z-index:2;border-radius:20px}
.adi .offer .wa:focus-visible::after{outline:3px solid #007651;outline-offset:-4px}
.adi .offer .wa:hover{background:#007651}
.adi .txtMarket select{background:white;border-radius:20px;padding:10px 16px}
.adi .txtMarket #bus{border-radius:24px;padding:12px 25px}
.adi .txtMarket .placeholder{padding:28px;text-align:center;border:1px dashed #b4cfc2;border-radius:18px}
</style>`
function tienda(res,rows,y,f,t,todas=false){
 if(!rows.length){res.innerHTML=todas?'<div class="placeholder">Sin publicaciones para mostrar.</div>':'<div class="placeholder">Sin ofertas disponibles. Prueba otra fecha, localidad o turno.</div>';return}
 res.innerHTML='<div class="arow"><h3>'+rows.length+(todas?(rows.length===1?' publicación':' publicaciones'): ' disponibles · '+mx(f)+' · '+turno[t])+'</h3><select aria-label="Ordenar ofertas"><option value="precio">Menor precio</option>'+(todas?'':'<option value="zona">Mi localidad primero</option>')+'<option value="nombre">Nombre</option></select></div><div class="offers"></div>'
 const orden=res.querySelector('select'),cards=res.querySelector('.offers')
 function pintar(){
  cards.innerHTML=[...rows].sort((a,b)=>orden.value==='nombre'?a.nombre.localeCompare(b.nombre,'es'):(orden.value==='zona'?Number(b.localidad===y.localidad)-Number(a.localidad===y.localidad):0)||a.precio-b.precio).map(r=>{
   const consulta=new URLSearchParams(todas?{vista:'todas',id:r.id}:{fecha:f,turno:t,id:r.id})
   const iniciales=esc(r.nombre.split(/\s+/).filter(n=>n.length>2).slice(0,2).map(n=>n[0]).join('').toUpperCase())
   const foto=r.foto?'<img loading="lazy" referrerpolicy="no-referrer" alt="Foto de '+esc(r.nombre)+'" src="/api/asistencia/foto?'+consulta+'">':''
   return '<article class="offer"><div class="banner"><div class="avatar">'+iniciales+foto+'</div><strong>'+r.precio.toLocaleString('es-MX',{style:'currency',currency:'MXN'})+'</strong><small>MXN por TXT</small></div><h3>'+esc(r.nombre)+'</h3><small>'+esc(r.categoria)+' · '+esc(r.id)+'</small><p>⌖ '+esc(r.localidad)+' · '+esc(r.unidad||r.ads)+'</p><p class="offerField"><b>Turnos disponibles:</b> '+r.turnos.map(k=>esc(turno[k])).join(', ')+'</p><b class="weekTitle">Días disponibles para hacer TXT</b><div class="week">'+[1,2,3,4,5,6,0].map(i=>'<span aria-label="'+semana[i]+(r.dias.includes(i)?' disponible':' sin oferta')+'" class="'+(r.dias.includes(i)?'on':'')+'">'+semana[i].slice(0,3)+'</span>').join('')+'</div><p class="offerField"><b>Experiencia:</b> '+esc(r.nota||'Sin información')+'</p><a class="wa" aria-label="Solicitar TXT por WhatsApp a '+esc(r.nombre)+'" rel="noreferrer" href="/api/asistencia/contacto?'+consulta+'">Solicitar por WhatsApp</a></article>'
  }).join('')
  cards.querySelectorAll('img').forEach(img=>img.onerror=()=>img.remove())
 }
 orden.onchange=pintar;pintar()
}
function directorio({yo:y,oferta:o,celular,firma},out,q,post,run,cargar,f,t){
 out.innerHTML=catalogoCSS+'<section class="txtMarket"><div class="heroTxt"><small>DIRECTORIO TXT</small><h2>Encuentra quién te cubra</h2>Compara disponibilidad y cotizaciones para el turno que necesitas.</div></section>'
 const market=q('.txtMarket')
 if(esAdmin(window.SICIPCentral.user)){
  market.insertAdjacentHTML('beforeend','<details class="ofertasAdmin"><summary>Ver todas las ofertas de TXT</summary><p>Consulta de Administración · Todas las publicaciones, sin filtrar por fecha, turno, categoría ni unidad. La disponibilidad para una fecha se valida en la búsqueda habitual.</p><div class="arow"><input type="search" id="filtroTxt" aria-label="Filtrar publicaciones" placeholder="Nombre, matrícula, categoría, unidad o servicio"><button id="actualizaTxt">Actualizar ofertas</button></div><div id="listaTxt"></div></details>')
  const box=q('.ofertasAdmin'),filtro=q('#filtroTxt'),lista=q('#listaTxt')
  const normal=v=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  let rows=[],version=0
  const filtrar=()=>tienda(lista,rows.filter(r=>normal([r.nombre,r.id,r.categoria,r.unidad,r.localidad,r.nota].join(' ')).includes(normal(filtro.value.trim()))),null,null,null,true)
  const cargarTodas=run(async()=>{
   const actual=++version
   lista.textContent='Consultando ofertas…'
   try{
    const datos=await post({op:'todas'})
    if(actual===version&&box.open){rows=datos;filtrar()}
   }catch(e){lista.replaceChildren();throw e}
  })
  box.ontoggle=()=>{if(box.open)cargarTodas();else{version++;rows=[];lista.replaceChildren()}}
  filtro.oninput=filtrar
  q('#actualizaTxt').onclick=cargarTodas
 }
 market.insertAdjacentHTML('beforeend',(o?'<button class="danger" id="retira">Retirar mi publicación</button>':''))
 if(o)q('#retira').onclick=run(async()=>{await post({op:'retirar'});await cargar()})
 if(!y){out.insertAdjacentHTML('beforeend','<p>Se requiere plaza de base o contrato de suplente vigente para esta fecha. Verifica tus datos con Personal.</p>');return}
 const checks=(items,key,ids)=>ids.map(i=>'<label><input type="checkbox" name="'+key+'" value="'+i+'" '+(o?.[key].includes(i)?'checked':'')+'> '+items[i]+'</label>').join('')
 market.insertAdjacentHTML('beforeend','<article><h2>'+esc(y.nombre)+' · '+esc(y.id)+'</h2>'+esc([y.categoria,y.unidad,y.ads,y.localidad].join(' · '))+'<p>'+esc(y.turno)+' · '+esc(y.horario)+' · Descansos '+esc(y.dias.map(i=>semana[i]).join(', ')||'por verificar')+'</p><label><input id="conf" type="checkbox"> Confirmo mi categoría y adscripción</label><div class="arow"><select id="loc" aria-label="Localidad"><option value="">Todas las localidades</option>'+opts(Object.keys(coords).sort())+'</select><button id="bus">Buscar disponibilidad</button></div></article><div id="res"><div class="placeholder">Confirma tus datos y busca disponibilidad para ver las ofertas.</div></div><details><summary>¿Quieres que otros trabajadores de SICIP te contacten para solicitarte un TXT?</summary><p>Es voluntario. Puedes retirar tu publicación en cualquier momento. La disponibilidad semanal no autoriza el trámite.</p><label><input type="checkbox" id="ok"> Verifiqué mi horario, descansos y celular</label><div class="contacto"><label>Celular <input type="tel" id="cel" maxlength="10" value="'+esc(o?.celular||celular)+'"></label><label>Cotización por TXT en pesos <input id="precio" type="number" min="0" step=".01" value="'+esc(o?.precio)+'"></label></div>Días disponibles para hacer TXT<div class="checks">'+checks(semana,'dias',[1,2,3,4,5,6,0])+'</div>Turnos disponibles<div class="checks">'+checks(turno,'turnos',[1,2,3,4,5].map(String))+'</div><label class="servicios" for="nota"><b>Experiencia · Servicios con capacitación calificada</b>Describe tu experiencia y los servicios para los que tienes capacitación calificada. Omite teléfonos y datos sensibles.<textarea id="nota" rows="3" required maxlength="300" placeholder="Ejemplo: Urgencias y Medicina Interna">'+esc(o?.nota)+'</textarea></label><p><label><input type="checkbox" id="fotoTxt" '+(o?.foto?'checked':'')+'> También autorizo mostrar mi foto de perfil en mis ofertas de TXT. Es opcional.</label></p><p><label><input type="checkbox" id="cons"> Autorizo compartir mi nombre, matrícula, categoría, unidad, adscripción, localidad, celular, disponibilidad, cotización y experiencia con trabajadores de SICIP para gestionar TXT, incluido el contacto por WhatsApp.</label></p><button id="pub">Publicar mi disponibilidad</button></details>')
 const enviar=d=>post({firma,confirmo:q('#conf').checked,...d})
 const values=k=>Array.from(out.querySelectorAll('input[name='+k+']:checked'),x=>x.value)
 q('#pub').onclick=run(async()=>{
  if(!q('#nota').reportValidity()||!q('#nota').value.trim())throw Error('Indica los servicios para los que tienes capacitación calificada.')
  if(!q('#precio').value)throw Error('Indica tu cotización.')
  await enviar({op:'publicar',foto:q('#fotoTxt').checked,contacto:q('#ok').checked,consentimiento:q('#cons').checked,celular:q('#cel').value,precio:Number(q('#precio').value),nota:q('#nota').value,dias:values('dias').map(Number),turnos:values('turnos')})
  await cargar()
 })
 const res=q('#res')
 let busqueda=0
 q('#loc').onchange=q('#conf').onchange=()=>{busqueda++;res.replaceChildren()}
 q('#bus').onclick=run(async()=>{
  const n=++busqueda
  res.textContent='Buscando disponibilidad…'
  try{
   const rows=await enviar({op:'buscar',localidad:q('#loc').value})
   if(n===busqueda)tienda(res,rows,y,f,t)
  }catch(e){if(n===busqueda)res.replaceChildren();throw e}
 })
}
const indicadores=r=>'<div class="arow">'+Object.entries({'Plazas':r.plazas,'Esperados':r.esperados,'Ausencias':r.ausencias,'Cubiertas':r.cubiertas,'Sin cubrir':r.pendientes,'Inasistencia':pct(r.indice),'Cobertura':pct(r.cobertura),'Sin jornada vinculada':r.sinRol}).map(([k,v])=>'<div class="akpi '+(k==='Cobertura'?r.color:'')+'">'+k+'<strong>'+v+'</strong></div>').join('')+'</div>'+marca(r)+(r.sinRol?'<p class="jornada-info">Sin jornada vinculada indica que falta el calendario de trabajo y descansos para esa matrícula y plaza. Este dato por sí solo no se cuenta como falta.</p>':'')
function tablaMetas(i){
 return '<details><summary class="adot '+i.color+'">Indicadores quincenales de ausentismo no programado · '+i.ocupadas+' plazas ocupadas · desde '+mx(i.inicio)+'</summary><div style="overflow:auto"><table><tr><th>Incidencia</th><th>Días</th><th>Porcentaje</th><th>Meta</th></tr>'+i.rubros.map(r=>'<tr class="nivel '+r.color+'"><td class="adot" title="'+alerta[r.color]+'">'+r.nombre+'</td><td>'+r.dias+'</td><td>'+pct(r.valor)+'</td><td>'+pct(r.meta)+'</td></tr>').join('')+'</table></div></details>'
}
let librerias
function cartografia(){
 const base='/sicip-central/mapa-bcs/'
 if(librerias)return librerias
 const cargar=(archivo,css=false)=>new Promise((ok,fail)=>{
  const tag=document.createElement(css?'link':'script')
  if(css){tag.rel='stylesheet';tag.href=base+archivo}else tag.src=base+archivo
  tag.onload=ok;tag.onerror=fail;document.head.append(tag)
 })
 librerias=Promise.all([cargar('leaflet.css',true),cargar('MarkerCluster.css',true),cargar('leaflet.js').then(()=>cargar('leaflet.markercluster.js'))]).catch(e=>{librerias=null;throw e})
 return librerias
}
const colores={verde:'#007658',amarillo:'#cf8500',rojo:'#bf2847',gris:'#738594'}
const alerta={verde:'Dentro de meta',amarillo:'Cerca del límite',rojo:'Meta superada',gris:'Sin base de cálculo'}
const mapaEstilo=`<style>
.adi .verde{--fondo:#d9f5e7;--tinta:#07573f}
.adi .amarillo{--fondo:#fff0bd;--tinta:#714900}
.adi .rojo{--fondo:#ffe0e5;--tinta:#911833}
.adi .gris{--fondo:#e9eef1;--tinta:#394e5a}
.adi .geoBox .akpi,.adi .adot:not(td){background:var(--fondo,#f4f7f6);color:var(--tinta,#153f36);border-radius:9px;padding:7px 10px}
.adi .adot:not(td,summary){display:inline-block}
.adi .geoBox .akpi strong{color:inherit}
.adi .geoBox tr.nivel td{background:var(--fondo);color:var(--tinta);border-bottom:2px solid white}
.adi .geoBox tr.nivel td:nth-child(3){font-weight:700}
.adi .geoBox .jornada-info{font-size:13px;line-height:1.45;color:#405c54}

.adi .geo{position:relative;isolation:isolate;border-radius:22px;overflow:hidden;background:#d5e7ea;height:clamp(460px,66vh,730px)}
.adi .geo svg{background:transparent;max-height:none;border-radius:0;width:auto}
.adi .geo g{pointer-events:auto}
.adi .geo .leaflet-overlay-pane svg{width:unset}
.adi .geo .leaflet-control-zoom a{color:#004d40}
.adi .geo .pinU{display:grid;place-items:center;border-radius:50% 50% 50% 8%;background:var(--tone);color:white;border:3px solid white;box-shadow:0 4px 12px #10394050;transform:rotate(-45deg);width:30px;height:30px;transition:scale .2s}
.adi .geo .pinU i{font:bold 20px Arial;transform:rotate(45deg);font-style:normal}
.adi .geo .stackU{border-radius:50%;outline:4px solid #ffffff96;box-shadow:0 0 0 8px #135e5830}
.adi .geo .leaflet-marker-icon:is(:hover,:focus) .pinU{scale:1.2}
.adi .geoBox{display:grid;grid-template-columns:1.65fr minmax(290px,1fr);gap:16px}
.adi .geoBox article{margin:0;overflow:auto;max-height:clamp(460px,66vh,730px)}
.adi .geoBox h2{font-size:19px;text-align:left}
.adi .geoBox img.fac{width:100%;height:185px;border-radius:12px;object-fit:cover}
.adi .geoBox a{font-size:12px;color:#005640}
.adi .legend{display:flex;gap:14px;flex-wrap:wrap;font-size:13px;margin-bottom:12px}
.adi .geoBox .akpi{min-width:90px;font-size:13px}
.adi .geoBox .akpi strong{font-size:18px}
.adi .geoBox details{padding:8px;font-size:13px}
.adi .geoBox td,.adi .geoBox th{font-size:12px;padding:5px}
.adi .geoBox .leaflet-attribution-flag{display:none!important}
@media(max-width:870px){.adi .geoBox{display:block}.adi .geoBox article{max-height:none;margin-top:10px}}
</style>`
async function monitor({global:g,unidades:us},out,q,post,fecha,filtroTurno){
 const sitios=us.filter(x=>sedes[x.clave]?.pos)
 const porClave=new Map(us.map(x=>[x.clave,x]))
 out.innerHTML=mapaEstilo+'<div class="arow"><h2>Red de unidades</h2><input type="search" id="find" placeholder="Buscar por unidad o número" aria-label="Buscar unidad"><button id="all">Vista estatal</button></div><div id="resultU"></div><div class="legend">'+Object.keys(alerta).map(c=>'<b class="adot '+c+'">'+alerta[c]+'</b>').join('')+'</div><div class="geoBox"><div class="geo" role="region" aria-label="Mapa de unidades"></div><article id="detalle" aria-live="polite"></article></div><p style="font-size:13px">Puntos de atención · INEGI, DENUE 2026. Los marcadores con anillo agrupan sedes cercanas. Las unidades sin coordenadas verificadas se consultan por búsqueda.</p><details><summary>Cómo se calcula el semáforo</summary>Ausentismo quincenal al día seleccionado. Días por incidencia ÷ (plazas ocupadas × 15) × 100. Amarillo desde el 80 % de la meta y rojo al superarla. La cobertura diaria se mide por separado. Los registros sin jornada quedan pendientes de validar.</details>'
 const panel=q('#detalle'),geo=q('.geo'),results=q('#resultU')
 let map
 function secciones(r,clave='',turnoActual=filtroTurno){
  const tabla=plan=>'<div style="overflow:auto"><table><thead><tr><th>Motivo</th><th>Ausentes</th><th>Con cobertura</th></tr></thead><tbody>'+r.motivos[Number(plan)].map(x=>'<tr><td>'+esc(x.nombre)+'</td><td>'+x.personas+'</td><td>'+x.cubiertas+'</td></tr>').join('')+'</tbody></table></div>'
  const grupo=(plan,total,cubiertas)=>'<details><summary>Ausentismo '+(plan?'programado':'no programado')+' · '+mx(fecha)+' · '+total+'</summary><p>'+cubiertas+' con cobertura · '+(total-cubiertas)+' sin cubrir</p>'+(total?tabla(plan)+'<button type="button" data-grupo="'+(plan?'plan':'otro')+'" data-key="'+esc(clave)+'" data-turno="'+esc(turnoActual)+'">Ver personas y coberturas</button><p role="alert"></p>':'Sin casos registrados.')+'</details>'
  return grupo(true,r.programadas,r.cubiertasPlan)+grupo(false,r.ausencias-r.programadas,r.cubiertas-r.cubiertasPlan)+tablaMetas(r.indicador)
 }
 panel.addEventListener('click',async e=>{
  const b=e.target.closest('[data-grupo]')
  if(!b)return
  const plan=b.dataset.grupo==='plan',clave=b.dataset.key
  b.disabled=true
  const error=b.nextElementSibling
  error.textContent=''
  try{
   const datos=await post({op:'detalle',clave,turno:b.dataset.turno})
   if(!b.isConnected)return
   const personas=datos.filter(x=>x.programada===plan)
   const d=document.createElement('section')
   d.style.cssText='width:100%;box-sizing:border-box;min-width:0;border:0;border-radius:16px;padding:20px;color:#153f36'
   d.innerHTML='<div class="arow"><h2>Ausentismo '+(plan?'programado':'no programado')+'</h2><button type="button" style="margin-left:auto">Cerrar</button></div><p>'+mx(fecha)+' · '+esc(porClave.get(clave)?.nombre||'Estatal')+' · '+esc(turno[Number(b.dataset.turno)]||'Sin turno')+'</p><div class="arow"><input type="search" placeholder="Nombre, matrícula o motivo" aria-label="Filtrar ausentes y suplentes"><select aria-label="Cobertura"><option value="">Toda la lista</option><option value="si">Con cobertura</option><option value="no">Sin cobertura</option></select></div><p data-total></p><div style="overflow:auto;max-height:50vh"><table><thead><tr><th>Persona ausente</th><th>Unidad y servicio</th><th>Motivo</th><th>Quién cubre y modalidad</th></tr></thead><tbody></tbody></table></div>'
   const input=d.querySelector('input'),sel=d.querySelector('select')
   const pintar=()=>{
    const list=personas.filter(x=>(!sel.value||Boolean(x.cobertura)===(sel.value==='si'))&&norm(Object.values(x).join(' ')).includes(norm(input.value.trim())))
    d.querySelector('[data-total]').textContent=list.length+' de '+personas.length+' personas'
    d.querySelector('tbody').innerHTML=list.map(x=>'<tr><td>'+esc(x.nombre)+'<br>'+esc(x.id)+' · Plaza '+esc(x.plaza)+'</td><td>'+esc(x.unidad)+'<br>'+esc(x.servicio)+' · '+esc(turno[+x.turno]||'Sin turno')+'</td><td>'+esc(x.motivo)+'</td><td><span class="adot '+(x.pendienteTxt?'amarillo':x.cobertura?'verde':'rojo')+'">'+esc(x.cobertura||'Sin cobertura registrada')+'</span></td></tr>').join('')
   }
   sel.onchange=input.oninput=pintar
   d.dataset.personas=''
   d.querySelector('button').onclick=()=>{d.remove();b.focus()}
   out.querySelector('[data-personas]')?.remove()
   out.append(d);pintar();d.scrollIntoView({block:'start'})
  }catch(err){error.textContent=err.message}finally{b.disabled=false}
 })
 function estatal(){
  out.querySelector('[data-personas]')?.remove()
  panel.innerHTML='<small>RESUMEN ESTATAL</small><h2>Baja California Sur</h2><p>Selecciona un punto para consultar la unidad o búscala por nombre.</p>'+indicadores(g)+secciones(g)
  if(map)map.fitBounds([[22.78,-115.05],[28.12,-109.4]],{padding:[15,15]})
 }
 function detalle(x,zoom=false){
  out.querySelector('[data-personas]')?.remove()
  const a=sedes[x.clave]||{}
  panel.innerHTML=(a.img?'<img class="fac" src="/sicip-central/mapa-bcs/'+a.img+'" alt="'+esc(x.nombre)+'">':'')+'<h2>'+esc(x.nombre)+'</h2><p>'+esc(a.via||'Ubicación pendiente de verificar')+'</p><b class="adot '+x.indicador.color+'">'+alerta[x.indicador.color]+'</b>'+indicadores(x)+secciones(x,x.clave)+x.turnos.map(r=>'<details><summary>'+esc(turno[Number(r.turno)]||'Turno '+r.turno)+' · '+pct(r.cobertura)+' de cobertura</summary>'+indicadores(r)+secciones(r,x.clave,r.turno)+'</details>').join('')
  panel.scrollTop=0
  results.replaceChildren()
  if(map&&a.pos){
   if(zoom)map.flyTo(a.pos,17,{duration:.65})
   window.L.popup({offset:[0,-24],autoPan:false}).setLatLng(a.pos).setContent('<b>'+esc(x.nombre)+'</b>').openOn(map)
  }else map?.closePopup()
  if(innerWidth<=870)panel.scrollIntoView({block:'nearest'})
 }
 estatal()
 const norm=v=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 q('#find').oninput=e=>{
  const term=norm(e.target.value.trim())
  results.innerHTML=term?'<div class="alist">'+(us.filter(x=>norm(x.nombre).includes(term)).map(x=>'<button class="aitem" data-id="'+esc(x.clave)+'"><span class="adot '+x.indicador.color+'">'+esc(x.nombre)+'</span></button>').join('')||'Sin coincidencias')+'</div>':''
  results.querySelectorAll('button').forEach(b=>b.onclick=()=>{q('#find').value='';detalle(porClave.get(b.dataset.id),true)})
 }
 q('#all').onclick=()=>{q('#find').value='';results.replaceChildren();map?.closePopup();estatal()}
 try{await cartografia()}catch{geo.textContent='No se pudo cargar el mapa. Puedes buscar la unidad por nombre.';return}
 if(!geo.isConnected)return
 const L=window.L
 map=L.map(geo,{zoomSnap:.25,maxZoom:18,minZoom:5,scrollWheelZoom:false,zoomControl:true})
 estatal()
 const rings=contorno.split('M').slice(1).map(s=>s.replace('Z','').trim().split(' ').map(v=>{const [x,y]=v.split(',').map(Number);return [29-y/72,x/65-116]}))
 const base=L.polygon(rings,{color:'#438b82',fillColor:'#9bc6ae',fillOpacity:.68,weight:1,interactive:false}).addTo(map)
 const satelite=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:18,referrerPolicy:'no-referrer',attribution:'Esri · Maxar · Earthstar Geographics · GIS User Community'})
 satelite.on('tileload',()=>base.setStyle({fillOpacity:0,weight:0})).addTo(map)
 const pin=(color,group=false)=>L.divIcon({className:'siteMark',iconSize:[30,30],iconAnchor:[15,group?15:29],html:'<span class="pinU '+(group?'stackU':'')+'" style="--tone:'+colores[color]+'"><i>'+(group?'⧉':'+')+'</i></span>'})
 const clusters=L.markerClusterGroup({maxClusterRadius:30,showCoverageOnHover:false,iconCreateFunction:c=>pin(['rojo','amarillo','verde','gris'].find(k=>c.getAllChildMarkers().some(m=>m.options.tone===k)),true)})
 for(const x of sitios){
  const tone=x.indicador.color
  const marker=L.marker(sedes[x.clave].pos,{icon:pin(tone),tone,alt:'Consultar unidad',keyboard:true})
  marker.bindTooltip(x.plazas+' plazas · Cobertura '+pct(x.cobertura)+' · '+alerta[tone],{direction:'top',offset:[0,-25]})
  marker.on('click',()=>detalle(x))
  clusters.addLayer(marker)
 }
 clusters.addTo(map)
 const observer=new ResizeObserver(()=>{if(geo.isConnected)map.invalidateSize();else{observer.disconnect();map.remove()}})
 observer.observe(geo)
}
function nav(){
 const u=window.SICIPCentral?.user
 if(!u)return
 for(const [m,sel] of Object.entries({directorio:'[data-worker-pecv-nav]',visita:'[data-coverage-new]',monitor:'[data-central-exams]'})){
  const a=document.querySelector(sel)
  if(m==='monitor'&&!puedeMonitorear(u))continue
  if(!a||document.querySelector('[data-asist="'+m+'"]')||m!=='directorio'&&!esAdmin(u)&&!puede(u,m==='monitor'?'seguimiento.ausencias':'jefe.historial'))continue
  const b=document.createElement('button')
  b.type='button';b.dataset.asist=m;b.dataset.sicipCustomNav='1';b.dataset.sub='1';b.className=a.className;b.style.cssText=a.style.cssText
  if(m==='monitor'){delete b.dataset.sub;b.dataset.accessId='seguimiento.ausencias'}
  b.textContent=nombres[m];b.onclick=e=>{e.stopPropagation();abrir(m,b)};a.after(b)
 }
}
let timer
new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(nav,90)}).observe(document.documentElement,{childList:true,subtree:true})
nav()
