// Only the promotion projection crosses this boundary. Never return the shared
// source document, assignments, prospects, substitutes or individual retirees.
const SOURCE='https://firestore.googleapis.com/v1/projects/draft2026-af96b/databases/(default)/documents/app_data/current_state';
export function decodeDraft(v){if(v?.mapValue)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,decodeDraft(x)]));if(v?.arrayValue)return (v.arrayValue.values||[]).map(decodeDraft);for(const k of ['stringValue','integerValue','doubleValue','booleanValue','timestampValue'])if(k in (v||{}))return k==='integerValue'?Number(v[k]):v[k];return null;}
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
  salaryConfig:Object.fromEntries(salaryKeys.map(k=>[k,number(data.salaryConfig[k])])),
  contacts:arr(data.contacts).map(c=>project(c,['id','name','phone','email'])),
  appSettings:{draftYear:text(data.appSettings?.draftYear)||'2026'},
  videoUrls:arr(data.videoUrls).map(link).filter(Boolean),
  // Existing public UI needs only totals by specialty, never identities.
  jubilables:arr(data.jubilables).map(j=>({specialty:text(j?.specialty)})),
  zoneSubstitutes:arr(data.zoneSubstitutes).map(z=>({specialty:text(z?.specialty),zone:text(z?.zone),count:Math.max(0,number(z?.count))}))
 };
}
export async function draftPublicResponse(request,fetcher=fetch){
 const headers={'Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'};
 if(request.method!=='GET')return new Response(JSON.stringify({error:'Sólo consulta pública.'}),{status:405,headers:{...headers,Allow:'GET'}});
 try{
  const r=await fetcher(SOURCE,{signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});
  if(!r.ok)throw Error('Fuente no disponible');const document=await r.json();
  const data=decodeDraft({mapValue:{fields:document.fields}});
  return new Response(JSON.stringify(publicDraft(data,document.updateTime||null)),{headers});
 }catch{return new Response(JSON.stringify({error:'No se pudieron consultar las plazas vigentes. Intenta de nuevo en unos momentos.'}),{status:503,headers});}
}
