export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=x=>x?new Date(x+'T12:00').toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric'}):'';
export const prefijoPropuesta='SCMCB-03/';
export function sufijoPropuesta(value){
 let s=String(value??'').trim();
 while(s.toUpperCase().startsWith(prefijoPropuesta))s=s.slice(prefijoPropuesta.length).trim();
 return s;
}
export function importeMensual(value){
 const raw=String(value??'').trim();
 if(!raw)return '';
 const match=raw.match(/^\$?\s*(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/);
 if(!match)return null;
 return match[1].replaceAll(',','').replace(/^0+(?=\d)/,'')+'.'+(match[2]||'').padEnd(2,'0');
}
export function pesosMensuales(value){
 const amount=importeMensual(value);
 if(!amount)return value??'';
 const [whole,cents]=amount.split('.');
 return '$'+whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+cents;
}
// Espacio libre debajo del logotipo, en las coordenadas originales del CB-14.
function qrPropuesta({uuid,version}){
 const codigo='CB-'+uuid.replaceAll('-','').toUpperCase()+'-'+version;
 if(typeof globalThis.qrcode!=='function')throw Error('No se cargó el generador de QR. Recarga la página antes de imprimir.');
 const qr=globalThis.qrcode(0,'M');
 qr.addData(codigo,'Alphanumeric');
 qr.make();
 const n=qr.getModuleCount();
 let path='';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))path+='M'+x+' '+y+'h1v1h-1z';
 return `<svg aria-label="QR de propuesta CB-14" data-qr-propuesta style="position:absolute;left:${100*24/657}%;top:${100*88/850}%;width:${100*53/657}%;height:${100*53/850}%" viewBox="-4 -4 ${n+8} ${n+8}" shape-rendering="crispEdges"><path fill="black" d="${path}"/></svg>`;
}
export function formato(d,t,registro){
 const propuesta=t==='CB14',w=propuesta?657:612,h=propuesta?850:792;
 const cells=[];
 function put(value,x,y,width,size=8,height=12,cover=false,regular=false){
  if(!value)return;
  cells.push(`<div style="left:${100*x/w}%;top:${100*(y-height/2)/h}%;width:${100*width/w}%;height:${100*height/h}%;font-size:${size*816/w}px;${regular?'font-weight:400;':''}${cover?'background:white;':''}"><span>${esc(value)}</span></div>`);
 }
 const mark=(v,x,y)=>v&&put('X',x,y,15,9);
 if(!propuesta){
  put(date(d.inicio),463,78,98,10);put(d.ooad,98,107,240,11);
  put('NOMBRAMIENTO '+d.tipo+'.',90,136,430,14,20,true);
  for(const [k,x,y] of [['nombre',110,166],['matricula',130,193],['puesto',158,282],['categoria',135,309],['plaza',255,336],['unidad',142,364]])put(d[k],x,y,558-x,11,22);
  put(d.firma,48,627,220,10,14);put(d.nombre,341,658,224,10,16);put(d.matricula,354,670,206,9);
 }else{
  if(registro)cells.push(qrPropuesta(registro));
  const [a,m,b]=d.inicio.split('-');
  // Reconstruir los trazos de la CB-14 antes de superponer los datos variables.
  cells.push(`<svg aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%" viewBox="0 0 657 850" preserveAspectRatio="none">
   <g fill="white">
    <rect x="355.6" y="105.5" width="279" height="38.6"/>
    <rect x="425.4" y="90.4" width="22" height="14.4"/>
    <rect x="448" y="235" width="186" height="34"/>
    <rect x="448" y="445" width="186" height="45"/>
   </g>
   <path d="M425.6 105V91.6H446.9V105 M450 247.5H632 M462 457.5H620" stroke="black" stroke-width=".8" fill="none"/>
   <text x="358" y="114" font-family="Arial,sans-serif" font-size="9" font-weight="bold">Motivo:</text>
  </svg>`);
  put('Nombre y Firma',451,472,180,7,12,false,true);
  put(prefijoPropuesta+sufijoPropuesta(d.numero),505,38,105);put(d.ooad,153,57,83);put(d.convocatoria,413,57,128);
  for(const [k,x,y] of [['PRIMERA',312,75],['SUBSECUENTE',428,75],['HORIZONTAL',596,75],['NOMINACIÓN INTERINA',428,98],['ARTÍCULO 15',596,98]])mark(d.emision===k,x,y);
  put(d.oficio,206,137,135);put(d.motivo,358,129,275,8,24);
  put([d.lugar,date(d.fecha)].filter(Boolean).join(', ').toUpperCase(),134,176,310,9,18);
  put(d.unidad,123,217,321,8,17);mark(d.tipo==='INTERINO',176,244);mark(d.tipo==='DEFINITIVO',131,244);
  put(d.jefe,451,258,180,7.5,13);put(d.marca,224,244,73);put(d.marcaTexto,302,244,143);
  put(d.clave,22,266,103);put(d.categoria,128,266,181);put(pesosMensuales(d.sueldo),313,266,130);
  put(d.puesto,24,292,417,9,19);put(d.departamento,23,318,149);put(d.descripcion,178,318,266);
  put(d.plaza,22,344,72);put(d.area,97,344,76);put(d.descanso,178,344,110,8,12,true);
  mark(d.sexo==='Masculino',306,344);mark(d.sexo==='Femenino',389,344);
  put(d.turno,22,367,71);put(['','MATUTINO','VESPERTINO','NOCTURNO','MÓVIL','JORNADA ACUMULADA'][Number(d.turno)],98,367,121);
  put(d.claveHorario,225,367,63);put(d.horario,293,367,151);
  for(const [k,x,y,l] of [['anterior',22,411,85],['nombreAnterior',111,411,332],['baja',22,430,85],['motivoBaja',111,430,215],['fechaBaja',331,430,110],['titular',22,472,85],['nombreTitular',111,472,330],['bajaTitular',22,489,85],['motivoTitular',111,489,164],['fechaTitular',280,489,74],['lugarTitular',359,489,84],['matricula',22,550,85],['nombre',111,550,331],['rfc',478,542,153],['curp',498,563,134],['nss',518,583,113],['umf',505,607,125],['origen',23,577,196],['departamentoOrigen',225,577,106],['ip',335,577,108],['claveOrigen',23,630,101],['categoriaOrigen',129,630,209],['sueldoOrigen',344,630,99],['plazaOrigen',22,656,102],['especialidad',130,656,117],['especialidadNombre',252,656,191]])put(k==='sueldoOrigen'?pesosMensuales(d[k]):d[k],x,y,l,8,y===577?11:10);
  ['Confianza B','Definitiva','Interina','Base','Otra'].forEach((v,i)=>mark(d.procedencia===v||i===0&&['Definitiva','Interina'].includes(d.procedencia),[95,176,235,312,384][i],600));
  put(b,461,671,28);put(new Date(+a,+m-1,1).toLocaleString('es-MX',{month:'long'}).toUpperCase(),505,671,61);put(a,585,671,25);
  // Coordenadas sobre la plantilla CB-14 de 657 por 850. Las líneas se imprimen
  // incluso cuando el navegador omite los fondos de página.
  cells.push(`<svg aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%" viewBox="0 0 657 850" preserveAspectRatio="none">
   <rect x="23" y="744" width="419" height="62" fill="white"/>
   <rect x="449" y="682" width="184" height="52" fill="white"/>
   <path d="M446.94 302V376 M93 766H374 M458 706H624" fill="none" stroke="black" stroke-width=".75"/>
   <text x="459" y="692" font-family="Arial,sans-serif" font-weight="normal" font-size="7">El responsable de</text>
  </svg>`);
  put('TITULAR DEL ORGANO DE OPERACIÓN DESCONCENTRADA REGIONAL EN BAJA CALIFORNIA SUR',26,782,415,7.2,12);
  put(d.firma,26,797,415,8,16,false,true);
  put('JEFE DEL SERVICIO DE DESARROLLO DE PERSONAL',451,711,180,6.5,8,false,true);
  put(d.desarrollo,450,723,182,7.1,15,false,true);
  put(d.quincena,451,750,179,7,9);

 }
 return `<!doctype html><style>@page{size:letter;margin:0}body{margin:0}main{width:816px;height:1056px;position:relative;font:bold 10px Arial;color:black}img{width:100%;height:100%;display:block}main div{position:absolute;display:grid;place-items:center;text-align:center;overflow:hidden;line-height:1.04;overflow-wrap:anywhere;print-color-adjust:exact;-webkit-print-color-adjust:exact}span{max-width:100%}</style><main><img src="/sicip-central/confianza/${t.toLowerCase()}.png">${cells.join('')}</main>`;
}
// El CB-14 de Excel marca las celdas de captura con #CCFFCC.
// En la impresión sólo se conserva la tinta sobre esas celdas.
function fondoPropuesta(doc,img){
 const canvas=doc.createElement('canvas');
 canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
 const ctx=canvas.getContext('2d');
 ctx.drawImage(img,0,0);
 // Sólo la cabecera a la derecha del logotipo.
 const x=Math.floor(canvas.width*.2);
 const region=ctx.getImageData(x,0,canvas.width-x,Math.ceil(canvas.height*.18));
 const pixels=region.data;
 for(let i=0;i<pixels.length;i+=4){
  const g=pixels[i+1];
  if(g>pixels[i]&&pixels[i]===pixels[i+2]){
   pixels[i]=pixels[i+1]=pixels[i+2]=0;
   pixels[i+3]=255-g;
  }
 }
 ctx.putImageData(region,x,0);
 img.src=canvas.toDataURL('image/png');
}
export function ajustar(doc){
 for(const el of doc.querySelectorAll('main div')){
  let n=parseFloat(el.style.fontSize);
  while(n>5&&(el.scrollWidth>el.clientWidth||el.scrollHeight>el.clientHeight))el.style.fontSize=(n-=.25)+'px';
  if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)throw Error('Acorta el campo para que quepa en el formato: '+el.innerText.slice(0,35));
 }
 const img=doc.querySelector('main img');
 if(!img?.naturalWidth)throw Error('No se cargó la plantilla. Vuelve a abrirla.');
 if(img.getAttribute('src')==='/sicip-central/confianza/cb14.png')fondoPropuesta(doc,img);
}
