const base='/sicip-central/'
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
function abrir(){
 const d=document.createElement('dialog')
 d.setAttribute('aria-label','Manuales de usuario')
 d.style.cssText='width:min(930px,96vw);height:92dvh;max-height:96dvh;padding:0;border:0;border-radius:16px;color:#123e34;background:#f6f9f7'
 const host=document.createElement('div')
 d.append(host)
 const box=host.attachShadow({mode:'open'})
 box.innerHTML=`<style>
 *{box-sizing:border-box} :host{font:16px/1.55 system-ui;display:block;height:100%;color:#133f34}
 header{display:flex;align-items:center;background:#064d3b;color:white;padding:12px;gap:10px}
 header strong{flex:1}button,a,input,select{font:inherit;border-radius:10px;border:1px solid #c4d9d0;padding:9px 12px;min-width:0;background:white;color:#064d3b}
 button,a{cursor:pointer;text-decoration:none;font-weight:650}button:hover,a:hover,button:focus-visible,a:focus-visible{color:white;background:#00664e}
 main{display:flex;flex-direction:column;height:100%}section{overflow:auto;padding:clamp(12px,3vw,26px);flex:1}
 form,nav{display:flex;flex-wrap:wrap;gap:8px}form>*{flex:1 1 260px}
 h2{font-size:1.35rem;line-height:1.25;margin:12px 0}h3{font-size:1rem;margin:24px 0 8px}
 article{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(310px,100%),1fr));gap:8px}
 article button{text-align:left;display:flex;justify-content:space-between;align-items:center;gap:10px}
 article button:after{content:'›';font-size:22px}li{margin:14px 0;padding-left:6px}li::marker{font-weight:bold;color:#00654b}
 ol{padding-left:24px}img{display:block;width:100%;height:auto}figure{margin:12px 0}figure button{width:100%;overflow:auto;padding:0}
 figure button.amplia img{width:1280px;max-width:none}small{color:#45655c}iframe{width:100%;height:64dvh;border:0}
 </style><main><header><strong>SICIP · Manuales de usuario</strong><button>Cerrar</button></header>
 <section><form><input type="search" placeholder="Buscar un módulo o trámite" aria-label="Buscar manual"><select aria-label="Sección"><option value="">Todas las secciones</option></select></form><p><button id="paquete">Descargar todos los manuales (ZIP)</button></p><div id="lista">Cargando manuales…</div></section>
 <section hidden id="lector"></section></main>`
 const q=s=>box.querySelector(s),lista=q('#lista'),lector=q('#lector'),f=q('form'),busca=q('input'),grupo=q('select')
 q('header button').onclick=()=>d.close()
 d.onclose=()=>d.remove()
 document.body.append(d);d.showModal()
 f.onsubmit=e=>e.preventDefault()
 const zip=q('#paquete')
 zip.onclick=async()=>{
  zip.disabled=true;zip.textContent='Preparando descarga…'
  try{
   const {partes,bytes}=await (await fetch(base+'manuales/partes.json',{cache:'no-store'})).json()
   const datos=await Promise.all(Array.from({length:partes},async(_,i)=>{
    const r=await fetch(base+'manuales/paquete-'+i+'.bin',{cache:'no-store'})
    if(!r.ok)throw Error()
    return r.arrayBuffer()
   }))
   const blob=new Blob(datos,{type:'application/zip'})
   if(blob.size!==bytes)throw Error()
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob);a.download='Manuales-SICIP.zip'
   box.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
   zip.textContent='Descargar todos los manuales (ZIP)'
  }catch{zip.textContent='Reintentar descarga del ZIP'}
  finally{zip.disabled=false}
 }
 function el(parent,t,txt){
  const item=document.createElement(t);item.textContent=txt||'';parent.append(item);return item
 }
 function leer(g,origen){
  q('section').hidden=true;lector.hidden=false;lector.replaceChildren()
  const nav=el(lector,'nav'),back=el(nav,'button','‹ Manuales'),link=el(nav,'a','Descargar PDF')
  link.href=base+g.pdf;link.download=g.pdf.split('/').pop()
  back.onclick=()=>{lector.hidden=true;q('section').hidden=false;origen.focus()}
  el(lector,'h2',g.title)
  if(g.steps){
   el(lector,'p',g.goal)
   el(lector,'small','Pantallas con datos de prueba. Toca cada imagen para ampliar o reducir.')
   for(const [i,pic] of g.images.entries()){
    const fig=el(lector,'figure'),b=el(fig,'button'),img=el(b,'img')
    img.src=base+'manuales/'+pic+'.png';img.alt=g.title+' · Pantalla '+(i+1)
    b.onclick=()=>b.classList.toggle('amplia')
    const ol=el(lector,'ol');ol.start=i*2+1
    for(const step of g.steps.slice(i*2,g.images.length===1?4:i*2+2))el(ol,'li',step)
   }
  }else{
   const frame=el(lector,'iframe');frame.src=link.href;frame.title=g.title
  }
  lector.scrollTop=0;back.focus()
 }
 fetch(base+'manuales/catalogo.json').then(r=>r.json()).then(items=>{
  const grupos=[...new Set(items.map(x=>x.group))]
  for(const g of grupos)grupo.add(new Option(g,g))
  function mostrar(){
   lista.replaceChildren()
   const tokens=norm(busca.value).trim().split(/\s+/)
   for(const g of grupos){
    if(grupo.value&&grupo.value!==g)continue
    const rows=items.filter(x=>x.group===g&&tokens.every(k=>norm([g,x.title,x.goal,...x.steps||[]].join(' ')).includes(k)))
    if(!rows.length)continue
    el(lista,'h3',g)
    const grid=el(lista,'article')
    for(const x of rows){
     const b=el(grid,'button',x.title)
     b.onclick=()=>leer(x,b)
    }
   }
   if(!lista.childElementCount)el(lista,'p','Sin resultados. Prueba otra palabra o selecciona todas las secciones.')
  }
  busca.oninput=grupo.onchange=mostrar;mostrar()
 }).catch(()=>{lista.textContent='No se pudo cargar el catálogo. Cierra y vuelve a abrir Manuales.'})
}
function instalar(){
 const nav=document.querySelector('#sicip-sidebar')
 if(!nav||nav.querySelector('[data-manuales]'))return
 const a=document.createElement('a')
 a.dataset.manuales='';a.textContent='Manuales de usuario';a.href='#manuales'
 a.style.cssText='display:block;margin:12px;padding:10px;border-radius:9px;background:#fff;color:#064d3b;font:600 14px/1.5 system-ui;text-align:center;text-decoration:none'
 a.onclick=e=>{e.preventDefault();abrir()}
 nav.append(a)
}
new MutationObserver(instalar).observe(document.body,{childList:true,subtree:true})
instalar()
