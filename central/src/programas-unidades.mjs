// Las etiquetas presupuestales cambian entre hojas. La adscripción identifica al destino.
export function adscripcionPrograma(nombre){
 const k=nombre.normalize('NFD').replace(/[^A-Za-z0-9]/g,'').toUpperCase()
 const num=/^(UMF|HGZMF|HGSZMF|HGSZ)NO(\d{1,2})(?:UMAA)?$/.exec(k)
 if(num)return '03'+({UMF:'UA',HGZMF:'HD',HGSZMF:'HF',HGSZ:'HE'})[num[1]]+num[2].padStart(2,'0')+'0000'
 return ({SUBDLAPAZ:'03SD010000',SUBDELEGACIONLP:'03SD010000',SUBDLOSCABOS:'03SD020000',SUBDELEGACIONCABOS:'03SD020000',TIENDAIMSS:'03TE010000',JEFATURAFINANZAS:'03DL036000',ALMACENDELEG:'03DL031493'})[k]||''
}
export async function nombresPrograma(env,run){
 const rows=(await run(env,`SELECT departamento,max(json_extract(json,'$.departamento_nombre')) nombre
 FROM plazas WHERE corte=(SELECT value FROM settings WHERE key='active')
 AND (substr(departamento,7)='0000' OR departamento IN ('03DL036000','03DL031493')) GROUP BY departamento`).all()).results
 const nombres=new Map(rows.map(r=>[r.departamento,r.nombre]))
 return nombre=>nombres.get(adscripcionPrograma(nombre)||nombre)||nombre
}
