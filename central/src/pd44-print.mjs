import formats from './contratacion-formatos.json' with {type:'json'};
import {OPERACIONES,REPORTES} from './pd44-domain.mjs';
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=v=>String(v||'').slice(0,10).split('-').reverse().join('/');
import plantilla from './pd44-formato.mjs';
function original(r,qr){
 const d=r.payload,s=r.snapshot;
 const parts=Object.fromEntries(new Intl.DateTimeFormat('es-MX',{day:'2-digit',month:'2-digit',year:'2-digit',timeZone:'America/Mazatlan'}).formatToParts(new Date(r.created_at.length===10?r.created_at+'T12:00:00Z':r.created_at)).map(x=>[x.type,x.value]));
 const values={ADSCRIP:d.dependencia,DIA:parts.day,MES:parts.month,ANO:parts.year,FOLIO:r.folio,
  NOMBRE:(s.nombre_original||s.nombre).replaceAll('/',' '),MATRICULA:r.matricula,CATEGORIA:s.categoria,
  INCID:d.concepto,ANEXA:d.soporte,DEL:d.del,AL:d.al,MOTIVO:d.motivo,JEFEDEP:s.jefe,
  LEVANTA:d.levanta||r.creator,AUTORIZO:d.autorizo,ACTUALIZO:d.actualizo,OBS:d.observaciones};
 const html=plantilla.replace(/@([A-Z0-9_]+)@/g,(_,key)=>{
  if(key==='LOGO')return `<img src="${formats.CONTRATO.logo}" width="48" alt="IMSS">`;
  if(key==='QR')return `<aside>${qr}</aside>`;
  if(key.startsWith('R')){
   const [group,index,col]=key.slice(1).split('_'),name=Object.keys(REPORTES)[group];
   return e(d.reportes?.[name]?.[index]?.[REPORTES[name][col]]||(+col===0?r.matricula:+col===1&&+group!==1&&+index===0?d.concepto:''));
  }
  return e(values[key]);
 });
 return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(r.folio)} · 1A74-009-141</title>
 <style>@page{size:letter portrait;margin:8mm}body{margin:0;font:10pt Arial,sans-serif;text-align:center}
 .page{position:relative;margin:auto;width:625px;break-after:page}.page:last-child{break-after:auto}
 aside{position:absolute;top:0;right:-61px}aside img{width:58px;height:58px;image-rendering:pixelated}
 table{border-collapse:collapse;table-layout:fixed;width:625px}td{padding:0;overflow-wrap:anywhere;vertical-align:middle}
 .page .x75,.page .x83,.page .x88,.page .x66,.page .x65{font-size:8pt}
 .page .x143{font-size:6.3pt;vertical-align:middle}
 .page .x237{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}
 .page .x170{font-size:9pt;white-space:pre-wrap}
 .page .x73,.page .x145,.page .x162{vertical-align:middle}
 .page tr:first-child td:first-child{border-left:1px solid black;border-top:1px solid black}
 </style></head><body>${html}</body></html>`;
}
export function pd44HTML(r,{qr=''}={}){
 if(r.payload.original)return original(r,qr);
 const d=r.payload,s=r.snapshot,names=String(s.nombre_original||'').split('/'),legalName=names.length>=3?names.join(' '):s.nombre;
 const cell=(label,value,cls='')=>`<td class="${cls}"><small>${e(label)}</small><div>${e(value)}</div></td>`;
 const signatures=()=>`<table class="signs"><tr>${[['ELABORÓ REPORTE(S)',d.elaboro],['AUTORIZÓ JEFA O JEFE DE LA OFICINA',d.autorizo],['ACTUALIZÓ EN SIAP',d.actualizo]].map(([l,v])=>`<td><small>${l}</small><div>${e(v)}</div><span>Nombre y firma</span></td>`).join('')}</tr></table>`;
 const reports=(group,reverse=false)=>{const fields=REPORTES[group],rows=d.reportes?.[group]||[];return `<table class="reports"><thead><tr><th>${{fijos:'CONCEPTOS FIJOS',historicos:'HISTÓRICO DE ACUMULADOS',una_vez:'CONCEPTOS POR UNA VEZ'}[group]}</th>${Array.from({length:reverse?5:1},(_,i)=>`<th>${reverse?'REPORTE '+(i+1):''}</th>`).join('')}</tr></thead><tbody>${fields.map(f=>`<tr><td>${e(f)}</td>${Array.from({length:reverse?5:1},(_,i)=>`<td>${e(rows[i]?.[f]||'')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;};
 const title='SOLICITUD DE INCLUSIÓN, EXCLUSIÓN DE CONCEPTOS Y/O MODIFICACIÓN AL HISTÓRICO DE ACUMULADOS';
 return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(r.folio)} · 1A74-009-141</title><style>@page{size:letter portrait;margin:10mm}*{box-sizing:border-box}body{margin:0;font:7pt Arial;color:#000}.page{height:257mm;break-after:page;position:relative}.page:last-child{break-after:auto}table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{border:.2mm solid #000;padding:.5mm;overflow-wrap:anywhere;vertical-align:top}small{display:block;font-size:5.8pt;font-weight:normal}td div{min-height:3mm;padding-top:.5mm}h1{font-size:10pt;margin:0}header{border:.2mm solid;display:grid;grid-template-columns:22mm 1fr 21mm;align-items:center;min-height:20mm;padding:2mm;gap:2mm}header .logo{width:17mm;max-height:19mm;object-fit:contain}header small{margin-top:2mm}.qr{text-align:center;font-size:7pt}.qr img{display:block;width:10mm;height:10mm;margin:0 auto 1mm}.bar{text-align:center;border:.2mm solid;font-size:7pt;font-weight:bold;padding:1mm;background:#eee}.operation{height:6mm}.motive{min-height:20mm;white-space:pre-wrap}.workers td{height:18mm;text-align:center;vertical-align:bottom}.workers span,.signs span{display:block;border-top:.2mm solid;margin:5mm 3mm 0;padding-top:1mm;font-size:6pt}.triptych{display:grid;grid-template-columns:1fr 1fr 1fr}.reports{font-size:6pt}.reports th{font-size:6pt;background:#eee}.reports td{height:3.4mm;padding:.5mm}.reports td:first-child{width:30%}.signs td{height:20mm;text-align:center}.code{text-align:right;font-size:8pt;margin-top:1mm}.reverse .reports{margin-bottom:3mm}.reverse .reports td{height:4.3mm}.reverse .signs td{height:20mm}@media screen{body{max-width:196mm;margin:auto}.page{margin:5mm 0;outline:1px solid #ccc}}@media print{.page{margin:0}}</style></head><body><section class="page"><header><img class="logo" src="${formats.CONTRATO.logo}" alt="IMSS"><div><small>DIRECCIÓN DE ADMINISTRACIÓN</small><h1>${title}</h1><small>${e(/^OOAD\s/i.test(d.ooad)?d.ooad:'OOAD '+d.ooad)}</small></div><div class="qr">${qr}<strong>${e(r.folio)}</strong></div></header><table><tr>${cell('Nombre de la dependencia',d.dependencia)}${cell('Día / Mes / Año',date(r.created_at))}${cell('Folio',r.folio)}</tr></table><div class="bar">DATOS DE LA TRABAJADORA O EL TRABAJADOR</div><table><tr>${cell('Apellido paterno / Apellido materno / Nombre(s)',legalName)}${cell('Matrícula',r.matricula)}</tr><tr>${cell('Categoría',s.categoria)}${cell('Adscripción',s.adscripcion)}</tr></table><table><thead><tr><th>SOLICITUD DE (Marque con una “X”)</th><th>CONCEPTO(S) / REGISTRO(S)</th><th>INFORMACIÓN ADICIONAL</th></tr></thead><tbody>${Object.entries(OPERACIONES).map(([k,l],i)=>`<tr class="operation"><td>${d.operacion===k?'☒':'☐'} ${e(l)}</td><td>${d.operacion===k?e(d.concepto):''}</td><td><small>${['Quincena de incidencia APS','Quincena de proceso','Número de anexos','Periodo del','al'][i]}</small>${e([d.quincena_incidencia,d.quincena_proceso,d.anexos,date(d.del),date(d.al)][i])}</td></tr>`).join('')}</tbody></table><table><tr><td><small>MOTIVO</small><div class="motive">${e(d.motivo)}${d.fundamento?'\n'+e(d.fundamento):''}</div></td></tr></table><table class="workers"><tr><td><small>TRABAJADORA / TRABAJADOR</small>${e(s.nombre)}<span>Firma</span></td><td><small>JEFE DE LA DEPENDENCIA</small>${e(s.jefe)}<span>Nombre y firma</span></td></tr></table><div class="bar">DATOS DEL REPORTE PARA USO EXCLUSIVO DEL DEPARTAMENTO DE PERSONAL DEL OOAD</div><div class="triptych">${Object.keys(REPORTES).map(g=>reports(g)).join('')}</div><table><tr>${cell('QNA. DE PROCESO',d.quincena_proceso)}</tr></table>${signatures()}<div class="code">1A74-009-141</div></section><section class="page reverse">${Object.keys(REPORTES).map(g=>reports(g,true)).join('')}<table><tr>${cell('QUINCENA DE PROCESO',d.quincena_proceso)}${cell('OBSERVACIONES',d.observaciones)}</tr></table>${signatures()}<div class="code">1A74-009-141</div></section></body></html>`;
}
