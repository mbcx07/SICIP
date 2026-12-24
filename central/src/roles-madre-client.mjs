import {vincularBusquedaTrabajador} from './trabajador-search-client.mjs'
const fecha=s=>s.split('-').reverse().join('/')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function calendarioMadre(rows=[]){
 if(!rows.length)return ''
 return `<section class="coverage-card" data-roles-madre><h3>Roles madre de vacaciones 2027</h3>
 <p>El ajuste considera la jornada, los descansos y los festivos. Un diferimiento autorizado mediante VAC-06 tiene prioridad.</p>
 <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));gap:10px">
 ${rows.map(r=>`<article class="coverage-note" style="text-align:center;margin:0">
 <b>Rol ${esc(r.rol)} · ${r.ausencia?'Vacaciones programadas':'Concepto 048 sin ausencia'}</b><br>
 <strong>Rol madre</strong> · ${esc(fecha(r.inicio))}${r.ausencia?' al '+esc(fecha(r.fin)):''}<br>
 ${r.ajustado?`<p style="color:#00543d"><strong>${r.autorizado?'VAC-06 autorizado':'Rol ajustado'}</strong><br>${esc(fecha(r.ajustado.inicio))} al ${esc(fecha(r.ajustado.fin))}${r.ajustado.regreso?'<br>Regreso '+esc(fecha(r.ajustado.regreso)):''}</p>`:r.revision?'<p style="color:#894100">'+esc(r.revision)+'</p>':''}
 Periodo ${esc(r.periodo)} · Marca ${esc(r.marca)}<br>Quincena de pago ${esc(r.pago)}
 <br><small>RELVACAREA${esc(r.corte||"2026024")} · pág. ${esc(r.pagina)}</small></article>`).join('')}</div></section>`
}
export function consultaRoles(view,api){
 view.innerHTML='<section class="coverage-card"><h2>Consultar roles madre</h2><label>Buscar trabajador<input type="search" placeholder="Nombre, matrícula o plaza"></label><div aria-live="polite" data-periodos></div></section>'
 const box=view.querySelector('[data-periodos]')
 let ticket=0
 vincularBusquedaTrabajador(view.querySelector('input'),{display:true,onClear(){ticket++;box.replaceChildren()},async onSelect(p){
  const id=++ticket
  box.textContent='Consultando calendario…'
  try{
   const d=await api('/api/vacaciones/trabajador?matricula='+encodeURIComponent(p.matricula))
   if(id===ticket)box.innerHTML=calendarioMadre(d.roles_madre)||'<p>Sin periodos en el calendario 2027 de este corte.</p>'
  }catch(e){if(id===ticket)box.textContent=e.message}
 }})
}
