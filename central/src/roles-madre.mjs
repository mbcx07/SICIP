// El calendario de origen es independiente del flujo de autorización VAC-06.
export async function rolesMadre(db,matricula){
 const {results}=await db(`SELECT inicio,fin,periodo,pago,rol,pagina FROM vacaciones_roles_madre
 WHERE carga=(SELECT value FROM settings WHERE key='roles_madre_2027') AND matricula=?
 ORDER BY inicio,fin DESC`,matricula).all()
 return results.map(r=>({...r,marca:r.periodo.slice(3,5),ausencia:!['07','08'].includes(r.periodo.slice(3,5))}))
}
export function agregarProgramacion(roles,registros,out,add){
 const reemplazadas=new Set()
 for(const r of registros){
  if(!['AUTORIZADA','CAPTURADA_SIAP','SUSTITUIDA'].includes(r.estado)||!['PROGRAMACION','DIFERIMIENTO'].includes(r.tipo))continue
  const plan=JSON.parse(r.plan)
  reemplazadas.add(plan.madre?.inicio||plan.inicio)
 }
 for(const r of roles){
  if(!r.ausencia||reemplazadas.has(r.inicio))continue
  const coincide=[...out.values()].some(x=>/vacaci|vac.?06/i.test(x.tipo)&&x.inicio===r.inicio&&x.fin===r.fin)
  if(!coincide)add('Vacaciones · Rol madre '+r.rol,r.inicio,r.fin,'PROGRAMADA')
 }
}
