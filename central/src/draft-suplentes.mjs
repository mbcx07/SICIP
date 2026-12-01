export async function suplentesDraft(env){
 const source=await env.DB.prepare("SELECT f.id,f.titulo,f.fecha,f.conteos FROM draft_suplentes_fuentes f JOIN settings s ON s.key='draft_suplentes_activo' AND s.value=f.id").first();
 if(!source)return {disponible:false,zones:[],counts:[],nota:'No hay un listado de suplentes publicado.'};
 const groups=(await env.DB.prepare("SELECT zona_codigo,zona,especialidad_codigo,especialidad,COUNT(DISTINCT CASE WHEN tc='08' AND estado='A' THEN matricula END) count FROM draft_suplentes_registros WHERE fuente=? GROUP BY zona_codigo,zona,especialidad_codigo,especialidad ORDER BY CAST(zona_codigo AS INTEGER),especialidad").bind(source.id).all()).results;
 const zones=(await env.DB.prepare("SELECT zona_codigo code,zona name,COUNT(DISTINCT CASE WHEN tc='08' AND estado='A' THEN matricula END) total FROM draft_suplentes_registros WHERE fuente=? GROUP BY zona_codigo,zona ORDER BY CAST(zona_codigo AS INTEGER)").bind(source.id).all()).results;
 return {disponible:true,fecha:source.fecha,fuente:source.titulo,zones,counts:groups.map(r=>({zoneCode:r.zona_codigo,zone:r.zona,specialtyCode:r.especialidad_codigo,specialty:r.especialidad,count:r.count})),nota:'Sólo tipo de contratación 08, estatus activo en el listado. Tipo 02 con interina excluido. Cantidades informativas; no garantizan contratación ni representan una lista pública de aspirantes.'};
}
