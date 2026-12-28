import {MODULOS,operativos,puede,esAdmin} from './accesos.mjs';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9 ]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
const names={'confianza b':'personal.confianza','disposiciones':'personal.disposiciones','pases personal':'solicitudes.pases','solicitar pases':'solicitudes.pases','inicio':'inicio','mi cuadro de reemplazo':'cuadros.mi','solicitar puesto de confianza':'cuadros.postular','mis tramites':'tramites.seguimiento','historial de trabajador':'jefe.historial','nueva solicitud de cobertura':'jefe.cobertura.nueva','mis solicitudes de cobertura':'jefe.cobertura.historial','tramite de pases':'personal.pases','resumen cr':'personal.cuadros','bandeja de tramites':'personal.bandeja','recepciones':'personal.recepcion','control de faltas':'personal.faltas','vacaciones registro y tramite':'personal.vacaciones','normativas':'personal.normativas','reclamaciones inclusion y exclusion':'personal.reclamaciones','solicitar pecv':'solicitudes.pecv','mi solicitud de pecv':'solicitudes.pecv','calculadora de nivelacion':'herramientas.nivelacion','fuerza de trabajo':'herramientas.fuerza','pago de transporte':'herramientas.transporte','examenes':'examenes'};
export function iniciarAccesos(central){const style=document.createElement('style');style.textContent='[data-access-denied]{display:none!important}';document.head.append(style);let timer;const apply=()=>{const u=central.user;menuGestor(central);if(!u)return;document.querySelectorAll('nav.sidebar button,nav.sidebar a').forEach(b=>{let id=b.dataset.accessId||names[norm(b.textContent)];const text=norm(b.textContent);if(text==='cuadros de reemplazo'){b.toggleAttribute('data-access-denied',!['cuadros.mi','cuadros.postular','cuadros.recibidas'].some(x=>puede(u,x)));}if(b.matches('[data-worker-pecv-nav]'))id='solicitudes.pecv';if(b.matches('[data-coverage-new]'))id='jefe.cobertura.nueva';if(b.matches('[data-coverage-list]'))id='jefe.cobertura.historial';if(id){b.dataset.accessId=id;b.toggleAttribute('data-access-denied',!puede(u,id));}});for(const [selector,prefix]of [['[data-sicip-depto-personal-root]','personal.'],['[data-sicip-jefe-servicio-root]','jefe.'],['[data-sicip-solicitudes-root]','solicitudes.'],['[data-sicip-herramientas-root]','herramientas.']])document.querySelectorAll(selector).forEach(n=>n.toggleAttribute('data-access-denied',u.accesosDefinidos&&!esAdmin(u)&&!u.accesos.some(x=>x.startsWith(prefix)||prefix==='personal.'&&x==='herramientas.nivelacion')));};new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(apply,100);}).observe(document.documentElement,{subtree:true,childList:true});document.addEventListener('click',e=>{const b=e.target.closest('[data-access-id]');if(b&&!puede(central.user,b.dataset.accessId)){e.preventDefault();e.stopImmediatePropagation();}},true);apply();}

function menuGestor(central){
 const nav=document.querySelector('nav.sidebar')
 if(!nav)return
 const actual=nav.querySelector('[data-gestor-unidad]')
 nav.querySelector('[data-central-nav]')?.toggleAttribute('data-access-denied',!!central.user?.gestorUnidad)
 if(!central.user?.gestorUnidad){actual?.remove();return}
 if(actual)return
 const boton=document.createElement('button')
 boton.type='button'
 boton.className=nav.querySelector('button')?.className||''
 boton.dataset.gestorUnidad='1'
 boton.textContent='Asignar permisos'
 boton.onclick=()=>{
  const panel=document.createElement('section')
  panel.className='sicip-coberturas personal-module'
  panel.dataset.sicipModulePanel='permisos-unidad'
  panel.innerHTML=`<header class="coverage-head"><div><p>Administrador especial</p><h1>Asignar permisos de mi unidad</h1></div></header>
  <form class="coverage-card"><label>Matrícula del trabajador<input name="matricula" required maxlength="40" autocomplete="off"></label>
  <div class="coverage-actions"><button type="submit" class="primary">Consultar permisos</button></div></form>
  <div data-editor></div><p role="status" aria-live="polite"></p>`
  window.SICIPModuleHost.mount(panel,boton)
  const form=panel.querySelector('form'),editor=panel.querySelector('[data-editor]'),status=panel.querySelector('[role=status]')
  let seq=0
  form.oninput=()=>{seq++;editor.replaceChildren();status.textContent=''}
  form.onsubmit=async e=>{
   e.preventDefault()
   form.oninput()
   const ticket=seq,path='/api/permisos-unidad/'+encodeURIComponent(form.elements.matricula.value.trim())
   status.textContent='Consultando…'
   try{
    const c=await central.api(path)
    if(seq!==ticket)return
    status.textContent=''
    editor.innerHTML=`<form class="coverage-card"><h2></h2><p></p>
    ${MODULOS.map(m=>{
     const lista=m.hijos.filter(h=>operativos.includes(h.id))
     return lista.length?`<fieldset class="admin-access-group"><legend>${m.nombre}</legend>
     <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:10px">${lista.map(h=>`<label style="display:flex;align-items:center;gap:8px"><input style="width:18px;height:18px" type="checkbox" value="${h.id}" ${c.accesos.includes(h.id)?'checked':''}>${h.nombre}</label>`).join('')}</div></fieldset>`:''
    }).join('')}<div class="coverage-actions"><button type="submit" class="primary">Guardar permisos</button></div></form>`
    editor.querySelector('h2').textContent=c.nombre+' · '+c.matricula
    editor.querySelector('p').textContent=c.unidad
    let key=crypto.randomUUID()
    editor.onchange=()=>{key=crypto.randomUUID()}
    editor.querySelector('form').onsubmit=async ev=>{
     ev.preventDefault()
     const accesos=Array.from(editor.querySelectorAll(':checked'),x=>x.value)
     const controls=panel.querySelectorAll('input,button')
     controls.forEach(x=>x.disabled=true)
     try{
      await central.api(path+'/accesos',{method:'POST',body:JSON.stringify({request_key:key,version:c.version,accesos})})
      editor.replaceChildren()
      status.textContent='Permisos guardados para '+c.nombre+'. Se aplicarán al iniciar sesión.'
     }catch(error){status.textContent=error.message}
     finally{controls.forEach(x=>x.disabled=false)}
    }
   }catch(error){if(seq===ticket)status.textContent=error.message}
  }
 }
 const wrap=nav.querySelector('.central-navigation')
 if(wrap)wrap.prepend(boton)
}
