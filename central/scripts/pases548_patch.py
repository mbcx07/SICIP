from pathlib import Path
import sys
out=Path(sys.argv[1]);p=out/'pases/index.html';s=p.read_text();old='setTimeout(function(){window.print()},120)';assert old in s;s=s.replace(old,"document.getElementById('printArea').dataset.paseFolio=p.folioCorto||p.folio;document.getElementById('printArea').dataset.paseRevision=p.revision;setTimeout(async function(){try{await (await import('/sicip-central/pases-pdf-client.mjs')).generarPDFPase();}catch(e){alert('No se pudo generar el PDF: '+e.message);}},120)");p.write_text(s)

# Procedimiento 1A74-003-034, anexos 11 y 12. La impresión usa el corte del pase.
s=p.read_text()
for old,new in [
 ('<b>DELEGACIÓN</b>','<b>OOAD</b>'),
 ('CONSTANCIA<br>DE PASE',"""'+(st.formato==='1A74-009-083'?'<span style="display:block;font-size:9px;line-height:1.1">CONSTANCIA DE PASE PARA ESTATUTO DE TRABAJADORES DE CONFIANZA “A”</span>':'CONSTANCIA<br>DE PASE')+'"""),
 ("esc(p.nombre)+'</div></div><div class=\"p515Row two\">","esc(p.nombre)+(st.formato==='1A74-009-083'?' · Turno: '+esc(st.turno||'________'):'')+'</div></div><div class=\"p515Row two\">"),
 ('Clave 1A74-009-038',"""Clave '+esc(st.formato||'Verificar régimen')+'"""),
 ("esc(personal)+'<br><b>Responsable", "(st.formato==='1A74-009-083'?'':esc(personal))+'<br><b>Responsable"),
 ("<b>Jefe Inmediato</b>", "<b>'+(st.formato==='1A74-009-083'?'Certifica · Jefe del Servicio':'Jefe Inmediato')+'</b>"),
 ('<b>Responsable de los Servicios de Personal</b>',"""<b>'+(st.formato==='1A74-009-083'?'Jefe de la Dependencia':'Responsable de los Servicios de Personal')+'</b>"""),
]:
 assert old in s,old
 s=s.replace(old,new,1)
p.write_text(s)
