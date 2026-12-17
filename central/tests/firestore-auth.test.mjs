import {test} from 'node:test'
import assert from 'node:assert/strict'
import {authorizedFetch} from '../src/firestore-auth.mjs'
const base='https://firestore.googleapis.com/v1/projects/sicip-bcs/databases/(default)/documents'
test('OAuth solo para Firestore de SICIP, firma, caché y redirecciones',async()=>{
 const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
 const pem=Buffer.from(await crypto.subtle.exportKey('pkcs8',keys.privateKey)).toString('base64')
 let tokens=0,reads=0
 const call=authorizedFetch(()=>pem,async(url,options)=>{
  if(url==='https://oauth2.googleapis.com/token'){
   tokens++
   assert.equal(options.redirect,'manual')
   const [a,b,s]=options.body.get('assertion').split('.')
   assert.ok(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',keys.publicKey,Buffer.from(s,'base64url'),Buffer.from(a+'.'+b)))
   assert.equal(JSON.parse(Buffer.from(b,'base64url')).scope,'https://www.googleapis.com/auth/datastore')
   return Response.json({access_token:'test',expires_in:3600})
  }
  if(url===base+'/usuarios/FICTICIO'||url===base+':runQuery'){
   reads++
   assert.equal(options.headers.get('Authorization'),'Bearer test')
   assert.equal(options.redirect,'manual')
  }else assert.equal(options?.headers?.get('Authorization'),undefined)
  return Response.json({})
 })
 await call(base+'/usuarios/FICTICIO')
 await call(base+':runQuery',{method:'POST'})
 await call(base.replace('sicip-bcs','otro'))
 await call(base.replace('googleapis.com','example.org'))
 assert.equal(tokens,1);assert.equal(reads,2)
})
test('no hay acceso anónimo si falta la clave o Google deniega la autorización',async()=>{
 await assert.rejects(authorizedFetch(()=>null,()=>assert.fail())(base+':runQuery'),/Falta configurar/)
 const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
 const pem=Buffer.from(await crypto.subtle.exportKey('pkcs8',keys.privateKey)).toString('base64')
 const call=authorizedFetch(()=>pem,async url=>{assert.equal(url,'https://oauth2.googleapis.com/token');return new Response('',{status:403})})
 await assert.rejects(call(base+':runQuery'),/autorizar/)
})
