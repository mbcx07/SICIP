import {avisoSQL} from './notificaciones-core.mjs';
import {sinPasesPersonales,mensajeFelicitacion} from './aura-mensaje.mjs';
export {sinPasesPersonales,mensajeFelicitacion};
import {evaluarAura,fuentesAura} from './aura.mjs';
import {anteriorQuincena,rangoQuincena} from './inicio-domain.mjs';

// The cron runs independently of login. Use the local calendar, including weekends/holidays.
export function cierreFelicitacion(clock=Date.now()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mazatlan',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date(clock)).map(p=>[p.type,p.value]));
 if(!['01','16'].includes(parts.day)||Number(parts.hour)<9)return null;
 const day=parts.year+'-'+parts.month+'-'+parts.day,quincena=anteriorQuincena(day);
 return {quincena,...rangoQuincena(quincena)};
}
export async function felicitarQuincenaSinPases(env,{clock=()=>Date.now(),send=fetch,limit=2}={}){
 const cierre=cierreFelicitacion(clock());if(!cierre)return {generados:0,revisados:0};
 const prefix='FELICITACION_PASES:'+cierre.quincena+':',cursorKey='felicitacion_pases_cursor:'+cierre.quincena;
 const saved=await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(cursorKey).first(),cursor=saved?.value||'';
 // Workers enrolled before the previous fortnight closed; reads cover its entire date range.
 const rows=(await env.DB.prepare(`SELECT a.matricula,a.desde FROM aura_participantes a
 JOIN personas p ON p.matricula=a.matricula AND p.corte=(SELECT value FROM settings WHERE key='active')
 WHERE a.desde<=? AND a.matricula>? AND NOT EXISTS(SELECT 1 FROM notificaciones n WHERE n.event_key IN (?||a.matricula,'AURA:QUINCENA:'||a.matricula||':'||?))
 ORDER BY a.matricula LIMIT ?`).bind(cierre.fin,cursor,prefix,cierre.quincena,limit).all()).results;
 let generados=0;
 for(const row of rows){
  try{
   const parcial=row.desde>cierre.inicio;
   const datos=await fuentesAura(env,row.matricula,send,{soloPases:parcial});
   if(sinPasesPersonales(datos,cierre)){
    if(!parcial){
     const day=new Date(Date.parse(cierre.fin+'T00:00:00Z')+86400000).toISOString().slice(0,10);
     const avance=await evaluarAura(env,row.matricula,datos,day)
     generados+=avance?.notificado?1:0
     continue
    }
    const result=await avisoSQL(env,{key:prefix+row.matricula,matricula:row.matricula,...mensajeFelicitacion(cierre)}).run();generados+=result.meta.changes;
   }
  }catch{/* Revisit failed reads on the next cursor cycle, without blocking other workers. */}
 }
 await env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(cursorKey,rows.length?rows.at(-1).matricula:'').run();
 return {generados,revisados:rows.length};
}
