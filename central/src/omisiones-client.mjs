import {panelPersonal} from './panel-personal.mjs'
const pdfModule='/sicip-central/pases-pdf-client.mjs'
import {mountFirmante} from './firmantes-client.mjs'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const fecha=f=>f.split('-').reverse().join('/')
const api=d=>window.SICIPCentral.api('/api/omisiones',d?{method:'POST',body:JSON.stringify(d)}:{})
function estadistica(pdf,r,meses){
 const verde='#005c47'
 pdf.setTextColor(verde).setFont('helvetica','bold').setFontSize(16)
 pdf.text('Estadística de omisiones · '+r.inicio.slice(0,4),306,437,{align:'center'})
 if(!meses){
  pdf.setFontSize(11).text('Estadística no disponible. Vuelve a abrir la solicitud para actualizarla.',306,480,{align:'center'})
  return
 }
 const [anio,mes]=r.inicio.split('-'),n=Number(mes)
 const nombres='Ene Feb Mar Abr May Jun Jul Ago Sep Oct Nov Dic'.split(' ')
 const filas=nombres.map((_,i)=>meses[anio+'-'+String(i+1).padStart(2,'0')]||{Entrada:0,Salida:0})
 const acumulado=filas.slice(0,n).reduce((a,m)=>({Entrada:a.Entrada+m.Entrada,Salida:a.Salida+m.Salida}),{Entrada:0,Salida:0})
 const total=m=>m.Entrada+m.Salida

 const max=Math.max(1,...filas.slice(0,n).map(total))
 pdf.setDrawColor('#8cb7aa')
 for(const [x,titulo,m] of [[15,'Mes solicitado · '+nombres[n-1],filas[n-1]],[313,'Acumulado anual',acumulado]]){
  pdf.roundedRect(x,462,284,91,6,6)
  pdf.setFontSize(11).text(titulo.toUpperCase(),x+142,484,{align:'center'})
  ;[m.Entrada,m.Salida,total(m)].forEach((v,i)=>{
   const cx=x+47+i*95
   pdf.setFont('helvetica','normal').setFontSize(10).text(['Entradas','Salidas','Total'][i],cx,507,{align:'center'})
   pdf.setFont('helvetica','bold').setFontSize(17).text(String(v),cx,534,{align:'center'})
  })
 }
 pdf.setFontSize(11).text('OMISIONES POR MES',306,583,{align:'center'})
 pdf.setFillColor(verde).line(16,710,596,710)
 filas.forEach((m,i)=>{
  const x=42+i*48,h=i<n?total(m)*94/max:0
  if(h)pdf.rect(x-10,710-h,20,h,'F')
  pdf.setFontSize(10).text(i<n?String(total(m)):'–',x,703-h,{align:'center'})
  pdf.setFontSize(9).text(nombres[i],x,725,{align:'center'})
 })
 pdf.setFont('helvetica','normal').setFontSize(9).text('Solicitudes e incidencias APS disponibles hasta el mes solicitado. Se cuenta una vez cada fecha y tipo, incluida esta solicitud. El total incluye registros pendientes de justificación.',16,754,{maxWidth:575})
}
async function imprimir(r,meses,auto=false){
 const qr=window.qrcode(0,'M');qr.addData(r.folio);qr.make()
 const stat=r.regimen==='ESTATUTO'
 const leyenda=stat?'Los trabajadores registrarán personalmente su hora de entrada y salida en apego al Artículo 8, Fracción VI del Estatuto de Trabajadores de Confianza “A”, se justifica la omisión de registro de':'El trabajador debe registrar asistencia en apego al art. 21 del RIT. Por excepción y conforme al art. 28 del RIT, se justifica la omisión del registro de'

 const {jsPDF}=await import(pdfModule)
 const pdf=new jsPDF({unit:'pt',format:'letter',compress:true})
 const centro={align:'center'}
 function texto(v,x,y,w,size=9,bold=true){
  const t=String(v||'').replace(/\s+/g,' ').trim()
  pdf.setFont('helvetica',bold?'bold':'normal').setFontSize(size)
  pdf.text(t,x,y,{...centro,horizontalScale:Math.min(1,w/(pdf.getTextWidth(t)||1))})
 }
 function campo(l,v,x,y,w){
  pdf.setFont('helvetica','normal').setFontSize(9).text(l,x,y)
  const a=x+pdf.getTextWidth(l)+5,b=x+w
  pdf.line(a,y+2,b,y+2)
  texto(v,(a+b)/2,y,b-a-3)
 }
 const logo=new Image()
 logo.src='/imss-logo.svg'
 await logo.decode()
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=180
 canvas.getContext('2d').drawImage(logo,0,0,180,180)
 // Dejar 15 mm adicionales antes del doblez sin desplazar la estadística.
 const ajuste=15*72/25.4
 pdf.setLineWidth(.65).rect(14,9,584,366-ajuste)
 pdf.addImage(canvas,'PNG',23,18,40,40)
 texto('DIRECCIÓN DE ADMINISTRACIÓN',146,37,164,9,false)
 texto('JUSTIFICACIÓN POR OMISIÓN DE REGISTRO',383,stat?32:38,273,11)
 if(stat)texto('PARA ESTATUTO DE TRABAJADORES DE CONFIANZA “A”',383,46,273,9)
 const count=qr.getModuleCount(),cell=49/count
 for(let i=0;i<count;i++)for(let j=0;j<count;j++)if(qr.isDark(i,j))pdf.rect(540+j*cell,17+i*cell,cell+.05,cell+.05,'F')
 campo('OOAD','03 Baja California Sur',24,76,365)
 campo('Folio',r.folio,402,76,186)
 campo('Dependencia',r.dependencia,24,92,564)
 campo('México,',(r.lugar||'Baja California Sur')+', '+new Date(r.fecha+'T12:00:00Z').toLocaleDateString('es-MX',{dateStyle:'long',timeZone:'UTC'}),24,108,564)
 ;[['C.',r.nombre,'Turno',r.turno],['Categoría',r.categoria,'Matrícula',r.matricula],['Adscripción',r.adscripcion,'Horario',r.horario]].forEach(([l,v,l2,v2],i)=>{
  campo(l,v,24,124+16*i,365)
  campo(l2,v2,402,124+16*i,186)
 })
 pdf.setFont('helvetica','normal').setFontSize(9)
 const marca=tipo=>r.registro===tipo?'X':'  '
 const parrafo=leyenda+' Entrada ('+marca('Entrada')+')  Salida ('+marca('Salida')+') correspondiente al día '+fecha(r.inicio)+'.'
 pdf.text(parrafo,24,173,{maxWidth:564,lineHeightFactor:1.25})
 pdf.setFont('helvetica','normal').setFontSize(9).text('Motivo de la omisión',24,206)
 pdf.setFont('helvetica','bold')
 const lineas=pdf.splitTextToSize(r.motivo.replace(/\s+/g," "),461)
 for(let i=0;i<Math.max(1,lineas.length);i++){
  const y=206+i*11
  pdf.line(115,y+2,588,y+2)
  texto(lineas[i],351,y,468)
 }
 pdf.line(14,295-ajuste,598,295-ajuste)
 ;[['Solicita',r,'Trabajadora/Trabajador'],['Certifica',r.jefe,'Jefe del Servicio'],['Autoriza',r.autoriza,'Jefe de la Dependencia']].forEach(([titulo,p,rol],i)=>{
  const x=112+194*i
  texto(titulo,x,308-ajuste,180)
  pdf.line(x-88,338-ajuste,x+88,338-ajuste)
  texto(p?.nombre,x,348-ajuste,179,8)
  texto(p?'Matrícula '+p.matricula:'',x,358-ajuste,180,8,false)
  texto(rol,x,369-ajuste,180,8,false)
 })
 pdf.setFontSize(9).text(r.formato,598,387-ajuste,{align:'right'})
 // Carta mide 612 × 792 puntos. La guía separa dos mitades de 396 puntos.
 pdf.setLineDashPattern([3,3],0).setDrawColor(150).line(14,396,598,396).setLineDashPattern([],0)
 estadistica(pdf,r,meses)
 const url=URL.createObjectURL(pdf.output('blob'))
 const d=document.createElement('dialog')
 d.className='coverage-print-dialog sicip-document-viewer'
 d.innerHTML='<header><h2></h2><div class="coverage-actions"><button data-print>Imprimir</button><a target="_blank" rel="noopener">Abrir PDF</a><button data-close>Cerrar</button></div></header><p data-help>Imprime en carta a tamaño real (100 %). Si tu dispositivo no muestra el documento, usa Abrir PDF.</p><iframe title="Justificación de omisión"></iframe>'
 d.querySelector('h2').textContent=r.folio+' · '+r.formato
 d.querySelector('a').href=url
 const frame=d.querySelector('iframe'),btn=d.querySelector('[data-print]')
 btn.onclick=()=>{try{frame.contentWindow.focus();frame.contentWindow.print()}catch{window.open(url,'_blank','noopener')}}
 btn.disabled=true
 frame.onload=()=>{btn.disabled=false;if(auto){auto=false;btn.click()}}
 frame.src=url
 d.querySelector('[data-close]').onclick=()=>d.close()
 d.onclose=()=>{d.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
 document.body.append(d)
 d.showModal()
}
window.SICIPOmisiones=async button=>{
 const campos={lugar:'Lugar de expedición',dependencia:'Dependencia o unidad',adscripcion:'Adscripción',categoria:'Categoría',turno:'Turno',horario:'Horario'}
 const d=panelPersonal('omisiones',button,'Omisión de entrada o salida',`
 <style>.omi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr));gap:14px}.omi-grid label{display:grid;gap:5px;min-width:0}.omi-grid :is(input,select,textarea){box-sizing:border-box;width:100%;min-width:0}.omi-grid textarea{min-height:72px}.omi-wide{grid-column:1/-1}.omi-item{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:12px 0;border-top:1px solid #cadcd6}</style>
 <form class="coverage-card" hidden><h3 data-nombre></h3>
 <div class="omi-grid"><label>Plaza<select name="plaza"></select></label>
 ${Object.entries(campos).map(([k,l])=>'<label>'+l+'<input required name="'+k+'"></label>').join('')}
 <label>Fecha del registro omitido<input type="date" name="dia" required></label>
 <label>¿Qué registro omitiste?<select name="tipo" required><option value="">Selecciona…</option><option>Entrada</option><option>Salida</option></select></label>
 <label class="omi-wide">Motivo de la omisión<textarea required maxlength="240" name="motivo"></textarea></label><input type="hidden" name="jefe"><input type="hidden" name="autoriza"></div>
 <p data-regla></p><p>Justifica la salida en la misma quincena. Imprime y firma cada formato, recaba la certificación de tu jefe de servicio y la autorización del jefe de la dependencia. Entrega el original a Personal.</p>
 <button type="submit">Generar solicitud</button></form>
 <p role="status">Consultando tu plaza…</p>
 <a href="/sicip-central/manuales/omision-de-registro.pdf" target="_blank" rel="noopener">Manual de usuario</a> · <a href="/api/normativas/1a74-003-034-27c85569bed4/archivo#page=16" target="_blank" rel="noopener">Procedimiento APS 1A74-003-034 · 5.2.10 a 5.2.18 y anexos 9 y 10</a>
 <section class="coverage-card"><h3>Mis solicitudes</h3><p>La recepción acredita la entrega a Personal. La justificación en SIAP-APS requiere autorización.</p><div data-list></div></section>`)
 d.querySelector('.pm-eyebrow').textContent='Solicitudes personales'
 const q=s=>d.querySelector(s),form=q('form'),f=form.elements,status=q('[role=status]'),btn=q('button[type=submit]')
 const jefe=mountFirmante(f.jefe,{label:'Certifica · Jefe del servicio'})
 const autoriza=mountFirmante(f.autoriza,{label:'Autoriza · Jefe de la dependencia'})
 function firmas(){
  for(const picker of [jefe,autoriza])if(!picker.selected){
   picker.search.focus()
   throw Error('Selecciona al jefe de servicio y al jefe de la dependencia en los resultados.')
  }
  return {jefe:f.jefe.value,autoriza:f.autoriza.value}
 }
 function listar(rows,meses){
  const list=q('[data-list]')
  list.textContent=rows.length?'':'Sin solicitudes registradas.'
  for(const r of rows){
   const row=document.createElement('div')
   row.className='omi-item'
   row.innerHTML='<span>'+esc([r.folio,r.tipo,fecha(r.inicio),r.recibido?'Recibida en Personal':'Pendiente de entrega'].join(' · '))+'</span><button>Ver e imprimir</button>'
   const ver=row.querySelector('button')
   if(!r.recibido&&(!r.jefe||!r.autoriza))ver.textContent='Completar firmantes e imprimir'
   ver.onclick=async()=>{
    try{
     if(!r.recibido&&(!r.jefe||!r.autoriza)){
      const a=await api({folio:r.folio,...firmas()})
      listar(a.registros,a.meses)
      return await imprimir(a.registros.find(x=>x.folio===r.folio),a.meses,true)
     }
     await imprimir(r,meses)
    }catch(e){status.textContent=e.message}
   }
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
    const result=await api({...data,...firmas()})
    listar(result.registros,result.meses)
    status.textContent='Revisa e imprime '+result.folios[0]+'. Si ya existía un folio, se conserva el original.'
    const guardado=result.registros.find(r=>r.folio===result.folios[0])
    if(!guardado.recibido&&!guardado.jefe){
     const a=await api({folio:guardado.folio,...firmas()})
     listar(a.registros,a.meses)
     await imprimir(a.registros.find(r=>r.folio===guardado.folio),a.meses,true)
    }else await imprimir(guardado,result.meses,true)
   }catch(e){status.textContent=e.message}
   finally{btn.disabled=f.plaza.disabled=false}
  }
 }catch(e){status.textContent=e.message}
}
