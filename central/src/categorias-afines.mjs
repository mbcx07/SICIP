// Anexo 1 del oficio 09 E1 61 1A75/00459_GD. La primera columna es la plaza.
const matriz=new Map()
function registrar(titulares,adicionales=[]){
 for(const clave of titulares)matriz.set(clave,new Set([...titulares,...adicionales]))
}
registrar('205000 200900 200903 207900 200902 205003 217600 210200 212300 217200 200904 203400 207600 200907 216900 200905 213300 200906 207901 216700 200909'.split(' '),['218200'])
registrar('202101 202100 205001 217300 212100 212101'.split(' '))
registrar('210400 200901 207100 205002 207800 216100 213900 217801 217800 205300 217000'.split(' '),['207803'])
registrar(['203200','203201','215600'])
registrar(['207300'],['203602','203601'])
registrar(['203602','203601'],['203604'])
export function compatibles(base,suplente){
 return /^\d{6}$/.test(base)&&(base===suplente||!!matriz.get(base)?.has(suplente))
}
