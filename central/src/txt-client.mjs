import {convenioTxt} from './txt-convenio-client.mjs'
import {impedimentoTxt,reglaTurno,bloqueoJustificable,diasTxt} from './txt-elegibilidad.mjs'
import {sugerirTraslape} from './txt-horarios.mjs'
import {panelPersonal} from './panel-personal.mjs'
import {modal} from './recepcion-edit-client.mjs'
import {buscarPersona} from './persona-picker.mjs'
import {mostrarDocumento} from './documento-visor.mjs'
import catalogo from './txt-catalogo.json' with {type:'json'}
import licencia from './txt-licencia.json' with {type:'json'}

const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const api=(suffix='',d)=>window.SICIPCentral.api('/api/txt'+suffix,d?{method:'POST',body:JSON.stringify(d)}:{})
async function convertir(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Adjunta una captura del error en PNG, JPEG o WebP.')
 const image=await createImageBitmap(file),canvas=document.createElement('canvas')
 let escala=Math.min(1,1900/Math.max(image.width,image.height))
 try{
  for(let i=0;i<5;i++){
   canvas.width=image.width*escala;canvas.height=image.height*escala
   const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height)
   const bytes=canvas.toDataURL('image/jpeg',.87).split(',')[1]
   if(bytes.length<820000)return bytes
   escala*=.85
  }
  throw Error('Recorta la imagen para mostrar el mensaje de error.')
 }finally{image.close()}
}
const check=(name,label)=>`<label style="display:flex;align-items:center;gap:8px"><input style="width:auto" type="checkbox" name="${name}">${label}</label>`
const campos=[['Nombre','NOM'],['Matrícula','MAT'],['Adscripción','ADS'],['Categoría','CAT'],['Turno','TURN'],['Jornada','JORN'],['Horario','HOR'],['Descanso','DESC']]
const clave=(k,r)=>k==='ADS'&&r==='TITULAR'?'ADSCTITULAR':k+r
const roles=['TITULAR','SUST']
const fecha=v=>v?.split('-').reverse().join('/')||''
function imprimir(r){
 const [year,MES,DIA]=r.ELABORA.split('-'),datos={...r,DIA,MES,ANO:year.slice(-2)}
 let qr='Copia histórica'
 if(!r.historico){
  const code=window.qrcode(0,'M')
  code.addData('TXT-'+r.FOLIO);code.make()
  qr=code.createSvgTag(3,12)
 }
 const filas=campos.map(([label,key])=>'<tr>'+roles.map(rol=>'<th>'+label+'</th><td>'+esc(r[clave(key,rol)]??(key==="CAT"&&rol==="TITULAR"?r.CATITULAR:""))+'</td>').join('')+'</tr>').join('')
 const firma=(label,n='')=>'<div><strong>'+esc(n)+'</strong><br>'+label+'</div>'
 const html=`<!doctype html><html lang="es"><head><style>
 @page{size:letter portrait;margin:0}body{margin:0;font:14px Arial;color:black}
 section{padding:38px 44px;box-sizing:border-box;width:816px;break-after:page}
 header{display:flex;align-items:center;text-align:center;justify-content:space-between}header img{width:64px}
 h2,h3{text-align:center}section table{width:100%;border-collapse:collapse;table-layout:fixed}
 section td,section th{border:1px solid;padding:8px;text-align:left;overflow-wrap:anywhere;font-size:13px}
 section th{width:13%}section thead th{text-align:center;background:#eee}
 section p{line-height:1.42;text-align:justify}
 footer{display:flex;flex-wrap:wrap;justify-content:space-around;gap:68px 20px;margin-top:78px}
 footer div{text-align:center;font-size:11px;width:45%}footer div:nth-child(3){margin:0 25%}
 footer strong{display:block;border-bottom:1px solid;min-height:14px}
 article{padding:32px 40px;width:840px;margin:auto;zoom:.74}article td{overflow-wrap:anywhere}article td[colspan]{white-space:normal!important}
 </style></head><body><section><header><img src="/imss-logo.svg"><div><b>INSTITUTO MEXICANO DEL SEGURO SOCIAL</b><br>Delegación Baja California Sur<h3>SUSTITUCIÓN TRABAJADOR A TRABAJADOR</h3></div>${qr}</header>
 <h2>CÉDULA DE AUTORIZACIÓN</h2><b>Folio TXT/BCS/03/${r.FOLIO}</b><span style="float:right">Fecha ${fecha(r.ELABORA)}</span>
 <p>Los trabajadores que a continuación se señalan aceptan de conformidad al citado programa, someter a la aprobación de las autoridades institucionales y representantes sindicales de la unidad la presente cédula de autorización, con los derechos y obligaciones que se contemplan en los lineamientos del convenio “Sustitución Trabajador a Trabajador”.</p>
 <table><thead><tr><th colspan="2">TRABAJADOR SUSTITUIDO</th><th colspan="2">TRABAJADOR SUSTITUTO</th></tr></thead><tbody>${filas}</tbody></table>
 <p><b>Horario a sustituir</b> ${esc(r.HORTITULAR)}　 <b>Fecha de sustitución</b> ${fecha(r.DIATXT)}</p>
 <footer>${firma('FIRMA DEL TRABAJADOR SUSTITUIDO')}${firma('FIRMA DEL TRABAJADOR SUSTITUTO')}${firma('RESPONSABLE DEL SERVICIO',r.RESPSERV)}${firma('JEFE DE PERSONAL DE LA UNIDAD',r.JEFEPERS)}${firma('REPRESENTANTE SINDICAL DE LA UNIDAD',r.REPSIND)}</footer></section>
 <article>${r.leyenda?'<p>Para uso exclusivo del Programa de Sustitución de Trabajador a Trabajador</p>':''}${licencia.replace(/\{\{(\w+)\}\}/g,(_,k)=>esc(datos[k]))}</article></body></html>`
 mostrarDocumento(html,{titulo:'TXT Administrativo · '+r.FOLIO})
}
const options=a=>'<option value="">Selecciona…</option>'+a.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('')
function persona(rol){
 return `<section class="coverage-card"><h3>${rol==='TITULAR'?'Trabajador sustituido':'Trabajador sustituto'}</h3><div data-persona="${rol}"></div>
 <div data-plaza="${rol}"></div><p data-info="${rol}" aria-live="polite"></p>
 <label>Frecuencia<select name="CICLO${rol}" required><option value="">Selecciona…</option><option value="O">O · 5 días</option><option value="D">D · 3 veladas</option><option value="F">F · 2 jornadas</option></select></label>
 ${campos.slice(2).map(([label,k])=>{
  const key=clave(k,rol),lista=catalogo[k+'TITULAR']
  return '<label>'+label+(lista?'<select required name="'+key+'">'+options(lista)+'</select>':'<input required maxlength="180" name="'+key+'">')+'</label>'
 }).join('')}</section>`
}
window.SICIPTXT=button=>{
 const d=panelPersonal('txt',button,'TXT Administrativo',`
 <div class="coverage-actions"><button data-add class="primary">Nueva sustitución</button><button data-list>Consulta y reimpresión</button><button type="button" data-convenio>Ver convenio TXT</button></div>
 <p role="status"></p>
 <form data-txt>
 <p>Convenio TXT · Numeral 4. Solo personal de base o suplentes con contrato vigente. Mismo turno únicamente en descanso diurno o velada nocturna contraria, conforme a los incisos D, E y F.</p>
 <p data-bloqueo role="alert" style="color:#a21821;font-weight:bold"></p>
 <section class="coverage-card"><label>Fecha de sustitución<input type="date" name="DIATXT" required></label>
 <small>Al elegir a la persona se sugiere el siguiente día hábil. Revisa la fecha y los datos de ambas plazas antes de imprimir.</small></section><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(310px,100%),1fr));gap:10px">${roles.map(persona).join('')}</div>
 <section class="coverage-card" data-excepcion-turno hidden>
 <strong style="color:#962030">Bloqueo por coincidencia de turno</strong>
 <p>No se encontró una solicitud de nivelación para este día. Si el turno real es distinto, explica el cambio y verifica los minutos de traslape de los horarios efectivos.</p>
 <label>Justificación para liberar el bloqueo<textarea name="excepcionTurno" minlength="10" maxlength="1000" disabled></textarea></label>
 </section>
 <section class="coverage-card"><h3>Datos de la sustitución</h3>

 <label>Motivo del trámite administrativo<select name="MOTIVOTXT" required>${options(catalogo.MOTIVOTXT)}</select></label>
 <label>Lugar de expedición de la licencia<input name="LUGAR" maxlength="100"></label>
 <p data-firmas></p><label>Responsable del servicio<input name="RESPSERV" required maxlength="180"></label>
 <label>Jefe de Personal de la unidad<input name="JEFEPERS" required maxlength="180"></label>
 <label>Representante sindical de la unidad<input name="REPSIND" required maxlength="180"></label>
 <h3>Error de la plataforma nacional</h3>
 <label>Justificación del impedimento<textarea name="JUSTIFICA" required minlength="10" maxlength="1500"></textarea></label>
 <label>Captura de pantalla del error<input type="file" required accept="image/jpeg,image/png,image/webp"></label>
 <small>Oculta contraseñas y datos ajenos al trámite. La evidencia será de consulta interna.</small>
 ${check('nacional','Confirmo que el error impide continuar en la plataforma nacional.')}
 <h3>Comprobación del convenio</h3>
 <p>Presenta el TXT el día hábil anterior. Personal verificará en Recepción el acumulado de las dos plataformas por mes de sustitución.</p>
 <label>Autorización previa<select name="soporte" required>${options(['Licencia sin goce autorizada','Rol de guardias'])}</select></label>
 <label>Faltas del titular en la quincena<input required type="number" min="0" max="1" name="faltas"></label>
 <label>Otras jornadas del sustituto en 24 horas<input required type="number" min="0" max="1" name="jornadas"></label>
 <label>Minutos de traslape (0 si no existe)<input required type="number" min="0" max="60" name="traslape"></label>
 <div data-nocturno hidden>
 <label>Descanso semanal fijo del sustituto nocturno<select name="fijo"><option value="">Selecciona…</option>${diasTxt.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')}</select></label>
 ${check('velada','Confirmo que la velada es contraria y no corresponde al descanso semanal fijo.')}
 </div>
 ${check('descansa','El sustituto utiliza un día de descanso semanal.')}
 ${check('retiro','Se requisitó el formato de continuidad del servicio 1474-009-023 por traslape.')}
 ${check('leyenda','El titular tiene contrato vigente y menos de un año de antigüedad. Imprimir leyenda de uso exclusivo.')}
 ${check('autonoma','Categorías autónomas. Se acreditó la excepción por funciones similares o sustitución de superior a inferior en atención directa.')}
 ${check('contratoExterno','Se comprobó contrato vigente externo de personal sustituto.')}
 ${check('certifica','Excepción de categoría en atención directa. Verifiqué la calificación y la certificación correspondientes.')}
 <label>Referencia de certificación, contrato externo o revisión de horario especial<input name="fundamento" maxlength="500"></label>
 ${check('verificado','Verifiqué actividad, requisitos del puesto, mismo OOAD y licencia autorizada o guardia programada.')}
 ${check('asistencia','Corroboré horarios, descansos, ausencias y que no haya guardias obligatorias consecutivas ni un segundo descanso utilizado.')}
 ${check('sancion','Verifiqué que el sustituto no tenga suspensión por incumplimiento en los últimos 30 días.')}
 <p>El pago se acuerda entre trabajadores. El sustituto debe presentar identificación y registrar entrada y salida. Personal y la representación sindical validan el traslado de incidencias en el APS.</p>
 <p>Entrega la cédula y la licencia firmadas en Recepción de documentos.</p>
 <p data-bloqueo style="color:#a21821;font-weight:bold"></p>
 <button type="submit" class="primary">Registrar e imprimir TXT</button></section></form>
 <section data-history hidden><form data-query class="coverage-actions"><label>Número de folio<input type="number" min="1" name="folio"></label><button type="submit">Consultar</button></form>
 <div style="overflow:auto"><table><thead><tr><th>Folio</th><th>Sustituido</th><th>Sustituto</th><th>Fecha</th><th>Estado</th><th>Acciones</th></tr></thead><tbody></tbody></table></div>
 <button data-more hidden>Ver anteriores</button></section>`)
 const $=s=>d.querySelector(s),form=$('[data-txt]'),hist=$('[data-history]'),query=$('[data-query]'),pick={}
 const msg=s=>{const p=$('[role=status]');p.textContent=s;if(s)p.scrollIntoView({block:'nearest'})}
 let key=crypto.randomUUID(),rows=[],seq=0
 const f=form.elements,datos={},recargar={},cargando=new Set()
 $('[data-convenio]').onclick=convenioTxt
 function revisar(){
  const [a,b]=roles.map(r=>datos[r]&&({...datos[r],turno:datos[r].turno||f['TURN'+r].value,ciclo:f['CICLO'+r].value}))
  const noche=b?.turno==='NOCTURNO'
  $('[data-nocturno]').hidden=!noche
  f.descansa.disabled=noche
  if(noche)f.descansa.checked=false
  f.fijo.disabled=b?.fijo!=null
  if(f.fijo.disabled)f.fijo.value=b.fijo
  const condiciones={descansa:f.descansa.checked,velada:f.velada.checked,fijo:f.fijo.value}
  const impedimento=impedimentoTxt(a,b)
  const excepcion=!impedimento&&bloqueoJustificable(a,b,f.DIATXT.value,condiciones)
  const campo=f.excepcionTurno
  $('[data-excepcion-turno]').hidden=!excepcion
  campo.disabled=!excepcion
  campo.required=excepcion
  if(!excepcion)campo.value=''
  const bloqueo=impedimento||(excepcion?(campo.value.trim().length<10?'Mismo turno. Completa la justificación de al menos 10 caracteres para continuar.':''):reglaTurno(a,b,f.DIATXT.value,condiciones))
  for(const el of form.querySelectorAll('[data-bloqueo]'))el.textContent=bloqueo
  form.querySelector('button.primary').disabled=!!bloqueo
  return bloqueo
 }
 f.excepcionTurno.oninput=revisar
 const firmantes=['RESPSERV','JEFEPERS','REPSIND']
 function actualizar(){
  revisar()
  const dia=f.DIATXT.value?new Date(f.DIATXT.value+'T00:00:00Z').getUTCDay():-1
  for(const role of roles){
   const a=datos[role]
   if(!a)continue
   const libre=dia>=0&&a.dias?.includes(dia)
   const avisos=[a.plaza?'Plaza '+a.plaza:'Sin plaza en el corte']
   if(a.tc===8)avisos.push(a.contrato?'Contrato localizado':'Verifica el contrato vigente')
   if(!a.horario||!a.jornada||!a.descanso||!a.turno||!a.ciclo)avisos.push('Revisa los campos pendientes')
   if(role==='TITULAR'){
    if(libre)avisos.push('El titular descansa en esta fecha')
    avisos.push(a.faltas==null?'Confirma las faltas de la quincena':'Faltas registradas en la quincena: '+a.faltas)
   }else if(libre)avisos.push('Descanso del sustituto')
   const info=$('[data-info='+role+']')
   info.textContent=avisos.join(' · ')
   const rechazo=impedimentoTxt(role==='TITULAR'?a:null,role==='SUST'?a:null)
   if(rechazo)info.textContent=rechazo
   info.style.color=rechazo||role==='TITULAR'&&(libre||a.faltas>1)?'#b42318':'#00543c'
  }
  if(!f.excepcionTurno.disabled){
   if(!f.excepcionTurno.value)f.traslape.value=''
   return
  }
  f.traslape.value=datos.TITULAR&&datos.SUST?sugerirTraslape(f.HORTITULAR.value,f.HORSUST.value,f.descansa.checked||(f.velada.checked&&f.TURNSUST.value==='NOCTURNO'&&f.TURNTITULAR.value==='NOCTURNO')):''
 }
 f.LUGAR.oninput=()=>{f.LUGAR.dataset.manual='1'}
 for(const role of roles){
  let n=0
  const plaza=$('[data-plaza='+role+']'),info=$('[data-info='+role+']')
  recargar[role]=async(p,numero='',fechaNueva=false)=>{
   const t=++n
   cargando.delete(role)
   delete datos[role]
   f.excepcionTurno.value=''
   revisar()
   if(!numero)plaza.replaceChildren()
   if(!fechaNueva){
    for(const k of ['verificado','asistencia','sancion','retiro','certifica','autonoma','contratoExterno'])f[k].checked=false
    if(role==='SUST')f.jornadas.value=''
   }
   info.textContent=''
   f['TURN'+role].disabled=f['HOR'+role].disabled=false
   f['CICLO'+role].value=''
   f['HOR'+role].querySelector('[data-auto]')?.remove()
   for(const [,k] of campos.slice(2))f[clave(k,role)].value=''
   if(role==='TITULAR'){
    if(!fechaNueva){f.LUGAR.value='';delete f.LUGAR.dataset.manual}
    f.faltas.value=''
    if(!fechaNueva){
     for(const k of firmantes)f[k].value=''
     $('[data-firmas]').textContent=''
    }
   }else {f.descansa.checked=false;f.fijo.value='';f.velada.checked=false}
   actualizar()
   if(!p)return
   cargando.add(role)
   info.textContent='Consultando plaza y horario…'
   try{
    const a=await api('?'+new URLSearchParams({persona:p.matricula,fecha:f.DIATXT.value,rol:role,plaza:numero}))
    if(n!==t)return
    if(!f.DIATXT.value&&a.fecha)f.DIATXT.value=a.fecha
    if(fechaNueva&&!a.plazas)plaza.replaceChildren()
    if(a.plazas){
     plaza.innerHTML='<label>Plaza a utilizar<select required><option value="">Selecciona…</option></select></label>'
     const select=plaza.querySelector('select')
     for(const z of a.plazas)select.add(new Option(z.numero+' · '+z.categoria,z.numero))
     select.onchange=()=>recargar[role](p,select.value)
     info.textContent='Se encontraron varias plazas. Elige la que corresponde.'
     return
    }
    datos[role]=a
    const hor=f['HOR'+role]
    if(a.horario&&![...hor.options].some(o=>o.value===a.horario)){
     const opt=new Option(a.horario,a.horario);opt.dataset.auto='';hor.add(opt,1)
    }
    for(const [k,v] of Object.entries({CAT:a.categoria,ADS:a.adscripcion,DESC:a.descanso,TURN:a.turno,HOR:a.horario,JORN:a.jornada,CICLO:a.ciclo}))f[clave(k,role)].value=v||''
    f['TURN'+role].disabled=!!a.turno
    f['HOR'+role].disabled=!!(a.nivelacion&&a.horario)
    f[clave('ADS',role)].readOnly=!!a.nivelacion
    f['CAT'+role].readOnly=true
    if(role==='TITULAR'){
     if(a.tc===8&&a.ingreso&&a.fecha){
      const anio=new Date(a.ingreso)
      anio.setUTCFullYear(anio.getUTCFullYear()+1)
      f.leyenda.checked=anio.getTime()>Date.parse(a.fecha)
     }else f.leyenda.checked=false
     if(!f.LUGAR.dataset.manual)f.LUGAR.value=a.lugar||''
     f.faltas.value=a.faltas??''
     if(a.firmas&&!fechaNueva){
      for(const k of firmantes)if(!f[k].value)f[k].value=a.firmas[k]||''
      $('[data-firmas]').textContent='Firmantes sugeridos según tu último TXT de esta adscripción. Verifica los nombres.'
     }
    }else if(a.turno!=='NOCTURNO'&&f.DIATXT.value)f.descansa.checked=!!a.dias?.includes(new Date(f.DIATXT.value+'T00:00:00Z').getUTCDay())
    actualizar()
   }catch(e){if(n===t)info.textContent=e.message}
   finally{if(n===t)cargando.delete(role)}
  }
  pick[role]=buscarPersona($('[data-persona='+role+']'),{label:'Matrícula, nombre o plaza',onSelect:p=>recargar[role](p)})
  f['TURN'+role].onchange=()=>{
   if(datos[role]?.turno)f['TURN'+role].value=datos[role].turno
   revisar()
  }
  f['HOR'+role].onchange=actualizar
 }
 f.velada.onchange=f.fijo.onchange=f.CICLOSUST.onchange=f.descansa.onchange=actualizar
 f.DIATXT.onchange=()=>{
  for(const k of ['verificado','asistencia','sancion','retiro','contratoExterno'])f[k].checked=false
  f.jornadas.value=''
  for(const role of roles)if(pick[role].selected)recargar[role](pick[role].selected,'',true)
 }
 async function load(more=false){
  const t=++seq
  form.hidden=true;hist.hidden=false
  try{
   const list=await api('?folio='+encodeURIComponent(query.elements.folio.value)+(more?'&antes='+rows.at(-1).FOLIO:''))
   if(t!==seq)return
   rows=more?rows.concat(list):list
   $('tbody').innerHTML=rows.map((r,i)=>`<tr><td>TXT-${r.FOLIO}</td><td>${esc(r.NOMTITULAR)}<br>${esc(r.MATTITULAR)}</td><td>${esc(r.NOMSUST)}<br>${esc(r.MATSUST)}</td><td>${fecha(r.DIATXT)}</td><td>${esc(r.ESTATUS|| (r.historico?'Archivo histórico':r.recibido?'Recibido':'En tránsito'))}</td><td>${r.historico?'':'<button data-evidence="'+i+'">Ver evidencia</button>'}${r.ESTATUS?'':'<button data-copy="'+i+'">Reimprimir</button>'}${!r.historico&&!r.ESTATUS&&!r.recibido?'<button data-void="'+i+'">Cancelar TXT</button>':''}</td></tr>`).join('')||'<tr><td colspan="6">Sin registros.</td></tr>'
   $('[data-more]').hidden=list.length<50
   d.querySelectorAll('[data-evidence]').forEach(b=>b.onclick=()=>{
    const r=rows[b.dataset.evidence]
    modal('Supervisión · TXT-'+r.FOLIO,`<p>Registro de ${esc(r.emisor)} · ${esc(r.registrado)}</p><b>${esc(r.MOTIVOTXT)}</b><p>${esc(r.JUSTIFICA)}</p>${r.excepcionTurno?'<p><b>Justificación por mismo turno</b></p><p>'+esc(r.excepcionTurno)+'</p>':''}<p>${esc(r.soporte)} · ${esc(r.regla)} · ${esc(r.fundamento)}</p><img style="max-width:100%" alt="Captura del error nacional" src="/api/txt?evidencia=${r.FOLIO}">`)
   })
   d.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>imprimir(rows[b.dataset.copy]))
   d.querySelectorAll('[data-void]').forEach(b=>b.onclick=()=>{
    const r=rows[b.dataset.void]
    const w=modal('Cancelar TXT-'+r.FOLIO,'<label>Motivo<select>'+options(['Solicitud del Titular','Error de Operador'])+'</select></label><button data-confirm>Confirmar cancelación</button><p role="alert"></p>')
    w.querySelector('[data-confirm]').onclick=async()=>{
     try{await api('',{cancelar:r.FOLIO,motivo:w.querySelector('select').value});w.close();await load()}
     catch(e){w.querySelector('p').textContent=e.message}
    }
   })
  }catch(e){msg(e.message)}
 }
 $('[data-add]').onclick=()=>{seq++;form.hidden=false;hist.hidden=true;msg('')}
 $('[data-list]').onclick=()=>{msg('');query.reset();load()}
 $('[data-more]').onclick=()=>load(true)
 query.onsubmit=e=>{e.preventDefault();msg('');load()}
 form.onsubmit=async e=>{
  e.preventDefault()
  const bloqueo=revisar()
  if(bloqueo)return msg(bloqueo)
  if(cargando.size)return msg('Espera a que termine la consulta de las plazas.')
  const data=Object.fromEntries(new FormData(form))
  for(const role of roles){
   if(!pick[role].selected)return msg('Selecciona a ambos trabajadores en los resultados.')
   if(!datos[role])return msg('Verifica la plaza de ambos trabajadores.')
   data['TURN'+role]=datos[role].turno||f['TURN'+role].value
   data['PLAZA'+role]=datos[role].plaza
   data['HOR'+role]=f['HOR'+role].value
   data['MAT'+role]=pick[role].selected.matricula
  }
  const b=form.querySelector('button.primary');b.disabled=true
  try{
   for(const c of form.querySelectorAll('input[type=checkbox]'))data[c.name]=c.checked
   data.evidencia=await convertir(form.querySelector('input[type=file]').files[0])
   const r=await api('',{...data,key})
   key=crypto.randomUUID()
   form.reset()
   for(const p of Object.values(pick))p.input.dispatchEvent(new Event('input',{bubbles:true}))
   query.reset();await load();msg('TXT-'+r.FOLIO+' registrado. Puedes reimprimirlo desde la consulta.')
   if(!r.ESTATUS)imprimir(r)
  }catch(e){msg(e.message)}
  finally{b.disabled=false}
 }
}
