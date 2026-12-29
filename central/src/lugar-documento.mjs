import {hoyLocal} from './inicio-domain.mjs'

const nombres={
 'LA PAZ':'La Paz','GRO NGO':'Guerrero Negro','CD CONST':'Ciudad Constitución',
 'SN JOSE CABO':'San José del Cabo','CABO SN LUCAS':'Cabo San Lucas',
 'BAHIA ASUNCION':'Bahía Asunción','PTO SN CARLOS':'Puerto San Carlos',
 'STA ROSALIA':'Santa Rosalía','PTO LOPEZ MATEOS':'Puerto Adolfo López Mateos',
 LORETO:'Loreto','ISLA CEDROS PUEBLO':'Isla de Cedros',INSURGENTES:'Ciudad Insurgentes',
 'BAHIA TORTUGAS':'Bahía Tortugas','LA BOCANA':'La Bocana',MIRAFLORES:'Miraflores',
 'LOS PLANES':'Los Planes','LA RIVERA':'La Ribera'
}
export function lugarPlaza(valor){
 const clave=String(valor||'').normalize('NFD').replace(/[\u0300-\u036f.]/g,'').trim().toUpperCase().replace(/\s+/g,' ')
 const nombre=nombres[clave]
 return nombre?nombre+(clave==='ISLA CEDROS PUEBLO'?', B.C.':', B.C.S.'):''
}
export async function lugarDocumento(db,matricula,fecha=hoyLocal()){
 const p=await db("SELECT corte,tc,json_extract(json,'$.departamento_padron') ads FROM personas WHERE matricula=? AND corte=(SELECT value FROM settings WHERE key='active')",matricula).first()
 if(!p)return ''
 const unico=rows=>{
  const nombres=new Set(rows.map(r=>lugarPlaza(r.localidad)).filter(Boolean))
  return nombres.size===1?[...nombres][0]:''
 }
 if(Number(p.tc)===8){
  const contratos=await db(`SELECT json_extract(z.json,'$.localidad') localidad FROM contrataciones c
    LEFT JOIN plazas z ON z.corte=? AND z.plaza=json_extract(c.payload,'$.plaza')
    WHERE c.estado IN ('ENVIADA','AUTORIZADA','RECIBIDA','PAGADA') AND json_extract(c.payload,'$.tipo')='CONTRATO'
    AND json_extract(c.payload,'$.suplente')=? AND json_extract(c.payload,'$.inicio')<=? AND json_extract(c.payload,'$.fin')>=?`,p.corte,matricula,fecha,fecha).all()
  const lugar=unico(contratos.results)
  if(lugar||contratos.results.length>1)return lugar
 }
 const plazas=await db("SELECT json_extract(json,'$.localidad') localidad FROM plazas WHERE corte=? AND ocupante=?",p.corte,matricula).all()
 const lugar=unico(plazas.results)
 if(lugar||!p.ads)return lugar
 const ads=String(p.ads).trim()
 if(ads.length<6)return ''
 const filas=await db(`SELECT DISTINCT departamento=? exacta,json_extract(json,'$.localidad') localidad
 FROM plazas WHERE corte=? AND substr(departamento,1,6)=?`,ads,p.corte,ads.slice(0,6)).all()
 const exactas=filas.results.filter(r=>r.exacta)
 return unico(exactas.length?exactas:filas.results)
}
