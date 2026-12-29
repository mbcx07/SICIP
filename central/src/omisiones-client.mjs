import {panelPersonal} from './panel-personal.mjs'
import {mostrarDocumento} from './documento-visor.mjs'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const fecha=f=>f.split('-').reverse().join('/')
const api=d=>window.SICIPCentral.api('/api/omisiones',d?{method:'POST',body:JSON.stringify(d)}:{})
function estadistica(r,meses){
 if(!meses)return '<p>Estadística no disponible. Vuelve a abrir la solicitud para actualizarla.</p>'
 const [anio,mes]=r.inicio.split('-'),n=Number(mes)
 const nombres='Ene Feb Mar Abr May Jun Jul Ago Sep Oct Nov Dic'.split(' ')
 const filas=nombres.map((_,i)=>meses[anio+'-'+String(i+1).padStart(2,'0')]||{Entrada:0,Salida:0})
 const acumulado=filas.slice(0,n).reduce((a,m)=>({Entrada:a.Entrada+m.Entrada,Salida:a.Salida+m.Salida}),{Entrada:0,Salida:0})
 const total=m=>m.Entrada+m.Salida
 const bloque=(titulo,m)=>`<div><h3>${titulo}</h3><div class="cifras">${['Entrada','Salida','Total'].map(k=>`<span>${k==='Total'?k:k+'s'}<strong>${k==='Total'?total(m):m[k]}</strong></span>`).join('')}</div></div>`
 const max=Math.max(1,...filas.slice(0,n).map(total))
 return `<aside><h2>Estadística de omisiones · ${anio}</h2>
 <main>${bloque('Mes solicitado · '+nombres[n-1],filas[n-1])}${bloque('Acumulado anual',acumulado)}</main>
 <h3>Omisiones por mes</h3><div class="grafica">${filas.map((m,i)=>`<span>${i<n?total(m):'–'}<i style="height:${i<n?total(m)*38/max:0}mm"></i>${nombres[i]}</span>`).join('')}</div>
 <small>Solicitudes e incidencias APS disponibles hasta el mes solicitado. Se cuenta una vez cada fecha y tipo, incluida esta solicitud. El total incluye registros pendientes de justificación.</small></aside>`
}
function imprimir(r,meses,auto=false){
 const qr=window.qrcode(0,'M');qr.addData(r.folio);qr.make()
 const stat=r.regimen==='ESTATUTO'
 const leyenda=stat?'Los trabajadores registrarán personalmente su hora de entrada y salida en apego al Artículo 8, Fracción VI del Estatuto de Trabajadores de Confianza “A”, se justifica la omisión de registro de':'El trabajador debe registrar asistencia en apego al art. 21 del RIT. Por excepción y conforme al art. 28 del RIT, se justifica la omisión del registro de'
 const campo=(l,v)=>esc(l)+' <b>'+esc(v)+'</b>'
 const visor=mostrarDocumento(`<!doctype html><html lang="es"><head><style>
 @page{size:letter portrait;margin:0!important}
 @media screen{body #sicip-paper{padding:0!important}}
 .hoja{width:8.1in;margin:auto}
 .superior,.inferior{height:5.5in;box-sizing:border-box;display:flex;flex-direction:column}
 .superior{padding:.25in 0 .08in}
 .inferior{position:relative;padding:.24in 0 .25in}
 .inferior::before{content:"";position:absolute;top:0;left:0;right:0;border-top:1px dashed #87938f}
 body{font:12px Arial;color:black;margin:0}
 section{display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;border:1pt solid;padding:2mm 3mm;flex:1}
 header,section>div,article,main,.cifras,.grafica{display:flex;gap:3mm;align-items:center}
 header{font-size:11px}header strong{text-align:center;width:40%;margin-left:auto}
 svg{width:20mm;height:20mm;flex:none}
 section>div{margin:0}
 b{flex:1;border-bottom:1px solid;font-size:11px;text-align:center;overflow-wrap:anywhere}
 div b:first-of-type{flex:2}
 p{line-height:1.4;margin:1mm 0}
 .motivo b{text-align:left;padding:0 1mm 1mm;line-height:1.3}
 article{border-top:1px solid;text-align:center;padding-top:2mm;margin-top:1mm}
 span,main>div{flex:1}
 hr{border:none;border-top:1px solid;margin:14mm 0 1mm}
 footer{text-align:right;font:bold 11px Arial;margin-top:1mm}
 aside{display:flex;flex-direction:column;justify-content:space-between;flex:1;color:#123e34;text-align:center;break-inside:avoid}
 h2{font-size:18px;margin:1mm 0}h3{font-size:12px;text-transform:uppercase;margin:3mm 0}
 main>div{border:1px solid #83ab9f;border-radius:2mm;padding-bottom:3mm}
 .cifras strong{display:block;font-size:19px;margin-top:1mm}
 .grafica{align-items:end;border-bottom:1px solid;padding:2mm 0;margin-bottom:3mm}
 i{display:block;width:0;border-left:7mm solid #08735a;margin:1mm auto}
 small{display:block;text-align:left;line-height:1.4}
 </style></head><body><div class="hoja"><div class="superior">
 <section><header><img src="/imss-logo.svg" width="45"> DIRECCIÓN DE ADMINISTRACIÓN<strong>JUSTIFICACIÓN POR OMISIÓN DE REGISTRO${stat?' PARA ESTATUTO DE TRABAJADORES DE CONFIANZA “A”':''}</strong>${qr.createSvgTag(4,16)}</header>
 <div>${campo('OOAD','03 Baja California Sur')}${campo('Folio',r.folio)}</div><div>${campo('Dependencia',r.dependencia)}</div>
 <div>${campo('México,','Baja California Sur, '+new Date(r.fecha+'T12:00:00Z').toLocaleDateString('es-MX',{dateStyle:'long',timeZone:'UTC'}))}</div>
 <div>${campo('C.',r.nombre)}${campo('Turno',r.turno)}</div><div>${campo('Categoría',r.categoria)}${campo('Matrícula',r.matricula)}</div><div>${campo('Adscripción',r.adscripcion)}${campo('Horario',r.horario)}</div>
 <p>${leyenda} &nbsp; Entrada ( ${r.registro==='Entrada'?'X':'&nbsp;'} ) &nbsp; Salida ( ${r.registro==='Salida'?'X':'&nbsp;'} ) &nbsp; correspondiente al día <b>${fecha(r.inicio)}</b></p>
 <div class="motivo">${campo("Motivo de la omisión",r.motivo)}</div>
 <article><span>Solicita<hr>Trabajadora/Trabajador</span><span>Certifica<hr>Jefe del Servicio</span><span>Autoriza<hr>Jefe de la Dependencia</span></article></section>
 <footer>${r.formato}</footer></div><div class="inferior">${estadistica(r,meses)}</div></div></body></html>`,{titulo:r.folio+' · '+r.formato})
 if(auto)visor.querySelector('iframe').addEventListener('load',()=>visor.querySelector('[data-print]').click(),{once:true})
}
window.SICIPOmisiones=async button=>{
 const campos={dependencia:'Dependencia o unidad',adscripcion:'Adscripción',categoria:'Categoría',turno:'Turno',horario:'Horario'}
 const d=panelPersonal('omisiones',button,'Omisión de entrada o salida',`
 <style>.omi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr));gap:14px}.omi-grid label{display:grid;gap:5px;min-width:0}.omi-grid :is(input,select,textarea){box-sizing:border-box;width:100%;min-width:0}.omi-grid textarea{min-height:72px}.omi-wide{grid-column:1/-1}.omi-item{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:12px 0;border-top:1px solid #cadcd6}</style>
 <form class="coverage-card" hidden><h3 data-nombre></h3>
 <div class="omi-grid"><label>Plaza<select name="plaza"></select></label>
 ${Object.entries(campos).map(([k,l])=>'<label>'+l+'<input required name="'+k+'"></label>').join('')}
 <label>Fecha del registro omitido<input type="date" name="dia" required></label>
 <label>¿Qué registro omitiste?<select name="tipo" required><option value="">Selecciona…</option><option>Entrada</option><option>Salida</option></select></label>
 <label class="omi-wide">Motivo de la omisión<textarea required maxlength="240" name="motivo"></textarea></label></div>
 <p data-regla></p><p>Justifica la salida en la misma quincena. Imprime y firma cada formato, recaba la certificación de tu jefe de servicio y la autorización del jefe de la dependencia. Entrega el original a Personal.</p>
 <button type="submit">Generar solicitud</button></form>
 <p role="status">Consultando tu plaza…</p>
 <a href="/sicip-central/manuales/omision-de-registro.pdf" target="_blank" rel="noopener">Manual de usuario</a> · <a href="/api/normativas/1a74-003-034-27c85569bed4/archivo#page=16" target="_blank" rel="noopener">Procedimiento APS 1A74-003-034 · 5.2.10 a 5.2.18 y anexos 9 y 10</a>
 <section class="coverage-card"><h3>Mis solicitudes</h3><p>La recepción acredita la entrega a Personal. La justificación en SIAP-APS requiere autorización.</p><div data-list></div></section>`)
 d.querySelector('.pm-eyebrow').textContent='Solicitudes personales'
 const q=s=>d.querySelector(s),form=q('form'),f=form.elements,status=q('[role=status]'),btn=q('button[type=submit]')
 function listar(rows,meses){
  const list=q('[data-list]')
  list.textContent=rows.length?'':'Sin solicitudes registradas.'
  for(const r of rows){
   const row=document.createElement('div')
   row.className='omi-item'
   row.innerHTML='<span>'+esc([r.folio,r.tipo,fecha(r.inicio),r.recibido?'Recibida en Personal':'Pendiente de entrega'].join(' · '))+'</span><button>Ver e imprimir</button>'
   row.querySelector('button').onclick=()=>imprimir(r,meses)
   list.append(row)
  }
 }
 try{
  const {perfiles,hoy,registros,meses}=await api()
  listar(registros,meses)
  if(!perfiles.length)throw Error('Consulta a Personal para actualizar tu matrícula.')
  f.dia.max=f.dia.value=hoy
  perfiles.forEach(p=>f.plaza.add(new Option(p.plaza||'Datos del padrón',p.plaza)))
  f.plaza.onchange=()=>{
   const p=perfiles[f.plaza.selectedIndex]
   q('[data-nombre]').textContent=[p.nombre,p.matricula,p.formato].join(' · ')
   for(const k in campos)f[k].value=p[k]||''
   f.categoria.readOnly=!!p.categoria
   btn.disabled=!p.formato
   status.textContent=p.formato?'':'Personal debe verificar tu régimen antes de continuar.'
   q('[data-regla]').textContent=p.regimen==='CCT'?'CCT · La entrada sin justificar se registra como falta (723). Con certificación aplica la clave 95, sin estímulo de puntualidad y solo para asistencia (032). Salida sin registro (SS).':'Estatuto de Confianza A · La entrada sin justificar se registra como falta (E74). La justificación excepcional (E81) solo acredita la jornada. Salida sin registro (ES2).'
  }
  f.plaza.onchange()
  form.hidden=false
  form.onsubmit=async e=>{
   e.preventDefault()
   const data=Object.fromEntries(new FormData(form))
   btn.disabled=f.plaza.disabled=true
   status.textContent='Guardando…'
   try{
    const result=await api(data)
    listar(result.registros,result.meses)
    status.textContent='Revisa e imprime '+result.folios[0]+'. Si ya existía un folio, se conserva el original.'
    imprimir(result.registros.find(r=>r.folio===result.folios[0]),result.meses,true)
   }catch(e){status.textContent=e.message}
   finally{btn.disabled=f.plaza.disabled=false}
  }
 }catch(e){status.textContent=e.message}
}
