import {displayName} from './domain.mjs';
export const REGLAS_JUBILACION={titulo:'Proyección de jubilación por años de servicio',rjp:{mujeres:27,hombres:28,corte_ingreso:'2005-10-15',referencia:'CCT 2025–2027, Régimen de Jubilaciones y Pensiones, artículo 20, página 422.'},posterior:{mujeres:34,hombres:35,edad_minima:60,referencia:'Convenio adicional para trabajadores de base de nuevo ingreso, cláusulas 3 y 5, página 547. Los ingresos de nueva generación/AFORE tienen un régimen diferente (CCT, cláusula 157, página 79).'},nota:'Proyección con la antigüedad reconocida del corte vigente. Alcanzar el mínimo de años no sustituye la validación del régimen y del derecho por Retiro Laboral. No se convierte una plaza ocupada en vacante por esta proyección.'};
const n=v=>v===null||v===undefined||v===''?null:Number(v);
export function evaluarJubilacion(persona,ant){
 const code=String(persona.sexo??'').trim().toUpperCase(),curp=String(persona.curp||'').trim().toUpperCase(),fromCode=({1:'H',2:'M',H:'H',M:'M'})[code],fromCurp=/^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/.test(curp)?curp[10]:null;
 if(fromCode&&fromCurp&&fromCode!==fromCurp)return {estado:'PENDIENTE_DATOS',motivo:'Sexo y CURP no coinciden.'};
 const sexo=fromCode||fromCurp;if(!sexo)return {estado:'PENDIENTE_DATOS',motivo:'Falta sexo confirmado.'};
 const ingreso=String(persona.fecha_ingreso||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(ingreso)||!Number.isFinite(Date.parse(ingreso)))return {estado:'PENDIENTE_DATOS',motivo:'Falta fecha de ingreso válida.'};
 const years=n(ant?.anios),q=n(ant?.quincenas),days=n(ant?.dias),total=n(ant?.total_dias);
 if([years,q,days,total].some(v=>!Number.isInteger(v)||v<0)||q>=24||days>=15||total!==years*360+q*15+days)return {estado:'PENDIENTE_DATOS',motivo:'Falta antigüedad reconocida consistente en este corte.'};
 if(ingreso>'2005-10-15')return {estado:'OTRO_REGIMEN',motivo:'Ingreso posterior al 15/10/2005: confirmar convenio/régimen y edad. No se aplica 27/28.',sexo,minimo_referencia:sexo==='M'?34:35};
 const minimo=sexo==='M'?27:28,faltan=Math.max(0,minimo*360-total);
 return {estado:faltan===0?'ALCANZA_MINIMO':faltan<=3*360?'PROXIMOS_3_ANIOS':'FUERA_VENTANA',sexo,minimo_anios:minimo,faltan_dias_convencionales:faltan,faltan_anios:Math.floor(faltan/360),faltan_quincenas:Math.floor(faltan%360/15),faltan_dias:faltan%15,regimen_estimado:'RJP previo al convenio 2005'};
}
export async function jubilablesDraft(env,cut,rows){
 const medicas=rows.map(r=>r.plaza);const people=(await env.DB.prepare(`SELECT p.matricula,json_extract(p.json,'$.nombre') nombre,json_extract(p.json,'$.fecha_ingreso') fecha_ingreso,json_extract(p.json,'$.privado.sexo') sexo,json_extract(p.json,'$.privado.curp') curp,a.json antiguedad,z.plaza FROM plazas z JOIN personas p ON p.corte=z.corte AND p.matricula=z.ocupante LEFT JOIN antiguedad a ON a.corte=p.corte AND a.matricula=p.matricula WHERE z.corte=? AND z.plaza IN(SELECT value FROM json_each(?)) ORDER BY p.matricula,z.plaza`).bind(cut.id,JSON.stringify(medicas)).all()).results;
 const byPlaza=new Map(rows.map(r=>[r.plaza,r])),byMat=new Map();
 for(const p of people){let worker=byMat.get(p.matricula);if(!worker){const ant=p.antiguedad?JSON.parse(p.antiguedad):null;worker={matricula:p.matricula,nombre:displayName(p.nombre),antiguedad:ant?{anios:ant.anios,quincenas:ant.quincenas,dias:ant.dias}:null,evaluacion:evaluarJubilacion(p,ant),adscripciones:[]};byMat.set(p.matricula,worker);}const r=byPlaza.get(p.plaza);if(r&&!worker.adscripciones.some(a=>a.medicalUnit===r.base.medicalUnit&&a.category===r.actual.category))worker.adscripciones.push({medicalUnit:r.base.medicalUnit,category:r.actual.category});}
 const records=[...byMat.values()],groups=new Map();const totals={ready:0,within3:0,pending:0,otherRegime:0,evaluated:records.length};
 for(const w of records){const state=w.evaluacion.estado,key=state==='ALCANZA_MINIMO'?'ready':state==='PROXIMOS_3_ANIOS'?'within3':state==='PENDIENTE_DATOS'?'pending':state==='OTRO_REGIMEN'?'otherRegime':null;if(key)totals[key]++;for(const a of w.adscripciones){const id=JSON.stringify(a);if(!groups.has(id))groups.set(id,{...a,ready:0,within3:0,pending:0,otherRegime:0,evaluated:0});const g=groups.get(id);g.evaluated++;if(key)g[key]++;}}
 return {publico:{quincena:cut.quincena,reglas:REGLAS_JUBILACION,totals,groups:[...groups.values()].sort((a,b)=>a.medicalUnit.localeCompare(b.medicalUnit))},records};
}
