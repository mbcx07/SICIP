// Public totals share the original Gestión catalogs. Never return identities.
export const claveTexto=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const aliases={PEDIATRIAMEDICA:'PEDIATRIA',MEDICINADEURGENCIAS:'URGENCIAS',IMAGENOLOGIADIAGNOSTICOYTERAPEUTICA:'RADIODIAGNOSTICO',IMAGENOLOGIADIAGNOSTICAYTERAPEUTICA:'RADIODIAGNOSTICO',ONCOLOGIAQUIRURGICA:'CIRUGIAONCOLOGICA',OTORRINOLARINGOLOGIAYCIRUGIADECABEZAYCUELLO:'OTORRINOLARINGOLOGIA',ANATOMIAPATOLOGICAYLABDECITEXFOL:'ANATOMIAPATOLOGICA',MEDICINAFAMILIARCONSMEDICO:'MEDICINAFAMILIAR'};
export const claveEspecialidad=v=>{const k=claveTexto(v);return aliases[k]||k;};
export function claveZona(v){const k=claveTexto(v).replace(/^ZONA/,'');return ({1:'1',GUERRERONEGRO:'1',2:'2',CONSTITUCION:'2',CDCONSTITUCION:'2',CIUDADCONSTITUCION:'2',3:'3',LAPAZ:'3',4:'4',LOSCABOS:'4',CABOSANLUCAS:'4',SANJOSEDELCABO:'4'})[k]||null;}
function claveUnidad(name){const k=claveTexto(name),num=k.match(/\d+/)?.[0];return num?(k.startsWith('UMF')||k.startsWith('UNIDADDEMEDICINAFAMILIAR')?'UMF':'HOSP')+Number(num):null;}
export function resolverUnidad(position,units=[]){
 const names=[position.promotionUnit,position.medicalUnit,position.hospital].filter(Boolean).map(claveTexto);let unit=units.find(u=>names.includes(claveTexto(u.name)));if(unit)return unit;
 const dept=String(position.departmentCode||''),code=dept.match(/^\d{2}(HD|HE|HF|UA)(\d{2})/),key=code?(code[1]==='UA'?'UMF':'HOSP')+Number(code[2]):claveUnidad(position.medicalUnit||position.hospital);
 const matches=key?units.filter(u=>claveUnidad(u.name)===key):[];return matches.length===1?matches[0]:null;
}
export function zonaVacante(position,units){const unit=resolverUnidad(position,units);return claveZona(unit?.zone)||claveZona(position.zone)||claveZona(position.location);}
const scope=(zone,specialty)=>zone+'|'+claveEspecialidad(specialty);
export function normalizarCantidadesZona(rows=[]){
 const latest=new Map();for(const r of rows){const z=claveZona(r.zone||r.zona),s=claveEspecialidad(r.specialty||r.especialidad),n=Number(r.count);if(!z||!s||r.count===null||r.count===undefined||r.count===''||!Number.isInteger(n)||n<0||r.tc&&String(r.tc).padStart(2,'0')!=='08')continue;latest.set(scope(z,s),{...r,zoneCode:z,specialtyKey:s,count:n});}return [...latest.values()];
}
export function contadoresVacantes(positions,source,fallback08=[]){
 const units=Array.isArray(source.units)?source.units:[],jubi=new Map(),totals=new Map();
 for(const r of Array.isArray(source.jubilables)?source.jubilables:[]){const id=String(r.matricula||r.id||'').trim();if(id)jubi.set(id,r);}
 for(const r of jubi.values()){const z=zonaVacante({hospital:r.hospital,medicalUnit:r.hospital},units),s=claveEspecialidad(r.specialty);if(z&&s)totals.set(scope(z,s),(totals.get(scope(z,s))||0)+1);}
 const suplentes=new Map(normalizarCantidadesZona(Array.isArray(source.zoneSubstitutes)?source.zoneSubstitutes:fallback08).map(r=>[scope(r.zoneCode,r.specialtyKey),r.count]));
 return Object.fromEntries(positions.map(p=>{const zone=zonaVacante(p,units),spec=claveEspecialidad(p.specialty),known=zone&&spec&&!spec.includes('PORCONFIRMAR');return [p.id,{jubilables:known?(totals.get(scope(zone,spec))||0):null,suplentes:known?(suplentes.get(scope(zone,spec))||0):null}];}));
}
