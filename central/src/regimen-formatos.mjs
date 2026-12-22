// TC de la plaza, no TP, nivel salarial ni permisos de la cuenta.
export function regimenTC(tc){
 const code=String(tc??'').trim()
 if(/^0{1,2}$/.test(code))return 'ESTATUTO'
 return /^(?:0?[1-35789])$/.test(code)?'CCT':null
}
export const paresFormato={
 pase:['038','083'],omision:['041','084'],licencia:['036','037'],
 vacaciones:['064','066'],horario:['079','102']
}
export function formatoPara(tramite,regimen){
 if(!paresFormato[tramite]||!['CCT','ESTATUTO'].includes(regimen))return null
 return '1A74-009-'+paresFormato[tramite][Number(regimen==='ESTATUTO')]
}
export async function datosRegimen(db,matricula,corte){
 const filas=(await db(`SELECT p.tc,json_extract(p.json,'$.tipo_contratacion_codigo') padron,
 json_extract(z.json,'$.tipo_contratacion_codigo') plaza,json_extract(z.json,'$.turno_codigo') turno
 FROM personas p LEFT JOIN plazas z ON p.corte=z.corte AND z.ocupante=p.matricula
 WHERE p.matricula=? AND p.corte=coalesce(nullif(?,''),(SELECT value FROM settings WHERE key='active'))`,matricula,corte||'').all()).results
 const tipos=new Set(filas.map(f=>regimenTC(String(f.plaza??'').trim()||f.tc||f.padron)))
 const regimen=tipos.size===1?[...tipos][0]:null
 const turno=filas.length===1?String(filas[0].turno||''):''
 return {regimen,turno:({'1':'Matutino','2':'Vespertino','3':'Nocturno','5':'Jornada acumulada'})[Number(turno)]||turno}
}
