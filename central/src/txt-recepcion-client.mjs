import {buscarPersona} from './persona-picker.mjs'
const ciclos='<option value="">Selecciona</option><option value="O">O · 5 días</option><option value="D">D · 3 veladas</option><option value="F">F · 2 jornadas</option>'
const api=(s,d)=>window.SICIPCentral.api('/api/recepcion/txt'+s,d?{method:'POST',body:JSON.stringify(d)}:{})
export function controlTxt(panel){
 const box=document.createElement('details')
 box.className='coverage-card'
 box.innerHTML=`<summary style="cursor:pointer;font-weight:bold">Recepción de TXT nacional y contador mensual</summary>
 <p>Escanea el QR administrativo o registra el folio nacional. El contador suma ambos orígenes y ambos roles en el mes de sustitución. Del 16/12/2026 al 31/01/2027 se permiten 10 días, 6 veladas o 3 jornadas según el horario. Los topes ordinarios son 6, 4 y 2.</p>
 <div data-a></div><div class="coverage-grid"><label>Fecha de sustitución<input type="date"></label><label>Horario<select>${ciclos}</select></label></div>
 <button type="button" data-count>Consultar mes</button><div data-results></div>
 <h3>Cédula nacional</h3><label>Número de folio nacional<input data-num maxlength="40"></label><div data-b></div>
 <label>Horario del sustituto<select data-other>${ciclos}</select></label>
 <button type="button" data-check>Verificar antes de recibir</button><p role="status"></p><div data-doc></div>`
 panel.prepend(box)
 const q=s=>box.querySelector(s),a=buscarPersona(q('[data-a]'),{label:'Titular o matrícula a consultar'}),b=buscarPersona(q('[data-b]'),{label:'Sustituto · matrícula, nombre o plaza'})
 const datos=()=>({fecha:q('[type=date]').value,ciclo:q('select').value,titular:a.selected?.matricula||''})
 const status=q('[role=status]'),list=q('[data-results]')
 box.oninput=e=>{if(e.target.closest("[data-doc]"))return;list.replaceChildren();q('[data-doc]').replaceChildren();status.textContent=''}
 q('[data-count]').onclick=async()=>{
  try{
   list.replaceChildren()
   const r=await api('?'+new URLSearchParams(datos()))
   list.textContent=r.id+' · '+r.total+' de '+r.tope+' en el mes'
   for(const x of r.folios){
    const p=document.createElement('p'),btn=document.createElement('button')
    p.textContent=x.fecha+' · '+x.folio+' · '+x.rol+' '
    btn.type='button';btn.textContent='Cancelar TXT no realizado'
    btn.onclick=async()=>{
     const motivo=prompt('Confirma que el TXT '+x.folio+' no se realizó e indica el motivo. El acuse se conservará para auditoría.')
     if(!motivo)return
     try{await api('',{cancelar:x.folio,motivo});q('[data-count]').click();status.textContent='Cancelación registrada.'}
     catch(e){status.textContent=e.message}
    }
    p.append(btn);list.append(p)
   }
  }catch(e){status.textContent=e.message}
 }
 q('[data-check]').onclick=async()=>{
  try{
   const r=await api('',{...datos(),numero:q('[data-num]').value,cicloS:q('[data-other]').value,sustituto:b.selected?.matricula||''})
   await window.SICIPRecepcion.buscar(r.folio,q('[data-doc]'))
  }catch(e){status.textContent=e.message}
 }
}
