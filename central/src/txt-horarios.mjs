export function tramo(s){
 const m=String(s||'').match(/(\d{1,2})[.:](\d\d)\s*(?:A|AL|-)\s*(\d{1,2})[.:](\d\d)/i)
 if(!m)return null
 const a=60*Number(m[1])+Number(m[2]),b=60*Number(m[3])+Number(m[4])
 return [a,b<=a?b+1440:b]
}
export function minutos(a,b){
 if(!a||!b)return 0
 return Math.max(0,...[-1440,0,1440].map(k=>Math.min(a[1],b[1]+k)-Math.max(a[0],b[0]+k)))
}
export function sugerirTraslape(a,b,descanso){
 if(descanso)return 0
 if([a,b].some(s=>!tramo(s)||(s.match(/\d{1,2}[.:]\d\d/g)||[]).length!==2))return ''
 return minutos(tramo(a),tramo(b))
}
