import {formatoPara} from './regimen-formatos.mjs'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const fecha=v=>String(v||'').split('-').reverse().join('/')
export function formatoLicencia(r,qr){
 const clave=formatoPara('licencia',r.regimen)
 if(!clave||r.tipo.includes('extracontractual'))return null
 const stat=r.regimen==='ESTATUTO',pago=r.tipo.includes('con goce')
 const mark=x=>x?'☒':'☐',periodos=r.periodos||[]
 const opciones=stat?['Licencia sin sueldo','Permiso económico']:['Licencia con sueldo','Licencia sin sueldo de 1 a 3 días','Licencia sin sueldo de 4 a 60 días','Licencia sin sueldo de 61 a 365 días']
 const elegida=stat?Number(pago):pago?0:r.dias<=3?1:r.dias<=60?2:3
 const casillas=(ini,fin)=>[ini,fin].map(x=>Array.from({length:3},(_,i)=>'<td>'+esc(fecha(x).split('/')[i]||'')+'</td>').join('')).join('')
 const info=(et,v,n=1)=>`<td colspan="${n}"><small>${et}</small><b>${esc(v)}</b></td>`
 const grupos=stat?[
 ['909 SEGURO CRÉDITO INFONAVIT','943 ADEUDOS POR FALTANTES DE CAJA O INVENTARIOS','954 INFONAVIT'],
 ['915 APORTACIÓN VOLUNTARIA AFORE XXI','944 ADEUDOS PERSONAL POR LLAMADAS TELEFÓNICAS','970 FONACOT'],
 ['922 CRÉDITO DE TRABAJADORES','945 VIÁTICOS NO COMPROBADOS','990 CAJA DE AHORRO (PRÉSTAMO)'],
 ['942 ADEUDOS PERSONAL POR ACCIDENTES AUTOMOVILÍSTICOS','946 RESP. SOBRE INSTRUMENTOS DE TRABAJO','992 CAJA DE AHORRO (AHORRO)']
 ]:[['138 LIBROS Y PUB. COMISIÓN PARITARIA','160 RECUP. ANT. A CTA. SUELDOS (CLÁUSULA 97)'],['139 SEGUROS COMISIÓN PARITARIA','162 DESC. RESP. SOBRE INSTR. DE TRAB.'],['140 CENTROS VAC. COMISIÓN PARITARIA','166 CASAS COMERCIALES COMISIÓN PARIT.'],['141 VELATORIOS COMISIÓN PARITARIA','168 REC. POR VALE DE ROPA'],['142 RECUP. ADEUDOS PERS. ACCID. AUTO.','169 R. ADEUDOS PERS. VALE CTA. SUELDO PREST.'],['143 R. ADEUDOS PERS. FALT. CAJA O INV.'],['144 RECUP. ADEUDOS PERS. LLAMADAS TEL.'],['145 RECUP. VALE LÍNEA BLANCA O ELECTR.'],['148 SEGURO AUTOMÓVIL'],['156 DESC POR VIÁTICOS NO COMPROBADOS','NOMBRE Y FIRMA']]
 const anexos=[]
 for(let i=4;i<periodos.length;i+=30)anexos.push(`<section><h2>Licencias anteriores · ${esc(r.folio)}</h2>${esc(r.nombre)} · ${esc(r.matricula)}<table><tr><th>Inicio</th><th>Término</th><th>Modalidad</th></tr>${periodos.slice(i,i+30).map(x=>'<tr><td>'+esc(fecha(x.inicio))+'</td><td>'+esc(fecha(x.fin))+'</td><td>'+esc(x.tipo)+'</td></tr>').join('')}</table></section>`)
 return `<!doctype html><html lang="es"><meta charset="utf-8"><style>
 @page{size:letter portrait;margin:0}*{box-sizing:border-box}body{margin:0;color:#000;font:8pt Arial,sans-serif;overflow-wrap:anywhere}
 main,section{width:215.9mm;padding:9mm 10mm 6mm;text-align:center}section{break-before:page}section td{height:7mm}
 table{border-collapse:collapse;width:100%;table-layout:fixed;margin-top:-.25mm}td,th{border:.25mm solid;padding:.6mm;height:5mm;vertical-align:middle;font-weight:400}
 small{display:block;font-size:6.8pt}header{display:grid;grid-template-columns:16mm 1fr 68mm 21mm;align-items:center;gap:2mm;text-align:left;border:.25mm solid;padding:1mm 2mm;font-size:8pt}header img{width:15mm}header svg{width:20mm;height:20mm}h1{text-align:center;font-size:10pt}
 .op{font-size:8pt;text-align:left}.op span{display:inline-block;width:49%;padding:1.2mm}.op i{font:13pt DejaVu Sans;vertical-align:middle}
 .dates td{height:4.7mm;padding:.25mm}.debt td{height:${stat?10:4.9}mm;font-size:6.6pt;text-align:left;padding:.45mm}.debt th{font-size:7pt}
 .sign td{height:18mm;vertical-align:bottom;font-size:7pt}.sign b{display:block;margin:auto;border-bottom:.25mm solid;width:94%;min-height:4mm}
 .foot td{text-align:left;font-size:7pt;height:${stat?8:5.6}mm}.foot td[colspan]{text-align:center}footer{text-align:right;margin-top:1mm}
 </style><body><main><header><img src="/imss-logo.svg"><div>DIRECCIÓN DE ADMINISTRACIÓN<br>OOAD · Baja California Sur<br>Dependencia: ${esc(r.adscripcion)}</div><h1>SOLICITUD DE LICENCIA${stat?' Y/O PERMISO ECONÓMICO PARA ESTATUTO DE TRABAJADORES DE CONFIANZA “A”':''}</h1>${qr}</header>
 <table><tr>${info('México, (Lugar)',r.lugar,6)}${info('Folio',r.folio,3)}${['Día','Mes','Año'].map((x,i)=>info(x,fecha(r.fecha).split('/')[i])).join('')}</tr>
 <tr><td colspan="4" style="text-align:left">Responsable de los Servicios de Personal<br>Presente<br>Solicito a usted me conceda</td><td colspan="8" class="op">${opciones.map((x,i)=>'<span><i>'+mark(i===elegida)+'</i> '+x+'</span>').join('')}</td></tr>
 ${stat?'':'<tr><td colspan="12">POR EL PERIODO QUE MENCIONO Y PARA TAL EFECTO PROPORCIONO LOS SIGUIENTES DATOS:</td></tr>'}
 <tr>${r.partes?['Apellido paterno','Apellido materno','Nombre (s)'].map((x,i)=>info(x,r.partes[i],i===2?3:2)).join(''):info('Apellido paterno · Apellido materno · Nombre (s)',r.nombre,7)}${info('Matrícula',r.matricula,2)}${info('Turno',r.turno,3)}</tr>
 <tr>${info(stat?'Puesto':'Categoría',r.categoria,6)}${info('Adscripción',r.adscripcion,6)}</tr>
 <tr><td colspan="6">PERIODO QUE SE SOLICITA</td><td colspan="6">LICENCIAS ANTERIORES${anexos.length?' · Ver anexo':''}</td></tr>
 <tr>${'<td colspan="3">Inicio</td><td colspan="3">Término</td>'.repeat(2)}</tr>
 <tr>${'<td>Día</td><td>Mes</td><td>Año</td>'.repeat(4)}</tr>
 ${[0,1,2,3].map(i=>`<tr class="dates">${i===0?casillas(r.inicio,r.fin):i===1?'<td colspan="3" rowspan="3">Es prórroga<br>Sí '+mark(r.prorroga==='Sí')+'　 No '+mark(r.prorroga==='No')+'</td><td colspan="3" rowspan="3">Total de días<br><b>'+esc(r.dias)+'</b></td>':''}${!r.periodos&&i===0?'<td colspan="6">'+esc(r.previas)+'</td>':casillas(periodos[i]?.inicio,periodos[i]?.fin)}</tr>`).join('')}
 <tr><td colspan="12">LLÉNESE SI SE TRATA DE ${stat?'PERMISO ECONÓMICO':'LICENCIA CON GOCE DE SUELDO'}</td></tr>
 <tr><td colspan="12" style="text-align:left">Motivo: <b>${pago?esc(r.motivo):''}</b></td></tr><tr><td colspan="12" style="text-align:left">Comprobantes de la solicitud: ${pago?esc(r.comprobantes):''}</td></tr></table>
 <table class="debt">${stat?'':'<tr><th colspan="4">CONTROL DE ADEUDOS</th></tr><tr><td>130 RECUP. CRED. 159 HIPOTECARIO</td><td>133 GASTOS DE ESCRITURACIÓN</td><td>134 AUTOMÓVIL S.M.I.</td><td>136 PRÉSTAMO MEDIANO PLAZO</td></tr>'}</table>
 <table class="debt"><tr><th colspan="${stat?12:6}">ESTA LICENCIA SE AUTORIZA SI NO HAY ADEUDO EN LOS SIGUIENTES CONCEPTOS ${stat?'(marque con una X)':''}</th></tr>
 ${stat?'':'<tr>'+('<th colspan="2">CONCEPTOS</th><th>CERTIFICADO DE NO ADEUDO</th>').repeat(2)+'</tr>'}
 ${grupos.map((g,i)=>'<tr>'+g.map(x=>'<td colspan="'+(stat?3:2)+'">'+x+'</td><td></td>').join('')+(i===5&&!stat?'<td colspan="3" rowspan="4" style="text-align:center">CERTIFICACIÓN DE NO ADEUDO DE<br>CAJA DE AHORROS (PRÉSTAMO) CPTO. 190</td>':'')+'</tr>').join('')}</table>
 <table><tr class="sign">${['Trabajadora / Trabajador','Responsable de los Servicios de Personal','Jefe de la Dependencia'].map((x,i)=>'<td>'+['Solicita','Certificación de Adeudos','Autorización'][i]+'<b>'+(i?'':esc(r.nombre))+'</b>'+x+'<br>Nombre y firma</td>').join('')}</tr></table>
 <table class="foot">${stat?'<tr><td colspan="8">DEPARTAMENTO DE PERSONAL DEL OOAD</td></tr>':''}
 ${['FUNCIÓN','NÚMERO DE FOLIO','MATRÍCULA','MARCA DE BAJA','FECHA DE MOVIMIENTO',...(stat?['FECHA PROB. REANUDACIÓN']:['CLAVE DE PLANTILLA','FECHA PROB. REANUDACIÓN','CIFRA DE CONTROL'])].map((x,i)=>`<tr><td colspan="2">${x}</td><td colspan="2">${['1602',esc(r.folio),esc(r.matricula)][i]||''}</td>${i===0?'<td colspan="4" rowspan="4">OFICINA DE CONTROL DE FUERZA DE TRABAJO<br><br>ACUSE DE RECIBO</td>':i===4?'<td colspan="3" rowspan="'+(stat?1:3)+'">Responsable del reporte</td><td rowspan="'+(stat?2:4)+'">Qna. de proceso</td>':i===(stat?5:7)?'<td colspan="3">Nombre y firma</td>':''}</tr>`).join('')}</table>
 <footer>Clave: ${clave}</footer></main>${anexos.join('')}</body></html>`
}
