from pathlib import Path
import sys
out=Path(sys.argv[1])
p=out/'sicip-workflows-v524.js';s=p.read_text().replace('  async function renderHomeEnhancements(){','  async function renderHomeEnhancements(){return;').replace('  function photoPrompt(){','  function photoPrompt(){return;')
old="var list=loadFaltas();list.push(rec);saveFaltas(list);fsCreate('faltasInjustificadas',rec).catch(function(){});"
assert old in s;s=s.replace(old,"try{await window.SICIPCentral.api('/api/personal/incidencias',{method:'POST',body:JSON.stringify(rec)});}catch(error){toast('No se guardó la falta: '+error.message);return;}")
s=s.replace('    function renderReview(m,from){','    async function renderReview(m,from){var central;try{central=await window.SICIPCentral.api(\'/api/personal/incidencias?matricula=\'+encodeURIComponent(m));}catch(error){toast(error.message);return;}')
s=s.replace("var t=reviewSelected||selected||{}, list=loadFaltas().filter", "var t=reviewSelected||selected||{}, list=central.incidencias.filter")
s=s.replace("last30Faltas(loadFaltas(),m,from);var st=periodStats(loadFaltas(),'fecha',m)","last30Faltas(central.incidencias,m,from);var st=periodStats(central.incidencias,'fecha',m)")
s=s.replace("var faltas=loadFaltas().filter(function(f){return String(f.matricula)===String(m)});","var faltas=[];try{faltas=(await window.SICIPCentral.api('/api/personal/incidencias?matricula='+encodeURIComponent(m))).incidencias;}catch(error){toast('No se pudieron actualizar las faltas: '+error.message);}",1)
s=s.replace('function today(){return new Date().toISOString().slice(0,10)}',"function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mazatlan',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}")
s=s.replace("<span>Vida laboral</span>","<span>Total disponible</span>")
s=s.replace("toast('Falta registrada');","window.dispatchEvent(new Event('sicip:faltas-cambiadas'));toast('Falta registrada');")
s=s.replace("esc(f.registradoPorNombre||f.registradoPor||'')", "esc(f.origen||f.registradoPorNombre||f.registradoPor||'')")
# Append the central quincenal summary after rendering the existing review.
anchor="    }\n    $('sf-review').onclick="
s=s.replace(anchor,"      $('sf-result').insertAdjacentHTML('beforeend','<h3>Faltas por quincena</h3><table class=\"sicip-flow-table\"><thead><tr><th>Quincena</th><th>Faltas</th></tr></thead><tbody>'+(central.quincenas||[]).map(function(q){return '<tr><td>'+esc(q.quincena.slice(-2)+'/'+q.quincena.slice(0,4))+'</td><td>'+q.faltas+'</td></tr>'}).join('')+'</tbody></table><p>Las faltas de las incidencias diarias y capturas manuales se cuentan una vez por matrícula y fecha. La consulta sólo refleja las fuentes disponibles.</p>'+(central.pendientes_nomina?'<p>Hay '+central.pendientes_nomina+' movimientos de faltas con estado de origen por confirmar, separados de los totales V.</p>':'')+(central.avisos||[]).map(function(a){return '<p>'+esc(a)+'</p>'}).join(''));\n    }\n    $('sf-review').onclick=")
# Resolve only the selected worker from the directory instead of loading the entire payroll.
ini=s.index('    async function pick(q,mode)')
fin=s.index("    $('sf-save').onclick",ini)
s=s[:ini]+"""
    async function exactWorker(q){
      var d=await window.SICIPCentral.api('/api/base/directorio?q='+encodeURIComponent(q));
      return d.personas.find(function(p){return String(p.matricula)===q});
    }
    var tickets={reg:0,rev:0};
    function clearPick(mode){
      tickets[mode]++;
      if(mode==='reg'){selected=null;$('sf-worker').textContent='';}
      else reviewSelected=null;
    }
    async function pick(q,mode){
      clearPick(mode);
      var key=mode==='reg'?'sf-mat':'sf-review-mat', ticket=tickets[mode];
      $(key).value=q;
      if(!q)return;
      try{
        var t=await exactWorker(q);
        if(ticket!==tickets[mode]||!node.isConnected)return;
        if(!t)return;
        t.categoria=t.categoria||t.cargo;
        if(mode==='reg'){selected=t;$('sf-worker').innerHTML=workerMini(t);}
        else reviewSelected=t;
      }catch(e){if(ticket===tickets[mode])toast(e.message)}
    }
    ['sf','sf-review'].forEach(function(prefix){
      var mode=prefix==='sf'?'reg':'rev',search=$(prefix+'-search'),id=$(prefix+'-mat');
      search.addEventListener('input',function(){clearPick(mode);id.value=''});
      search.oninput=function(){pick(this.value.trim(),mode)};
      id.addEventListener('input',function(){clearPick(mode);search.value=''});
      id.onblur=function(){pick(this.value.trim(),mode)};
    });
""" +s[fin:]
# General ranking is mounted ahead of the existing individual controls.
s=s.replace("    $('sf-review').onclick=async function()", "    var ranking=document.createElement('section');ranking.className='sicip-flow-card';ranking.dataset.faltasRanking='';node.querySelector('.sicip-flow-hero').after(ranking);import('/sicip-central/faltas-ranking-client.mjs?v=5872-faltas').then(function(module){module.mountRanking(ranking,{onSelect:function(m,row,periodo){var fechas=row.fechas,totales={};fechas.forEach(function(fecha){var q=String((Number(fecha.slice(5,7))-1)*2+(Number(fecha.slice(8))<=15?1:2)).padStart(2,'0')+'/'+fecha.slice(0,4);totales[q]=(totales[q]||0)+1});var detalle=$('sf-result');detalle.dataset.ranking='1';detalle.innerHTML='<h3>'+esc(row.nombre)+' · '+esc(m)+'</h3><p>'+esc(periodo)+'</p><div class=sicip-flow-kpi>Faltas del periodo <b>'+fechas.length+'</b></div><h3>Faltas por quincena</h3>'+Object.keys(totales).map(function(q){return '<p>'+esc(q)+' · '+totales[q]+'</p>'}).join('')+'<p>'+esc(fechas.map(function(f){return f.split('-').reverse().join('/')}).join(', '))+'</p>';$('sf-result').scrollIntoView({block:'start'});}});}).catch(function(e){ranking.textContent=e.message;});\n    $('sf-review').onclick=async function()")
s=s[:ini]+s[ini:].replace('reviewSelected=reviewSelected||await findWorker(m)||{}','reviewSelected=await exactWorker(m)||{matricula:m}').replace('reviewSelected=await findWorker(m)||{}','reviewSelected=await exactWorker(m)||{matricula:m}').replace('var t=selected||await findWorker(m)||{};var rec=',"var t=selected||await exactWorker(m);if(!t){toast('Selecciona un trabajador del padrón.');return;}reviewSelected=t;var rec=")
s=s.replace("async function renderReview(m,from){var central;","async function renderReview(m,from){delete $('sf-result').dataset.ranking;var central;")
p.write_text(s)
p=out/'pases/index.html';s=p.read_text()
for name,next_name,body in [('checkQuincenaReward','renderRewards','return;'),('renderRewards','renderTable',"var box=$('rewardsBox');if(box)box.innerHTML='<p>Aura Laboral ahora se calcula en el servidor con tus registros de SICIP.</p><a href=\"/\" target=\"_top\">Consultar mi avance en Inicio →</a>';")]:
 a=s.index('function '+name+'(');b=s.index('function '+next_name+'(',a);s=s[:a]+'function '+name+'(){'+body+'}  '+s[b:]
s=s.replace('function today(){return new Date().toISOString().slice(0,10)}',"function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mazatlan',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}")
p.write_text(s)
