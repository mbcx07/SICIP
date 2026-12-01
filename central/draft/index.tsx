import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import PublicMode from './components/PublicMode';
function App(){
 const [data,setData]=useState<any>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){setBusy(true);try{const r=await fetch('/api/public/draft-2026',{credentials:'omit',cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error);setData(d);setError('');}catch(e){setError(e instanceof Error?e.message:'No se pudo consultar el catálogo.');}finally{setBusy(false);}}
 useEffect(()=>{load();const timer=setInterval(()=>{if(!document.hidden)load();},60000);return()=>clearInterval(timer);},[]);
 return <><header className="draft-header"><a href="/draft-2026/" aria-label="Draft 2026 · Inicio"><strong>SICIP</strong><span>Draft {data?.appSettings?.draftYear||'2026'} · Médicos especialistas</span></a><a href="/login">Acceso a SICIP</a></header>{error?<div className="draft-message" role="alert"><p>{error}</p><button disabled={busy} onClick={load}>Volver a intentar</button>{data&&<p>El catálogo visible corresponde a la última consulta de esta sesión.</p>}</div>:null}{data?<PublicMode {...data}/>:!error?<p className="draft-message" role="status">Consultando plazas disponibles…</p>:null}</>;
}
createRoot(document.getElementById('root')!).render(<App/>);
