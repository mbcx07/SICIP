"""Targeted repairs on the documented legacy baseline; fail if anchors drift."""
from pathlib import Path
import sys,re
out=Path(sys.argv[1])
def change(file,old,new,count=1):
 p=out/file;s=p.read_text();assert old in s,(file,old[:100]);p.write_text(s.replace(old,new,count))
change('sicip-cuadros-v2.js',"modalContent.innerHTML = buildAsignacionPanel(_asigState.matricula, _asigState.nombreJefe);","var query=document.getElementById('sicip-buscar-input')?.value||'';\n    modalContent.innerHTML = renderAsignacionHTML();\n    var restored=document.getElementById('sicip-buscar-input');if(restored)restored.value=query;")
# The old design observer guessed multiple active entries and overwrote the host's choice.
p=out/'sicip-pro-design.js';s=p.read_text();start=s.index('  function fixSidebar()');end=s.index('\n  function run()',start);s=s[:start]+'  function fixSidebar() { /* Selection is owned by the host and layout controller. */ }\n'+s[end:];s=s.replace('main *,[role="main"] *{max-width:100vw!important;overflow-x:hidden!important}','main,[role="main"]{max-width:100vw!important}');p.write_text(s)
# The camera was explicitly disabled by both document response headers.
p=out/'_headers';p.write_text(p.read_text().replace('camera=()','camera=(self)'))
p=out/'sicip-recepciones-module.js'
s=p.read_text()
start=s.index('  var _qrStream = null;')
end=s.index('  function processQRData(rawData)',start)
p.write_text(s[:start]+(Path(__file__).resolve().parents[1]/'src/recepcion-qr.js').read_text()+'\n'+s[end:])
change(p.name,'.sicip-recep-methods { display:grid;grid-template-columns:1fr 1fr 1fr;', '.sicip-recep-methods { display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));')
change(p.name,'Escanea el código QR del documento','Cámara web, celular o dispositivo')
# Same-origin iframe grows with its document instead of imposing a second, clipped scroll area.
change('sicip-pases-module.js',"if(host())host().mount(v,btn);else main().appendChild(v)","if(host())host().mount(v,btn);else main().appendChild(v);var frame=v.querySelector('iframe');frame.onload=function(){try{var doc=frame.contentDocument;doc.documentElement.style.overflowY='hidden';var resize=function(){frame.style.height=Math.max(600,doc.body.scrollHeight,doc.documentElement.scrollHeight)+'px';};new ResizeObserver(resize).observe(doc.body);resize();}catch(e){frame.style.height='1200px';}}")
change('sicip-panels-v5.js',"{ id: 'JEFE_SERVICIO', nombre: 'Jefe de Servicio', modulos: ['solicitudes','cuadros','recepciones','reportes'] }","{ id: 'JEFE_SERVICIO', nombre: 'Jefe de Servicio', modulos: ['solicitudes','contrato','cuadros','recepciones','reportes'] }")
# Add style after legacy style injectors, whose !important input padding overlapped search icons.
p=out/'index.html';s=p.read_text().replace('</body>','<script src="/sicip-central/pases-sync.js?v=20261127-disposiciones-seguimiento"></script><script src="/sicip-central/names-display.js?v=20261127-disposiciones-seguimiento"></script><link rel="stylesheet" href="/sicip-central/contratacion.css?v=20261127-disposiciones-seguimiento"><link rel="stylesheet" href="/sicip-central/layout.css?v=20261127-disposiciones-seguimiento"><script src="/sicip-central/layout.js?v=20261127-disposiciones-seguimiento"></script></body>');p.write_text(s)

change('sicip-cuadros-v2.js',"return /^https?:\\/\\//i.test(value) ? value : '';", "return /^https?:\\/\\//i.test(value)||/^\\/api\\/curriculums\\/[a-f0-9-]{36}$/.test(value) ? value : '';")
change('sicip-cuadros-v2.js','buildPostulacionesHTML(matricula)+','buildPostulacionesHTML(s.matricula)+')
# Legacy cleanup must never hide operational entries inside the Personal menu.
change('sicip-pases-module.js',"function hideOriginalBandeja(sidebar){var buttons=sidebar.querySelectorAll('button');Array.prototype.forEach.call(buttons,function(btn){var text=","function hideOriginalBandeja(sidebar){var buttons=sidebar.querySelectorAll('button');Array.prototype.forEach.call(buttons,function(btn){if(btn.closest('[data-sicip-depto-personal-root]'))return;var text=")
change('sicip-pases-module.js',"panel.appendChild(makeSub('recepciones','📋','Recepciones',function(sub){goReact('/recepciones',sub)}));","var recepcion=makeSub('recepciones','📋','Recepción de Documentos',function(sub){goReact('/recepciones',sub)});recepcion.dataset.accessId='personal.recepcion';panel.appendChild(recepcion);var dotacion=makeSub('dotacion','📂','Recepción de movimientos de dotación',function(sub){window.SICIPDotacion(sub)});dotacion.dataset.accessId='personal.dotacion';panel.appendChild(dotacion);var txt=makeSub('txt','📄','TXT Administrativo',function(sub){window.SICIPTXT(sub)});txt.dataset.accessId='personal.txt';panel.appendChild(txt);")
# Keep operational caches revalidated when deploying changes to the same URLs.
p=out/'_headers';p.write_text(p.read_text()+'\n/sicip-central/*\n  Cache-Control: no-cache\n')
change('sicip-recepciones-module.js',"    return /\\/recepciones/.test(location.pathname) || /\\/recepciones/.test(location.hash);", "    if(document.querySelector('#sicip-pases-view,#sicip-herramientas-view,[data-sicip-cr-panel],[data-sicip-module-panel]:not([data-sicip-recepciones-panel])'))return false;\n    return /\\/recepciones/.test(location.pathname) || /\\/recepciones/.test(location.hash);")
change('sicip-recepciones-module.js',"    _mounted = false;\n    removePanel();\n    showReactContent();", "    _mounted = false;\n    if(document.querySelector('[data-sicip-recepciones-panel]')){removePanel();showReactContent();}")
p=out/'sicip-cuadros-v2.js';s=p.read_text();start=s.index('  function _rerenderAsignacion()');end=s.index('  // ════════════════ GUARDAR',start)
s=s[:start]+'''  function _rerenderAsignacion() {
    if(!_asigState)return;
    var modal=document.querySelector('[data-sicip-asignacion]'),query;
    if(modal){query=document.getElementById('sicip-buscar-input')?.value||'';modal.firstElementChild.innerHTML=renderAsignacionHTML();var field=document.getElementById('sicip-buscar-input');if(field)field.value=query;if(query)window.__SICIP_BUSCAR_TRABAJADOR__(query);}
    else {var panel=document.querySelector('[data-sicip-cr-panel]');if(!panel)return;query=document.getElementById('sicip-buscar-input-mi')?.value||'';var u=getUsuario()||{},count=_asigState.candidatos.length,status=count===3?'COMPLETO':count?'PARCIAL':'SIN_ASIGNAR';panel.innerHTML=renderMiCuadroHTML(_asigState.matricula,_asigState.nombreJefe,u.departamentoNombre||'',u.puesto||u.descripcion||'',status,getStatusInfo(status));var field=document.getElementById('sicip-buscar-input-mi');if(field)field.value=query;if(query)window.__SICIP_BUSCAR_MI_CUADRO__(query);}
  }

'''+s[end:]
s=s.replace('buildPostulacionesHTML(s.matricula)+',"'<div data-current-postulaciones>'+buildPostulacionesHTML(s.matricula)+'</div>'+",1)
# Remaining call belongs to Mi Cuadro, with its parameter in scope.
s=s.replace('buildPostulacionesHTML(matricula)+',"'<div data-current-postulaciones>'+buildPostulacionesHTML(matricula)+'</div>'+",1)
helper='''  function refreshPostulaciones(matricula,scope){
    window.SICIPCentral.api('/api/postulaciones/recibidas?jefe='+encodeURIComponent(matricula)).then(function(rows){var data=getData();data.postulaciones=(data.postulaciones||[]).filter(function(p){return String(p.cuadroId)!==String(matricula);}).concat(rows);if(scope?.isConnected){var target=scope.querySelector('[data-current-postulaciones]');if(target)target.innerHTML=buildPostulacionesHTML(matricula);}}).catch(function(){if(scope?.isConnected){var target=scope.querySelector('[data-current-postulaciones]');if(target)target.insertAdjacentHTML('beforeend','<p role="status">No se pudieron actualizar las solicitudes recibidas. Vuelve a abrir el cuadro para reintentar.</p>');}});
  }
'''
s=s.replace('  function showMiCuadro(button) {',helper+'  function showMiCuadro(button) {')
s=s.replace('    container.appendChild(asignacionDiv);','    container.appendChild(asignacionDiv);\n    refreshPostulaciones(matricula,asignacionDiv);')
s=s.replace("    if (window.SICIPModuleHost && button) window.SICIPModuleHost.activate(button);\n  }\n\n  function showResumenPublic", "    if (window.SICIPModuleHost && button) window.SICIPModuleHost.activate(button);\n    refreshPostulaciones(getUsuario().matricula,document.querySelector('[data-sicip-cr-panel]'));\n  }\n\n  function showResumenPublic")
p.write_text(s)
# Embedded Administration content belongs to React and survives temporary custom modules.
change('sicip-module-host.js',"    document.querySelectorAll(CUSTOM_SELECTOR).forEach(function (node) {\n      node.remove();\n    });", "    document.querySelectorAll(CUSTOM_SELECTOR).forEach(function (node) {\n      if(!node.hasAttribute('data-central-embedded'))node.remove();\n    });")

# Reports navigation was retired; keep the legacy route without adding a second statistics menu.
p=out/'sicip-workflows-v524.js';s=p.read_text();a=s.index('  function injectReportesNav(){');b=s.index('  function hideStandaloneNotifications()',a);s=s[:a]+'  function injectReportesNav(){}\n'+s[b:];s=s.replace("esc(u.nombre||'Usuario SICIP')","esc(window.SICIPNombre(u.nombre||'Usuario SICIP'))");p.write_text(s)
# Every authenticated employee retains access to personal requests, including Personal/Fuerza de Trabajo.
change('sicip-pases-module.js',"function puedeVerSolicitudes(u){var r=rolNorm(u);return ['ADMIN','ADMINISTRADOR','TRABAJADOR','JEFE_SERVICIO'].indexOf(r)>=0}","function puedeVerSolicitudes(u){var r=rolNorm(u);return ['ADMIN','ADMINISTRADOR','TRABAJADOR','JEFE_SERVICIO','AREA_PERSONAL','FUERZA_TRABAJO','FUERZADETRABAJO'].indexOf(r)>=0}")
# Explicit grants may expose a navigation group; server role scopes still protect its data/actions.
p=out/'sicip-pases-module.js';s=p.read_text();s=s.replace("function puedeVerDeptoPersonal(u){var r=rolNorm(u);", "function puedeVerDeptoPersonal(u){var access=window.SICIPCentral?.user;if(access?.accesosDefinidos&&access.accesos.some(k=>k.startsWith('personal.')))return true;var r=rolNorm(u);");p.write_text(s)
p=out/'sicip-workflows-v524.js';s=p.read_text();s=s.replace("function canJefe(u){var r=role(u);", "function canJefe(u){var access=window.SICIPCentral?.user;if(access?.accesosDefinidos&&access.accesos.some(k=>k.startsWith('jefe.')))return true;var r=role(u);");p.write_text(s)

# Respect explicit accessible names of the menu, profile and notification controls.
p=out/'sicip-audit-fixes.js';s=p.read_text().replace("if(el.closest('header')) label='Abrir menú o acción de encabezado';","if(el.closest('header')&&!el.hasAttribute('aria-label')&&!el.title) label='Acción de encabezado';");p.write_text(s)
change('sicip-pases-module.js',"panel.appendChild(makeSub('pases-personal',","panel.appendChild(makeSub('omisiones','🕘','Omisión de entrada o salida',function(sub){window.SICIPOmisiones(sub)}));panel.appendChild(makeSub('licencias','📄','Solicitar licencia',function(sub){window.SICIPLicencias(sub)}));panel.appendChild(makeSub('pases-personal',")

# El lugar de expedición se conserva por pase, independiente del destino del permiso.
change('pases/index.html','<label>Motivo / asunto</label>', '<label for="lugarExpedicion">Lugar de expedición</label><input id="lugarExpedicion" maxlength="100" placeholder="Localidad y estado"><label>Motivo / asunto</label>')
change('pases/index.html','function showWorker(w){lastWorker=w;',"""
  var lugarSeq=0,lugarMat='',lugarEditado=false;
  function buscarLugar(w){
    var input=$('lugarExpedicion'),m=String(mat(w)||''),seq=++lugarSeq;
    if(lugarMat!==m){lugarMat=m;lugarEditado=false;input.value=''}
    if(!m||lugarEditado)return;
    input.value='';
    window.SICIPCentral.api('/api/pases/lugar?matricula='+encodeURIComponent(m)+'&fecha='+encodeURIComponent($('fecha').value||today()))
      .then(function(r){if(seq===lugarSeq&&!lugarEditado)input.value=r.lugar||''})
      .catch(function(){if(seq===lugarSeq)input.placeholder='Escribe la localidad y el estado'});
  }
  $('lugarExpedicion').oninput=function(){lugarEditado=true};
  $('fecha').addEventListener('change',function(){buscarLugar(lastWorker)});
  $('passForm').addEventListener('reset',function(){lugarSeq++;lugarEditado=false;lugarMat='';setTimeout(function(){if(lastWorker)buscarLugar(lastWorker)},0)});
  function showWorker(w){lastWorker=w;buscarLugar(w);""")
change('pases/index.html',"destino:$('destino').value.trim()", "lugar:$('lugarExpedicion').value.trim(),destino:$('destino').value.trim()")
change('pases/index.html','>La Paz, Baja California Sur</div>', """>'+esc(p.lugar||'Baja California Sur')+'</div>""")

# Nunca ocultar el contenedor de React durante el arranque de la aplicación.
change('sicip-module-host.js',"""    return document.querySelector('main') ||
      document.querySelector('[role="main"]') ||
      document.querySelector('#root main') ||
      document.body;""","""    return document.querySelector('.sicip-shell-body > main') ||
      document.querySelector('#root main, #root [role="main"]');""")
change('sicip-module-host.js','  function restore() {',"""  var pending;
  function cancelPending() {
    if (pending) pending.disconnect();
    pending = null;
  }
  function restore() {
    cancelPending();""")
change('sicip-module-host.js',"""    if (!container || !node) return;
    restore();""","""    cancelPending();
    if (!node) return;
    if (!container) {
      var path = location.pathname + location.search;
      pending = new MutationObserver(function () {
        if (path !== location.pathname + location.search) return cancelPending();
        if (main()) mount(node, button);
      });
      pending.observe(document.documentElement, {childList:true,subtree:true});
      return;
    }
    restore();""")
