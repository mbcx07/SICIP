import normativa from './personal-normativa.json' with {type:'json'};
const str=v=>String(v??'').trim(),norm=v=>str(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').toUpperCase();
export const plazaKey=v=>/^\d{1,15}$/.test(str(v))?str(v).replace(/^0+(?=\d)/,''):null;
export function especialidadPlaza(z,p={}){const value=str(p.specialty);return value&&!/especialidad por confirmar/i.test(value)?value:str(z.area_responsabilidad_nombre)||'Médico No Familiar · Especialidad por confirmar';}
export const DRAFT_FIELDS=['specialty','location','medicalUnit','shift','contractType','contractReason','endDate','isIndefinite','hidden'];
export const esMedica=z=>/^20360[12]\d{2}$/.test(str(z.puesto))||/^MEDICO (?:NO )?FAMILIAR(?: \d+)?$/.test(norm(z.categoria));
const familiar=z=>/^203602/.test(str(z.puesto))||/^MEDICO FAMILIAR(?: \d+)?$/.test(norm(z.categoria));
const ocupada=z=>z.ocupada===true||z.ocupada===1||!!str(z.ocupante_matricula)&&str(z.ocupante_matricula)!=='0';
const titular=z=>z.tiene_titular===true||z.tiene_titular===1||!!str(z.titular_matricula)&&str(z.titular_matricula)!=='0';
const mo=z=>str(z.marca_ocupacion_codigo).padStart(2,'0');
export function clasificarVacante(z){
 const code=mo(z),has=titular(z),known=normativa.marcas_ocupacion.find(x=>x.clave===code);
 if(!str(z.marca_ocupacion_codigo))return {tipo:'Por validar',criterio:'Falta la marca de ocupación.'};
 if(['00','20'].includes(code)&&!has)return {tipo:'Definitiva',criterio:'Marca de ocupación definitiva, sin titular.'};
 if(['00','20'].includes(code)&&has)return {tipo:'Por validar',criterio:'La marca definitiva conserva titular; requiere revisión.'};
 if(has)return {tipo:'No Definitiva',criterio:'La plaza conserva titular.'};
 if(['01','02','03','05','07','09','11','21','71','73','75','77','90','98','99'].includes(code))return {tipo:'No Definitiva',criterio:'Marca de ocupación no definitiva: '+(known?.descripcion||code)};
 return {tipo:'Por validar',criterio:'Marca de ocupación '+code+' sin clasificación confirmada.'};
}
const localidad=v=>({'LA PAZ':'La Paz','CD. CONST.':'Ciudad Constitución','CD CONST':'Ciudad Constitución','GRO NGO.':'Guerrero Negro','SN JOSE CABO':'San José del Cabo','CABO SN LUCAS':'Cabo San Lucas','LORETO':'Loreto','STA ROSALIA':'Santa Rosalía','ISLA CEDROS':'Isla de Cedros'}[norm(v)]||str(v));
export function enlazarPlazas(plazas,catalogos,legacy=[],ajustes=[]){
 const ads=new Map(catalogos.filter(c=>c.tipo==='adscripcion').map(c=>[str(c.datos?.ADSCRIP||c.clave?.replace(/^adscripcion:/,'')),c.datos]));
 const promos=new Map();for(const p of legacy){const key=plazaKey(p.id);if(key)promos.set(key,p);}
 const edits=new Map(ajustes.map(r=>[plazaKey(r.plaza),r]));const found=new Map();
 for(const z of plazas){const id=plazaKey(z.plaza_id);if(!id||!esMedica(z))continue;
  if(found.has(id))throw Error('Plaza repetida en el corte activo.');
  const a=ads.get(str(z.departamento)),root=ads.get(str(z.departamento).slice(0,6)+'0000'),p=promos.get(id)||{},classification=clasificarVacante(z),isFamily=familiar(z),tipo=isFamily?'Médico Familiar':'Médico No Familiar';
  const unit=str(root?.['DESCRIPCION ADSCRIPCION']||a?.['Pertenece a Jefatura o Coord']||z.departamento_nombre),restriccion=!!str(z.restriccion_origen);
  const base={id,specialty:isFamily?'Medicina Familiar':especialidadPlaza(z,p),location:str(p.location)||localidad(root?.Localidad||a?.Localidad||z.localidad),medicalUnit:str(p.medicalUnit)||unit,shift:str(p.shift)||({'1':'Matutino','2':'Vespertino','3':'Nocturno','4':'Móvil','5':'Jornada Acumulada'}[str(z.turno_codigo)]||'Turno por confirmar'),contractType:['Definitiva','No Definitiva'].includes(p.contractType)&&(!titular(z)||p.contractType==='No Definitiva')?p.contractType:classification.tipo,contractReason:classification.tipo==='No Definitiva'?'Cobertura no definitiva; condiciones sujetas a confirmación.':'',endDate:'',isIndefinite:false,hidden:false};
  // An edit survives a new cut only while its corresponding source fact is unchanged.
  const anchors={specialty:[tipo,base.specialty],location:[z.departamento,base.location],medicalUnit:[z.departamento,base.medicalUnit],shift:[z.turno_codigo,base.shift],contractType:[mo(z),titular(z),z.tipo_plaza_codigo,z.tipo_contratacion_codigo,base.contractType],contractReason:[classification.tipo,p.contractReason||''],endDate:[z.fecha_termino,p.endDate||''],isIndefinite:[z.fecha_termino,p.isIndefinite===true],hidden:[]};
  // Promotion text supplements the roster; it never decides vacancy or definitive status.
  if(base.contractType==='No Definitiva'){base.contractReason=str(p.contractReason)||base.contractReason;base.endDate=/^\d{4}-\d{2}-\d{2}$/.test(str(p.endDate))?p.endDate:'';base.isIndefinite=p.isIndefinite===true;}
  const edit=edits.get(id),saved=edit?(typeof edit.json==='string'?JSON.parse(edit.json):edit.json):{},conflictos=[],effective={...base};
  for(const k of DRAFT_FIELDS)if(Object.hasOwn(saved?.fields||{},k)){if(JSON.stringify(saved.anchors?.[k])===JSON.stringify(anchors[k]))effective[k]=saved.fields[k];else conflictos.push(k);}
  const eligible=!ocupada(z)&&!restriccion&&p.status!=='ASSIGNED';
  found.set(id,{plaza:id,base,anchors,actual:{...effective,status:'AVAILABLE',category:tipo,service:str(z.servicio),departmentCode:str(z.departamento),department:str(z.departamento_nombre),adscription:unit,promotionUnit:str(p.medicalUnit)},version:edit?.version||0,conflictos,elegible:eligible,ocupada:ocupada(z),restringida:restriccion,mo:mo(z),tiene_titular:titular(z),criterio:classification.criterio,editado:!!edit});
 }
 return [...found.values()].sort((a,b)=>Number(a.plaza)-Number(b.plaza));
}
export function plazasPublicas(rows){return rows.filter(r=>r.elegible&&!r.actual.hidden).map(r=>{const {hidden,...safe}=r.actual;return safe;});}
