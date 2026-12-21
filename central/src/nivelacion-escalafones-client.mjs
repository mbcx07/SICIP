import {cuadros,revisarEscalafon,claveEscalafon} from './nivelacion-escalafones.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function conectarEscalafones(form,area,rates,labelCategoria){
 const field=form.elements.categoria_titular,current=form.elements.categoria_suplente,button=document.createElement('button');button.type='button';button.textContent='▦ Cuadros escalafonarios';button.setAttribute('aria-expanded','false');button.style.cssText='font-size:12px;padding:5px 9px;margin-top:5px';field.closest('label').append(button);
 const message=document.createElement('p');message.className='coverage-note';message.dataset.escalafon='';message.setAttribute('aria-live','polite');message.hidden=true;area.append(message);
 const panel=document.createElement('section');panel.className='coverage-card';panel.hidden=true;panel.dataset.escalafonConsulta='';panel.innerHTML=`<h3>Cuadros escalafonarios de referencia</h3><p>Importes 002 del cuadro aportado para identificar el nivel inmediato. El pago se calcula con el tabulador vigente.</p><div class="coverage-grid"><label>Escalafón<select data-grupo><option value="">Todos los cuadros</option>${cuadros.grupos.map(g=>`<option>${esc(g.nombre)}</option>`).join('')}</select></label><label>Buscar categoría<input type="search" data-buscar placeholder="Nombre de categoría"></label></div><div data-cuadros></div><p>1A74-003-037 · punto 5.2.8, página 7. El orden corresponde al siguiente importe superior; categorías con igual importe pertenecen al mismo nivel de este cuadro.</p><a href="/api/normativas/1a74-003-037-a91f568b7bb6/archivo#page=7" target="_blank" rel="noopener">Consultar manual original · página 7</a>`;area.append(panel);
 const list=document.createElement('datalist');list.id='ht-target-rates';area.append(list);field.setAttribute('list',list.id);
 const row=input=>rates.find(r=>labelCategoria(r)===input.value.trim());
 function consulta(){const selected=panel.querySelector('[data-grupo]').value,term=claveEscalafon(panel.querySelector('[data-buscar]').value),a=row(current),d=row(field),check=a&&d?revisarEscalafon(a.categoria,d.categoria):null;panel.querySelector('[data-cuadros]').innerHTML=cuadros.grupos.filter(g=>!selected||g.nombre===selected).map(g=>{const sorted=g.filas.filter(([c])=>!term||claveEscalafon(c).includes(term)).slice().sort((a,b)=>a[1]-b[1]);if(!sorted.length)return '';return `<h4 style="text-align:center">${esc(g.nombre)}</h4><div class="central-table-wrap"><table><thead><tr><th>Categoría</th><th>002 · referencia</th><th>Selección</th></tr></thead><tbody>${sorted.map(([c,p])=>{const actual=a&&claveEscalafon(c)===claveEscalafon(a.categoria),destino=d&&claveEscalafon(c)===claveEscalafon(d.categoria),next=check?.inmediatas?.includes(c);return `<tr style="${destino&&check?.aplica&&!check.permitido?'background:#fff0ef;color:#b42318':actual||destino||next?'background:#e9f3ed':''}"><td>${esc(c)}</td><td style="text-align:center">${p.toFixed(2)}</td><td>${actual?'Actual':destino?(check?.aplica&&!check.permitido?'A nivelar · no es inmediata':'A nivelar'):next?'Inmediata superior':''}</td></tr>`;}).join('')}</tbody></table></div>`;}).join('')||'<p>No hay categorías con esa búsqueda.</p>';}
 const norma='5.2.8 El ejercicio de nivelación a plaza superior (concepto 10), podrá autorizarse al personal de base que ostente la categoría inmediata inferior de la misma rama escalafonaria de la plaza a nivelar.';
 const submit=form.querySelector('button[type="submit"]');
 message.id='ht-escalafon-aviso';
 field.setAttribute('aria-describedby',message.id);
 list.innerHTML=rates.map(r=>`<option value="${esc(labelCategoria(r))}"></option>`).join('');
 function update(){
  const a=row(current),d=row(field);
  const check=a&&d?revisarEscalafon(a.categoria,d.categoria):null;
  const blocked=Boolean(check?.aplica&&!check.permitido);
  field.setCustomValidity(blocked?norma:'');
  field.setAttribute('aria-invalid',String(blocked));
  submit.disabled=blocked;
  message.hidden=!check?.aplica;
  message.textContent=blocked?norma:check?.aplica?check.grupo+': '+check.mensaje:'';
  message.style.setProperty('color',blocked?'#b42318':'#135338','important');
  message.style.fontWeight=blocked?'700':'';
  message.setAttribute('role',blocked?'alert':'status');
  if(a&&!d){
   const guide=revisarEscalafon(a.categoria,a.categoria);
   if(guide.aplica){
    message.hidden=false;
    message.textContent=guide.grupo+' · '+(guide.inmediatas.length?'Inmediata superior: '+guide.inmediatas.join(' / '):'Último nivel del cuadro.');
   }
  }
  if(!panel.hidden)consulta();
 }
 button.onclick=()=>{panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden){const a=row(current),group=a?cuadros.grupos.find(g=>g.filas.some(([c])=>claveEscalafon(c)===claveEscalafon(a.categoria))):null;panel.querySelector('[data-grupo]').value=group?.nombre||'';consulta();}};panel.querySelector('[data-grupo]').onchange=consulta;panel.querySelector('[data-buscar]').oninput=consulta;
 form.addEventListener('input',e=>{if(e.target===field||e.target===current)update();});form.addEventListener('change',e=>{if(e.target===field||e.target===current)update();});update();return update;
}
