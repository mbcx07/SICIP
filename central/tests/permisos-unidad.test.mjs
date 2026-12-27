import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import worker from '../src/worker.mjs';import {database,seed,fixture,firestoreMock} from './d1-adapter.mjs';import {adminFirestoreMock} from './admin-firestore-mock.mjs';import {ACCESOS} from '../src/accesos.mjs';import {dispatch} from '../src/notificaciones-dispatch.mjs';
const DB=database();DB.db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));const snap=fixture();snap.personas.push({matricula:'TESTNEW',nombre:'Persona nueva sin cuenta',tipo_contratacion_codigo:'08'});snap.counts.personas++;const cut='11111111-1111-4111-8111-111111111111';await seed(DB,snap,cut,true);const mock=adminFirestoreMock(firestoreMock(globalThis.fetch));globalThis.fetch=mock.send;const env={DB,ASSETS:{fetch:()=>new Response('asset')}};let admin,own,key;
async function api(path,method='GET',d,cookie=admin){return worker.fetch(new Request('https://sicip.test'+path,{method,headers:{Origin:'https://sicip.test',...(cookie?{Cookie:cookie}:{}),'Content-Type':'application/json'},...(d?{body:JSON.stringify(d)}:{})}),env,{});}
async function login(mat,password='PruebaSegura123!'){const r=await api('/api/login','POST',{matricula:mat,password},'');return {r,cookie:r.headers.get('set-cookie')?.split(';')[0]};}
import {inicialesGestor,operativos} from '../src/accesos.mjs'
test('gestor de unidad solo asigna módulos operativos en su propia unidad',async()=>{
 DB.db.exec(`INSERT INTO unidades_servicio VALUES('U','Unidad',1,1,'x','x'),('V','Otra',1,1,'x','x');
 INSERT INTO personal_unidades VALUES('TESTUSER','U',1,'x','x'),('TESTADMIN','U',1,'x','x'),('TESTNEW','V',1,'x','x')`)
 const gestor=mock.accounts.get('TESTUSER')
 Object.assign(gestor,{rol:'AREA_PERSONAL',gestorUnidad:'U',accesosDefinidos:true,accesos:inicialesGestor})
 const {r,cookie}=await login('TESTUSER')
 assert.equal((await r.json()).usuario.gestorUnidad,'U')
 const base='/api/permisos-unidad/'
 const get=path=>api(path,'GET',null,cookie)
 for(const path of [base+'TESTADMIN',base+'TESTUSER',base+'TESTNEW',base+'TESTNEW/reiniciar-password','/api/admin/personal/catalogo'])assert.equal((await get(path)).status,403,path)
 mock.accounts.set('TESTNEW',{...mock.accounts.get('TESTJEFE')})
 DB.db.exec("UPDATE personal_unidades SET unidad='U' WHERE matricula='TESTNEW'")
 const c=await (await get(base+'TESTNEW')).json()
 assert.ok(c.version,JSON.stringify(c))
 assert.ok(!('correos' in c))
 const guardar=body=>api(base+'TESTNEW/accesos','POST',{request_key:crypto.randomUUID(),version:c.version,accesos:['inicio'],...body},cookie)
 for(const body of [{rol:'ADMIN'},{activo:false},{accesos:['draft.admin']},{accesos:['administracion.personal']}])assert.equal((await guardar(body)).status,403)
 DB.db.exec("UPDATE personal_unidades SET unidad='V' WHERE matricula='TESTNEW'")
 assert.equal((await guardar({})).status,403)
 DB.db.exec("UPDATE personal_unidades SET unidad='U' WHERE matricula='TESTNEW'")
 const ok=await guardar({accesos:operativos})
 assert.equal(ok.status,200,await ok.text())
 assert.deepEqual(mock.accounts.get('TESTNEW').accesos,operativos)
 assert.equal(mock.accounts.get('TESTNEW').gestorUnidad,undefined)
 gestor.gestorUnidad=''
 assert.equal((await get(base+'TESTNEW')).status,403)
})
