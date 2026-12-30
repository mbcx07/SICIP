import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {database,seed,fixture} from './d1-adapter.mjs'
import {licenciasAPI} from '../src/licencias-api.mjs'
test('el respaldo de antigüedad es por matrícula y cede ante el dato del corte',async()=>{
 const db=database()
 db.db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'))
 await seed(db,fixture(),'corte',true)
 const consultar=async rol=>(await licenciasAPI({method:'GET'},{},{session:async()=>({matricula:'TESTADMIN',rol}),run:(_,sql,...args)=>db.prepare(sql).bind(...args),json:x=>x,assert})).perfil.anios
 db.db.exec(`INSERT INTO nomina_mando_fuentes VALUES('test','2027001','test','2026-12-29','{}');
 INSERT INTO nomina_mando VALUES('TESTADMIN','test','{}');
 INSERT INTO settings VALUES('licencias:antiguedad:OTRA','{"anios":15}')`)
 assert.equal(await consultar('ADMIN'),null)
 db.db.exec(`INSERT INTO settings VALUES('licencias:antiguedad:TESTADMIN','{"anios":15}')`)
 assert.equal(await consultar('ADMIN'),15)
 assert.equal(await consultar('TRABAJADOR'),null)
 db.db.exec(`INSERT INTO antiguedad VALUES('corte','TESTADMIN','{"anios":0,"total_dias":300}')`)
 assert.equal(await consultar('ADMIN'),0)
})
