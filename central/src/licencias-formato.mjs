import {formatoPara} from './regimen-formatos.mjs'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const fecha=v=>String(v||'').split('-').reverse().join('/')
export function formatoLicencia(r,qr){
 const clave=formatoPara('licencia',r.regimen)
 if(!clave||r.tipo.includes('extracontractual'))return null
 const stat=r.regimen==='ESTATUTO',pago=r.tipo.includes('con goce')
 const opciones=stat?['Licencia sin sueldo','Permiso económico']:['Con sueldo','Sin sueldo de 1 a 3 días','Sin sueldo de 4 a 60 días','Sin sueldo de 61 a 365 días']
 const elegida=stat?Number(pago):pago?0:r.dias<=3?1:r.dias<=60?2:3
 const fila=(...campos)=>'<tr>'+campos.map(([label,value])=>`<td><small>${label}</small>${esc(value)}</td>`).join('')+'</tr>'
 return `<!doctype html><html lang="es"><meta charset="utf-8"><style>
 @page{size:letter portrait;margin:12mm}body{font:10pt Arial;margin:0;color:black;overflow-wrap:anywhere}table{border-collapse:collapse;width:100%;table-layout:fixed}td,th{border:1px solid;padding:5px;vertical-align:top}small{display:block;font-size:8pt;font-weight:bold;margin-bottom:3px}header{display:flex;align-items:center;justify-content:space-between;text-align:center}header svg{width:21mm;height:21mm}h1{font-size:12pt;max-width:125mm}footer{text-align:right;margin-top:5px}section{break-inside:avoid}.firma td{height:19mm;text-align:center;vertical-align:bottom;font-size:9pt}
 </style><header><img width="54" src="/imss-logo.svg"><div>INSTITUTO MEXICANO DEL SEGURO SOCIAL<br>DIRECCIÓN DE ADMINISTRACIÓN<h1>${stat?'SOLICITUD DE LICENCIA Y/O PERMISO ECONÓMICO PARA ESTATUTO DE TRABAJADORES DE CONFIANZA “A”':'SOLICITUD DE LICENCIA'}</h1></div>${qr}</header>
 <table>${fila(['OOAD','03 · Baja California Sur'],['Dependencia',r.adscripcion],['Lugar y fecha',(r.lugar||'Baja California Sur')+' · '+fecha(r.fecha)],['Folio',r.folio])}</table>
 <table><tr><th colspan="2">Responsable de los Servicios de Personal</th></tr>${opciones.map((x,i)=>(i%2?'':'<tr>')+'<td>['+(i===elegida?'X':' ')+'] '+x+'</td>'+(i%2?'</tr>':'')).join('')}</table>
 <table>${fila(['Nombre de la persona trabajadora',r.nombre],['Matrícula',r.matricula],['Turno',r.turno])}</table>
 <table>${fila([stat?'Puesto':'Categoría',r.categoria],['Adscripción',r.adscripcion])}</table>
 <table>${fila(['Inicio',fecha(r.inicio)],['Término',fecha(r.fin)],['Días',r.dias],['Prórroga',r.prorroga||'Sí [  ]   No [  ]'])}</table>
 <table>${fila(['Licencias anteriores · inicio y término',r.previas])}${fila(['Motivo',r.motivo])}${fila(['Comprobantes de la solicitud',r.comprobantes||'________________________________________'])}</table>
 <section><table><tr><th colspan="3">Exclusivo de los Servicios de Personal</th></tr>${fila(['Asistencia',''],['Adeudos',''],['Observaciones',''])}
 <tr class="firma"><td>${esc(r.nombre)}<br>Solicita · Nombre y firma</td><td>Certifica<br>Responsable de los Servicios de Personal</td><td>Autoriza<br>Jefe de la Dependencia</td></tr></table>
 <table>${fila(['Matrícula',r.matricula],['Función',''],['Actividad',''],['Fecha de movimiento',''])}
 ${fila(['Días por incluir',''],['Cifra de control',''],['Quincena de inclusión',''])}</table>
 <table><tr class="firma"><td>Responsable del reporte · Nombre y firma</td><td>Acuse de recibo</td></tr></table>
 <footer>Clave ${clave}</footer></section></html>`
}
