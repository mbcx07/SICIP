import {diasTxt,bloqueoJustificable} from './txt-elegibilidad.mjs'
import {convenioTxt} from './txt-convenio-client.mjs'
import {buscarPersona} from './persona-picker.mjs'
const ciclos='<option value="">Selecciona</option><option value="O">O · 5 días</option><option value="D">D · 3 veladas</option><option value="F">F · 2 jornadas</option>'
const api=(s,d)=>window.SICIPCentral.api('/api/recepcion/txt'+s,d?{method:'POST',body:JSON.stringify(d)}:{})
export function controlTxt(panel){
 const tipo=panel.querySelector('#sicip-recep-tipo')
 if(!tipo||tipo._txt)return tipo?._txt
 const fecha=panel.querySelector('#sicip-recep-fecha-inicio'),dias=panel.querySelector('#sicip-recep-dias')
 const box=document.createElement('section')
 box.className='sicip-coberturas'
 box.dataset.txtMes=''
 panel.querySelector('#sicip-recep-trab-selected').parentElement.after(box)
 const visible=()=>/(\bT\s*X\s*T\b|TRABAJADOR [AX] TRABAJADOR)/i.test(tipo.value)
 let titular='',picker
 const perfiles=[]
 function revisar(){
  const campo=box.querySelector('[data-motivo-turno]')
  if(!campo)return
  const [a,b]=perfiles
  const pedir=bloqueoJustificable(a,b,fecha.value,{velada:box.querySelector('[data-velada]').checked,fijo:box.querySelector('[data-fijo]').value})
  campo.closest('section').hidden=!pedir
  campo.disabled=!pedir
  campo.required=pedir
 }
 function reset(){
  perfiles.length=0
  serial[0]++;serial[1]++
  box.hidden=!visible()
  box.replaceChildren()
  if(box.hidden)return
  if(!dias.value) {dias.value='1';dias.dispatchEvent(new Event('input',{bubbles:true}))}
  box.innerHTML=`<div class="coverage-card"><strong>TXT · Control mensual</strong> <button type="button" data-convenio>Ver convenio TXT</button>
  <p>El trabajador seleccionado arriba es el titular. Para una cédula nacional indica el folio del documento y el sustituto. Si es administrativa, usa el QR o el folio SICIP.</p>
  <label>Horario del titular<select>${ciclos}</select></label><div role="status"></div>
  <div data-suplente></div><label>Horario del sustituto<select>${ciclos}</select></label><div role="status"></div>
  <section data-aviso-turno hidden style="background:#fff5f5;padding:14px;border-left:4px solid #b42318">
  <strong style="color:#992020">Coincidencia de turno en el padrón</strong>
  <p>No se encontró una nivelación para esta fecha. Si cambió la jornada por nivelación, indica quién nivela, el turno efectivo y sus descansos. Verifica que los horarios sean compatibles.</p>
  <label>Justificación por nivelación<textarea data-motivo-turno disabled rows="3" minlength="10" maxlength="1000" style="width:100%;box-sizing:border-box"></textarea></label></section>
  <details><summary>Excepción de turno nocturno · inciso E</summary>
  <label>Descanso semanal fijo del sustituto<select data-fijo><option value="">Selecciona…</option>${diasTxt.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')}</select></label>
  <label><input type="checkbox" data-velada> Confirmo que es velada contraria fuera del descanso fijo.</label></details>
  <p>Se cuentan los días de sustitución de ambos orígenes en cada mes calendario. Del 16/12/2026 al 31/01/2027 aplican 10 días, 6 veladas o 3 jornadas. Tope ordinario de 6, 4 o 2.</p></div>`
  box.querySelector('[data-convenio]').onclick=convenioTxt
  for(const el of box.querySelectorAll('[data-velada],[data-fijo]'))el.onchange=revisar
  picker=buscarPersona(box.querySelector('[data-suplente]'),{label:'Sustituto · matrícula, nombre o plaza',onSelect:()=>refresh(1,true)})
  picker.input.addEventListener('input',()=>refresh(1,true))
  box.querySelectorAll('select:not([data-fijo])').forEach((s,i)=>s.onchange=()=>refresh(i))
  refresh(0,true)
 }
 async function refresh(i,auto=false){
  if(box.hidden)return
  const select=box.querySelectorAll('select')[i],out=box.querySelectorAll('[role=status]')[i]
  const id=i?picker.selected?.matricula:titular
  if(i){box.querySelector('[data-fijo]').value='';box.querySelector('[data-velada]').checked=false}
  perfiles[i]=null
  box.querySelector('[data-motivo-turno]').value=''
  revisar()
  const ticket=++serial[i]
  if(auto)select.value=''
  out.replaceChildren()
  if(!fecha.value||!id)return
  try{
   const r=await api('?'+new URLSearchParams({perfil:'1',fecha:fecha.value,titular:id,ciclo:select.value}))
   if(ticket!==serial[i])return
   perfiles[i]={...r.perfil,ciclo:r.ciclo}
   revisar()
   if(r.elegir)return
   select.value=r.ciclo
   const doble=r.folios.some(x=>x.fecha===fecha.value)
   out.style.color=doble||r.total>=r.tope?'#b42318':'#00543c'
   out.textContent=fecha.value.slice(0,7)+' · '+r.total+' de '+r.tope+' usados. '+(doble?'Ya existe un TXT en esta fecha.':r.total>=r.tope?'Se excedería el tope mensual.':'Disponibles antes de recibir: '+(r.tope-r.total))
   if(!r.folios.length)return
   const details=document.createElement('details')
   details.innerHTML='<summary>Ver folios del mes</summary>'
   for(const x of r.folios){
    const p=document.createElement('p'),btn=document.createElement('button')
    p.textContent=x.fecha+' · '+x.folio+' · '+x.rol+' '
    btn.type='button';btn.textContent='Cancelar TXT no realizado'
    btn.onclick=async()=>{
     const motivo=prompt('Confirma que el TXT '+x.folio+' no se realizó e indica el motivo.')
     if(!motivo)return
     try{await api('',{cancelar:x.folio,motivo});refresh(0);refresh(1);window.dispatchEvent(new Event('sicip:documentos-cambiados'))}
     catch(e){alert(e.message)}
    }
    p.append(btn);details.append(p)
   }
   out.append(details)
  }catch(e){if(ticket===serial[i])out.textContent=e.message}
 }
 const serial=[0,0]
 tipo.addEventListener('change',reset)
 fecha.addEventListener('change',()=>{refresh(0);refresh(1)})
 reset()
 return tipo._txt={
  titular(id){titular=id;refresh(0,true)},
  datos(){if(visible()){if(!picker?.selected?.matricula||picker.selected.matricula===titular)throw Error('Selecciona al suplente del TXT. Debe ser distinto del titular.');const [a,b]=box.querySelectorAll('select');const motivo=box.querySelector('[data-motivo-turno]')
   if(!motivo.disabled&&motivo.value.trim().length<10){motivo.focus();throw Error('Justifica el cambio de turno por nivelación con al menos 10 caracteres.')}
   return {excepcionTurno:motivo.disabled?undefined:motivo.value.trim(),fijo:box.querySelector('[data-fijo]').value,velada:box.querySelector('[data-velada]').checked,ciclo:a.value,cicloS:b.value,sustituto:picker.selected?.matricula}}},
  limpiar(){serial[0]++;serial[1]++;titular='';box.hidden=true;box.replaceChildren()}
 }
}
