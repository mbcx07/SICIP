import {contadoresVacantes} from './draft-contadores.mjs';
import {jubilablesDraft} from './draft-jubilables.mjs';
import {suplentesDraft} from './draft-suplentes.mjs';
import {datosDraft} from './draft-data.mjs';
export {decodeDraft} from './draft-data.mjs';
import {plazasPublicas} from './draft-plazas.mjs';
// Only the promotion projection crosses this boundary. Never return the shared
// source document, assignments, prospects, substitutes or individual retirees.

const text=v=>typeof v==='string'?v.slice(0,4000):'',arr=v=>Array.isArray(v)?v:[];
const project=(v,keys)=>Object.fromEntries(keys.map(k=>[k,text(v?.[k])]));
const link=v=>{try{const u=new URL(text(v));return u.protocol==='https:'?u.href:'';}catch{return '';}};
const number=v=>Number.isFinite(Number(v))?Number(v):0;
const salaryKeys='baseSalary rentHelpB concept15 isolatedZone rentHelpA stimuli groceryHelp integralAttention medicalBooks deductions annualChristmasBonus annualSavingsFund annualCultureHelp annualVacationPremium'.split(' ');
export function publicDraft(data,updated=null){
 if(!Array.isArray(data?.positions)||!data?.salaryConfig)throw Error('Fuente de promoción incompleta');
 return {
  updated,
  positions:arr(data.positions).filter(p=>p&&p.status==='AVAILABLE').map(p=>({...project(p,['id','specialty','location','medicalUnit','shift','contractType','contractReason','endDate']),status:'AVAILABLE',isIndefinite:p.isIndefinite===true})),
  locations:arr(data.locations).map(l=>({...project(l,['id','name','description']),imageUrl:link(l?.imageUrl),tourismUrl:link(l?.tourismUrl)})),
  units:arr(data.units).map(u=>({...project(u,['id','name','location','zone','level']),beds:number(u?.beds),services:arr(u?.services).map(text),technology:arr(u?.technology).map(text)})),
  salaryConfig:{...Object.fromEntries(salaryKeys.map(k=>[k,number(data.salaryConfig[k])])),...(data.salaryConfig.otherHelp!=null?{otherHelp:number(data.salaryConfig.otherHelp)}:{})},
  contacts:arr(data.contacts).map(c=>project(c,['id','name','phone','email'])),
  appSettings:{draftYear:text(data.appSettings?.draftYear)||'2026'},
  videoUrls:arr(data.videoUrls).map(link).filter(Boolean),
  // Existing public UI needs only totals by specialty, never identities.
  jubilables:arr(data.jubilables).map(j=>({specialty:text(j?.specialty)})),
  zoneSubstitutes:arr(data.zoneSubstitutes).map(z=>({specialty:text(z?.specialty),zone:text(z?.zone),count:Math.max(0,number(z?.count))}))
 };
}
export async function draftPublicResponse(request,env,fetcher=fetch){
 const headers={'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'};
 if(request.method!=='GET')return new Response(JSON.stringify({error:'Sólo consulta pública.'}),{status:405,headers:{...headers,Allow:'GET'}});
 try{
  const {cut,source,rows}=await datosDraft(env,fetcher);
  const [retirement,substitutes]=await Promise.all([jubilablesDraft(env,cut,rows),suplentesDraft(env)]);
  const result=publicDraft(source.data,source.updated);result.retirement=retirement.publico;result.substituteSummary=substitutes;result.jubilables=[];result.zoneSubstitutes=substitutes.counts;
  result.positions=plazasPublicas(rows);result.vacancyCounts=contadoresVacantes(result.positions,source.data,substitutes.counts);result.roster={quincena:cut.quincena,updated:cut.created_at};
  return new Response(JSON.stringify(result),{headers});
 }catch{return new Response(JSON.stringify({error:'No se pudieron consultar las plazas vigentes. Intenta de nuevo en unos momentos.'}),{status:503,headers});}
}
