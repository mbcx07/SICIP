import {claveZona,claveEspecialidad} from './draft-contadores.mjs';
export const CAMPOS_DRAFT=['positions','substitutes','prospects','units','locations','specialties','jubilables','zoneSubstitutes','videoUrls','salaryConfig','appSettings','contacts'];
const entidades=new Set(['positions','substitutes','prospects','units','locations','jubilables','zoneSubstitutes','contacts']);
const key=(field,r)=>field==='positions'?String(r.id||'').trim().replace(/^0+(?=\d)/,''):field==='zoneSubstitutes'?(claveZona(r.zone)||String(r.zone||'').trim())+'|'+claveEspecialidad(r.specialty):field==='jubilables'?String(r.matricula||r.id||'').trim():String(r.id||'').trim();
export const iguales=(a,b)=>JSON.stringify(ordenar(a))===JSON.stringify(ordenar(b));
function ordenar(x){if(Array.isArray(x))return x.map(ordenar);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordenar(x[k])]));return x;}
export function normalizarCampo(field,value){
 if(!entidades.has(field))return value;
 if(!Array.isArray(value))throw Error('El catálogo '+field+' debe ser una lista.');const out=new Map();
 for(const r of value){if(!r||typeof r!=='object'||Array.isArray(r))throw Error('Registro inválido en '+field);const id=key(field,r);if(!id||id==='|')throw Error('Falta la identificación del registro.');
  if(out.has(id)&&!['zoneSubstitutes','jubilables'].includes(field))throw Error('Hay registros duplicados en '+field+': '+id);
  const prev=out.get(id);out.set(id,prev?{...prev,...r,id:prev.id||r.id}:r);
 }return [...out.values()];
}
function conflicto(field){const e=Error('Otro usuario cambió '+field+'. Recarga los datos antes de guardar.');e.status=409;throw e;}
// Merge only records/keys the operator changed; preserve concurrent disjoint work.
export function combinarCampo(field,base,next,live){
 if(iguales(base,next))return live;
 if(entidades.has(field)){
  const b=new Map(normalizarCampo(field,base||[]).map(r=>[key(field,r),r])),n=new Map(normalizarCampo(field,next||[]).map(r=>[key(field,r),r])),current=normalizarCampo(field,live||[]),l=new Map(current.map(r=>[key(field,r),r]));
  for(const id of new Set([...b.keys(),...n.keys()])){const old=b.get(id),desired=n.get(id),now=l.get(id);if(iguales(old,desired))continue;if(!iguales(now,old)&&!iguales(now,desired))conflicto(field);if(desired===undefined)l.delete(id);else l.set(id,desired);}
  return [...l.values()];
 }
 if(field==='specialties'){
  if(![base,next,live].every(x=>Array.isArray(x)))throw Error('Catálogo de especialidades inválido.');const removed=base.filter(x=>!next.includes(x)),added=next.filter(x=>!base.includes(x));return [...new Set([...live.filter(x=>!removed.includes(x)),...added])];
 }
 if(field==='videoUrls'){
  if(![base,next,live].every(x=>Array.isArray(x)))throw Error('Lista multimedia inválida.');const out=[...live];for(let i=0;i<Math.max(base.length,next.length);i++){if(iguales(base[i],next[i]))continue;if(!iguales(live[i],base[i])&&!iguales(live[i],next[i]))conflicto(field);out[i]=next[i]??'';}return out;
 }
 if(['salaryConfig','appSettings'].includes(field)){
  const out={...live};for(const k of new Set([...Object.keys(base||{}),...Object.keys(next||{})])){if(iguales(base?.[k],next?.[k]))continue;if(!iguales(live?.[k],base?.[k])&&!iguales(live?.[k],next?.[k]))conflicto(field);if(next?.[k]===undefined)delete out[k];else out[k]=next[k];}return out;
 }
 throw Error('Campo no editable.');
}
export function validarEstadoDraft(state){
 for(const f of CAMPOS_DRAFT)if(entidades.has(f)){
  const rows=normalizarCampo(f,state[f]||[]);if(rows.length>10000)throw Error('El catálogo excede el tamaño permitido.');for(const r of rows){
   if(f==='positions'&&(!/^\d{1,15}$/.test(String(r.id))||!['AVAILABLE','ASSIGNED'].includes(r.status)))throw Error('Revisa el número y estado de la plaza.');
   if(f==='zoneSubstitutes'&&(!Number.isInteger(Number(r.count))||Number(r.count)<0||!r.specialty||!r.zone))throw Error('La cantidad por zona debe ser un entero no negativo.');
   if(f==='jubilables'&&(!r.matricula||!r.specialty||!r.hospital||!Number.isFinite(Number(r.antiquity))||Number(r.antiquity)<0))throw Error('Completa matrícula, especialidad, hospital y antigüedad del jubilable.');
   if(f==='contacts'&&(!r.name||r.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)))throw Error('Revisa el nombre y correo del contacto.');
  }
 }
 for(const v of Object.values(state.salaryConfig||{}))if(!Number.isFinite(Number(v)))throw Error('Los importes del tabulador deben ser números válidos.');
 if(!Array.isArray(state.videoUrls)||state.videoUrls.length>30||state.videoUrls.some(v=>typeof v!=='string'||v&&!/^https:\/\//i.test(v)))throw Error('Usa enlaces HTTPS válidos para multimedia.');
 // Deleting a referenced catalog entry requires correcting references in the same save.
 const unitNames=new Set((state.units||[]).map(u=>u.name)),specialties=new Set(state.specialties||[]);
 if(!Array.isArray(state.specialties)||state.specialties.some(x=>typeof x!=='string'||!x.trim()))throw Error('Especialidades inválidas.');
 return true;
}
