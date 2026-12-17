// Backend only. Sign Google OAuth assertions without exposing the private key to browsers.
const issuer='sicip-servidor@sicip-bcs.iam.gserviceaccount.com'
const endpoint='https://oauth2.googleapis.com/token'
const root='/v1/projects/sicip-bcs/databases/(default)/documents'
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const part=obj=>encode(new TextEncoder().encode(JSON.stringify(obj)))
export function authorizedFetch(secret,send=globalThis.fetch){
 let cached,until=0
 async function token(){
  if(cached&&Date.now()<until)return cached
  const pem=secret()
  if(!pem)throw new Error('Falta configurar el acceso privado de SICIP.')
  const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign'])
  const iat=Math.floor(Date.now()/1000)-15
  const data=part({alg:'RS256',typ:'JWT'})+'.'+part({iss:issuer,scope:'https://www.googleapis.com/auth/datastore',aud:endpoint,iat,exp:iat+600})
  const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(data))
  const body=new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:data+'.'+encode(signature)})
  const response=await send(endpoint,{method:'POST',body,redirect:'manual',signal:AbortSignal.timeout(9000)})
  if(!response.ok)throw new Error('No se pudo autorizar la conexión con Google.')
  const result=await response.json()
  if(!result.access_token)throw new Error('Autorización de Google incompleta.')
  until=(iat+Math.min(Number(result.expires_in),3600)-90)*1000
  cached=result.access_token
  return cached
 }
 return async function privateFetch(input,init){
  const url=new URL(input instanceof Request?input.url:input)
  if(url.origin!=='https://firestore.googleapis.com'||!(url.pathname===root+':runQuery'||url.pathname.startsWith(root+'/')))return send(input,init)
  const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined))
  headers.set('Authorization','Bearer '+await token())
  const r=await send(input,{...init,headers,redirect:'manual'})
  if(r.status>=300&&r.status<400)throw new Error('Redirección de Firestore rechazada.')
  if(r.status===401)cached=null
  return r
 }
}
