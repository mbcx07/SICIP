export function givenNames(value){const p=String(value||'').split('/').map(x=>x.trim());return p.length>=3?p.slice(2).join(' ').replace(/\s+/g,' ').trim():String(value||'').trim().split(/\s+/)[0]||'';}
export function displayName(value){const parts=String(value||'').split('/').map(s=>s.trim());return ((parts.length===3||parts.length===4)&&parts.every(Boolean)?[parts.slice(2).join(' '),parts[0],parts[1]].join(' '):parts.join(' ')).replace(/\s+/g,' ').trim();}
export const TC = Object.freeze({'00':'Estatuto de Confianza A','01':'Confianza','02':'Base','03':'Temporal','08':'Suplente'});
export const text = v => v == null ? '' : String(v).trim();
export const searchKey = v => text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\//g,' ').replace(/\s+/g,' ');
export const tcKey = v => /^\d+$/.test(text(v)) ? String(Number(v)).padStart(2,'0') : text(v);
// Position code and exact category text distinguish MF from MNF; unit/service names never classify.
export function categoriaMedica(row={}){
 const puesto=text(row.puesto||row.puesto_padron);
 if(/^203601[0-9]{2}$/.test(puesto))return 'MNF';
 if(/^203602[0-9]{2}$/.test(puesto))return 'MF';
 if(/^[0-9]{8}$/.test(puesto))return '';
 const categoria=searchKey(row.categoria||row.descripcion||row.categoria_padron);
 if(/^medico no familiar(?: [0-9]+)?$/.test(categoria))return 'MNF';
 if(/^medico familiar(?: [0-9]+)?$/.test(categoria))return 'MF';
 return '';
}
const nullable = v => ['', '0', '#N/A'].includes(text(v)) ? null : text(v);
const required = (value,msg) => {if(!value) throw Error(msg);};
const validKey = v => typeof v==='string' && /^[\p{L}\p{N}._:-]{1,120}$/u.test(v);
const aliases = {'nombre empleado ocupante':'Nombre del Empleado Ocupante','nombre empleado titular':'Nombre del Empleado Titular','restringida':'RESTRINGIDAS','clasificiacion':'Clasificación','numero de seguridad social':'NSS','nãºmero de seguridad social':'NSS'};
const canonicalHeaders=['Matricula','Nombre','Status','Cve Baja','Tipo de Contratacion','Puesto','Descripcion','Departamento','Descripcion1','Fecha Ingreso','Fecha de Baja','CURP.','RFC','NSS','Sexo','Banco','Forma de Pago','Clave de la Plaza','Nombre del Empleado Ocupante','Empleado ocupante','Titular de plz.','Nombre del Empleado Titular','Clave del Movimiento','Clave del Puesto','Marca de Ocupacion','Clasificación','RESTRINGIDAS','Pertenece a Jefatura o Coord','Localidad','AR','Descripción AR','Nombre del Servicio','Clave de Adscripcion IP','Clave de Adscripcion IP2','TC','TP','Turno','MO','Clave del Horario','Descripcion2','Fecha de Inicio','Fecha de Termino','Fecha de ocupacion','AÑOS','QNAS','DIAS','ADSCRIP','CLAVE CATEGORIA'];
const headerNames=Object.fromEntries(canonicalHeaders.map(h=>[searchKey(h),h]));
const normalizedAliases=Object.fromEntries(Object.entries(aliases).map(([k,v])=>[searchKey(k),v]));
const header = h => normalizedAliases[searchKey(h)] || headerNames[searchKey(h)] || text(h);
function records(rows,at=0){const h=rows[at].map((v,i)=>header(v)||'__'+(i+1));return rows.slice(at+1).filter(r=>r.some(v=>v!=null&&text(v))).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]??null])));}
function unique(rows,key,label){const seen=new Set();for(const r of rows){const id=text(r[key]);required(validKey(id),`Identificador inválido en ${label}`);required(!seen.has(id),`Clave duplicada en ${label}: ${id}`);seen.add(id);}return seen;}
function dateValue(v,XLSX){
 if(v==null||v===''||v===0)return null;
 if(v instanceof Date)return v.getFullYear()<=1900?null:`${v.getFullYear()}-${String(v.getMonth()+1).padStart(2,'0')}-${String(v.getDate()).padStart(2,'0')}`;
 if(typeof v==='number'){const d=XLSX.SSF.parse_date_code(v);return !d||d.y<=1900?null:`${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`;}
 return text(v)==='00:00:00'?null:text(v);
}
export function parseWorkbook(workbook,XLSX,quincena){
 required(/^\d{4}0(?:0[1-9]|1\d|2[0-4])$/.test(quincena),'La quincena debe tener formato YYYY0QQ, de 01 a 24.');
 const sheets=workbook.SheetNames.map(name=>({name,rows:XLSX.utils.sheet_to_json(workbook.Sheets[name],{header:1,raw:true,defval:null,blankrows:true})}));
 const find=(columns)=>{const a=sheets.filter(s=>s.rows[0]&&columns.every(k=>s.rows[0].map(header).includes(k)));required(a.length===1,'No se identifica una hoja única para: '+columns.join(', '));return a[0];};
 const m=find(['Matricula','Nombre','Status','Cve Baja']),p=find(['Clave de la Plaza','Empleado ocupante','Nombre del Empleado Ocupante']),f=find(['Clave de la Plaza','Clave del Movimiento','Clave del Puesto']);
 for(const s of [m,p,f]){const periods=s.name.match(/20\d{2}0\d{2}/g)||[];required(periods.every(x=>x===quincena),'La quincena no coincide con la hoja '+s.name);}
 const mr=records(m.rows),pr=records(p.rows),fr=records(f.rows);const mids=unique(mr,'Matricula','Matrículas');unique(pr,'Clave de la Plaza','Plazas');unique(fr,'Clave de la Plaza','Fechas Plazas');
 const plainRow=r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v instanceof Date?dateValue(v,XLSX):v]));
 const fmap=new Map(fr.map(r=>[text(r['Clave de la Plaza']),r])),warnings=[];
 const personas=mr.map(r=>({matricula:text(r.Matricula),nombre:text(r.Nombre),puesto_padron:text(r.Puesto),categoria_padron:text(r.Descripcion),departamento_padron:text(r.Departamento),departamento_nombre_padron:text(r.Descripcion1),tipo_contratacion_codigo:text(r['Tipo de Contratacion']),tipo_contratacion_clave:tcKey(r['Tipo de Contratacion']),tipo_contratacion_nombre:TC[tcKey(r['Tipo de Contratacion'])]||'Sin clasificar',status_codigo:text(r.Status),baja_codigo:text(r['Cve Baja']),fecha_ingreso:dateValue(r['Fecha Ingreso'],XLSX),fecha_baja:dateValue(r['Fecha de Baja'],XLSX),privado:{curp:text(r['CURP.']),rfc:text(r.RFC),nss:text(r.NSS),banco:text(r.Banco),forma_pago:text(r['Forma de Pago']),sexo:text(r.Sexo)}}));
 const plazas=pr.map(r=>{
  const id=text(r['Clave de la Plaza']),d=fmap.get(id);required(d,'Falta Fechas Plazas para una clave de plaza.');const ocupante=nullable(r['Empleado ocupante']),titular=nullable(r['Titular de plz.']);
  required(!ocupante||mids.has(ocupante),'Hay un ocupante que no existe en Matrículas.');
  if(titular&&!mids.has(titular))warnings.push({tipo:'TITULAR_SIN_PADRON',plaza:id});
  if(titular!==nullable(d['Titular de plz.']))warnings.push({tipo:'TITULAR_DIFERENTE',plaza:id});
  if(text(r.Turno)!==text(d.Turno))warnings.push({tipo:'TURNO_DIFERENTE',plaza:id});
  const datos_origen=Object.fromEntries(Object.entries(plainRow(r)).filter(([k])=>!['curp','rfc','nss','sexo'].includes(searchKey(k).replace(/[^a-z]/g,''))));
  return {datos_origen,privado:{fechas:plainRow(d)},plaza_id:id,ocupante_matricula:ocupante,titular_matricula:titular,nombre_titular_origen:text(r['Nombre del Empleado Titular']),puesto:text(r.Puesto),categoria:text(r.Descripcion),clasificacion:text(r['Clasificación']),departamento:text(r.Departamento),departamento_nombre:text(r.Descripcion1),jefatura:text(r['Pertenece a Jefatura o Coord']),localidad:text(r.Localidad),servicio:text(r['Nombre del Servicio']),area_responsabilidad:text(r.AR),area_responsabilidad_nombre:text(r['Descripción AR']),adscripcion_ip:text(r['Clave de Adscripcion IP']),adscripcion_ip2:text(r['Clave de Adscripcion IP2']),tipo_plaza_codigo:text(r.TP),tipo_contratacion_codigo:text(r.TC),turno_codigo:text(r.Turno),horario_codigo:text(r['Clave del Horario']),horario:text(r.Descripcion2),marca_ocupacion_codigo:text(r.MO),restriccion_origen:text(r.RESTRINGIDAS),fecha_inicio:dateValue(r['Fecha de Inicio'],XLSX),fecha_termino:dateValue(r['Fecha de Termino'],XLSX),fecha_ocupacion:dateValue(r['Fecha de ocupacion'],XLSX),movimiento_codigo:text(d['Clave del Movimiento']),complemento_fechas:{titular:nullable(d['Titular de plz.']),turno:text(d.Turno)},situacion_ocupacion:ocupante?'CON_OCUPANTE':'SIN_OCUPANTE'};
 });
 const antiguedad=[],catalogos=[];
 for(const s of sheets){const name=searchKey(s.name);
  if(name.includes('antiguedad'))for(const r of s.rows.slice(1)){if(!nullable(r[0]))continue;const units=r.slice(6,14).map(v=>{required(v==null||typeof v==='number','Unidades de antigüedad no numéricas.');return Number(v||0);});const total=units.reduce((a,b)=>a+b,0),anios=Math.trunc(total/360),quincenas=Math.trunc((total-anios*360)/15),dias=Math.trunc(total-anios*360-quincenas*15);const mid=text(r[0]);if(!mids.has(mid))warnings.push({tipo:'ANTIGUEDAD_SIN_PADRON',matricula:mid});antiguedad.push({matricula:mid,concepto:text(r[5]),unidades_origen:units,total_dias:total,anios,quincenas,dias,en_padron:mids.has(mid)});}
  if(name==='clasificacion')for(const r of records(s.rows))if(nullable(r['CLAVE CATEGORIA']))catalogos.push({clave:'categoria:'+text(r['CLAVE CATEGORIA']),tipo:'categoria',datos:r});
  if(name==='adscripcion'){const seen=new Set();for(const r of records(s.rows)){const k=nullable(r.ADSCRIP);if(!k)continue;if(seen.has(k)){warnings.push({tipo:'ADSCRIPCION_DUPLICADA',clave:k});continue;}seen.add(k);catalogos.push({clave:'adscripcion:'+k,tipo:'adscripcion',datos:r});}}
  if(name==='area de resp')for(const [block,ci,di]of [['principal',0,1],['secundario',4,5],['normativo',6,8]])for(const r of s.rows.slice(1)){if(nullable(r[ci]))catalogos.push({clave:`ar:${block}:${text(r[ci])}`,tipo:'ar_'+block,datos:{codigo:text(r[ci]),descripcion:text(r[di]),area_normativa:block==='principal'?text(r[2]):null,fila_origen:r.map(v=>v instanceof Date?dateValue(v,XLSX):v)}});}
  if(name==='restringidas')for(const r of records(s.rows,1)){if(nullable(r.Plaza))catalogos.push({clave:'restriccion:'+text(r.Plaza),tipo:'restriccion',datos:r});}
  if(name.startsWith('cat_conv'))for(const r of s.rows.slice(9)){if(!nullable(r[0])||text(r[0])!=='IMSSR')continue;const id=(text(r[11])||r.slice(1,6).map(text).join('')).replace(/\s/g,'');if(id)catalogos.push({clave:'conversion:'+id,tipo:'conversion',datos:{codigo:id,codigo_origen:text(r[11]),unidad:text(r[9]),componentes:r.slice(1,6).map(text),fila_origen:r.map(v=>v instanceof Date?dateValue(v,XLSX):v)}});}
 }
 unique(antiguedad,'matricula','Antigüedad');
 // Catalog reports may repeat the exact same entry on several pages.
 const byCatalog=new Map();for(const c of catalogos){const prev=byCatalog.get(c.clave);if(!prev){byCatalog.set(c.clave,c);continue;}const value=JSON.stringify(c.datos);if(value!==JSON.stringify(prev.datos)&&!(prev.alternativas||[]).some(x=>JSON.stringify(x)===value)){prev.alternativas=prev.alternativas||[];prev.alternativas.push(c.datos);warnings.push({tipo:'CATALOGO_CONFLICTIVO',clave:c.clave});}}
 const result={quincena,personas,plazas,antiguedad,catalogos:[...byCatalog.values()],warnings,source_sheets:{personas:m.name,plazas:p.name,fechas:f.name}};
 return {...result,counts:countsOf(result)};
}
export function countsOf(s){return {personas:s.personas.length,plazas:s.plazas.length,antiguedad:s.antiguedad.length,catalogos:s.catalogos.length,ocupadas:s.plazas.filter(p=>p.ocupante_matricula).length,sin_ocupante:s.plazas.filter(p=>!p.ocupante_matricula).length};}
export function validateRows(dataset,rows){
 required(Array.isArray(rows)&&rows.length>0&&rows.length<=500,'Lote vacío o demasiado grande.');const ids=new Set();
 for(const r of rows){required(r&&typeof r==='object'&&!Array.isArray(r),'Registro inválido.');const key=dataset==='plazas'?r.plaza_id:dataset==='catalogos'?r.clave:r.matricula;required(validKey(key),'Clave inválida.');required(!ids.has(key),'Clave repetida en el lote.');ids.add(key);
  if(dataset==='personas'){required(typeof r.nombre==='string'&&r.nombre.length>0&&r.nombre.length<=300,'Nombre inválido.');required(!['password','passwordHash','rol','permisos','activo'].some(k=>k in r),'La carga no puede modificar cuentas.');}
  if(dataset==='plazas')for(const key of ['ocupante_matricula','titular_matricula'])required(r[key]==null||validKey(r[key]),'Matrícula de plaza inválida.');
  required(JSON.stringify(r).length<=30000,'Registro demasiado grande.');
 }
}
export function legacyPerson(p,plazas,period){const z=p.nomina_origen==='MANDO_FEDERAL'?null:plazas.find(z=>z.ocupante_matricula===p.matricula);const tc=z?.tipo_contratacion_codigo||p.tipo_contratacion_codigo;return {...p, id:p.matricula,nombre_origen:p.nombre,nombre:displayName(p.nombre),puesto:z?.puesto||p.puesto_padron,descripcion:z?.categoria||p.categoria_padron,descripcion_puesto:z?.categoria||p.categoria_padron,categoria:z?.categoria||p.categoria_padron,departamento:z?.departamento||p.departamento_padron,departamentoNombre:z?.departamento_nombre||p.departamento_nombre_padron,descripcion_departamento:z?.departamento_nombre||p.departamento_nombre_padron,unidadNombre:z?.departamento_nombre||p.departamento_nombre_padron,tipo_contratacion:tc,tipoContrato:tc,tp:z?.tipo_plaza_codigo||'',plaza:z?.plaza_id||p.plaza_mando||'',clavePlaza:z?.plaza_id||p.plaza_mando||'',localidad:z?.localidad||'',area:z?.area_responsabilidad||'',servicio:z?.servicio||'',ocupa_plaza_en_corte:!!z,quincena:period,...(p.privado||{})};}
export function legacyPlaza(p,people,period){const person=people.find(r=>r.matricula===p.ocupante_matricula),titular=people.find(r=>r.matricula===p.titular_matricula);return {...(p.datos_origen||{}),...p,id:p.plaza_id,'Clave de la Plaza':p.plaza_id,'Empleado ocupante':p.ocupante_matricula||'0','Titular de plz.':p.titular_matricula||'0','Nombre del Empleado Ocupante':person?.nombre||'','Nombre Empleado Ocupante':person?.nombre||'','Nombre del Empleado Titular':titular?.nombre||p.nombre_titular_origen||'','Nombre Empleado Titular':titular?.nombre||p.nombre_titular_origen||'',Puesto:p.puesto,Descripcion:p.categoria,Clasificación:p.clasificacion,clasificiacion:p.clasificacion,Departamento:p.departamento,Descripcion1:p.departamento_nombre,'Pertenece a Jefatura o Coord':p.jefatura,'PERTENECE A JEFATURA O COORD':p.jefatura,Localidad:p.localidad,LOCALIDAD:p.localidad,'Nombre del Servicio':p.servicio,AR:p.area_responsabilidad,'Descripción AR':p.area_responsabilidad_nombre,'Descripcion AR':p.area_responsabilidad_nombre,TC:p.tipo_contratacion_codigo,TP:p.tipo_plaza_codigo,MO:p.marca_ocupacion_codigo,RESTRINGIDAS:p.restriccion_origen,RESTRINGIDA:p.restriccion_origen,Turno:p.turno_codigo,'Clave del Horario':p.horario_codigo,Descripcion2:p.horario,'Clave de Adscripcion IP':p.adscripcion_ip,'Clave de Adscripcion IP2':p.adscripcion_ip2,'Fecha de Inicio':p.fecha_inicio,'Fecha de Termino':p.fecha_termino,'Fecha de ocupacion':p.fecha_ocupacion,quincena:period};}
