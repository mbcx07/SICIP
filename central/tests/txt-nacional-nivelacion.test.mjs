import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {database,seed,fixture} from './d1-adapter.mjs'
import {registrarNacional,fichaTxt} from '../src/txt-control.mjs'

test('Recepción nacional valida la plaza de nivelación de ambos roles y conserva el motivo si falta',async()=>{
 const DB=database(),db=(q,...a)=>DB.prepare(q).bind(...a)
 DB.db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'))
 const corte=crypto.randomUUID()
 await seed(DB,fixture(),corte,true)
 DB.db.exec(`UPDATE personas SET json=json_set(json,'$.tipo_contratacion_codigo','2');
 UPDATE plazas SET ocupante=CASE WHEN plaza='101' THEN 'TESTADMIN' ELSE 'TESTUSER' END,json=json_set(json,'$.turno_codigo','1');
 INSERT INTO descansos_corte SELECT corte,ocupante,plaza,'1111100' FROM plazas;`)
 const fecha='2026-12-22',titular='TESTADMIN',sustituto='TESTUSER'
 const check=(ok,status,msg)=>assert.ok(ok,msg)
 const alta=(numero,excepcionTurno)=>registrarNacional(db,{numero,fecha,titular,sustituto,ciclo:'O',cicloS:'O',excepcionTurno},{matricula:titular},async()=>({nombre:'Prueba'}),fecha,check)
 const leer=async folio=>JSON.parse((await db('SELECT datos FROM txt_nacional WHERE folio=?',folio).first()).datos)
 await assert.rejects(alta('PRUEBA1','breve'),/mismo turno/)
 const motivo='Titular nivela en vespertino, descansa jueves y viernes'
 const folio=await alta('PRUEBA1',motivo)
 assert.equal((await leer(folio)).excepcionTurno,motivo)
 await fichaTxt(db,folio,check)
 await db("INSERT INTO plazas(corte,plaza,departamento,json) VALUES(?,'103','DEP',?)",corte,JSON.stringify({turno_codigo:'2',categoria:'CATEGORIA 80',horario:'15.00 A 23.00'})).run()
 for(const [rol,suplente] of [['TITULAR',titular],['SUST',sustituto]]){
  const payload={tipo:'NIVELACION',suplente,plaza:'103',inicio:fecha,fin:fecha,descansos_titular:[1,3,4,5,0]}
  await db(`INSERT INTO contrataciones(uuid,request_key,creator,corte,quincena,estado,version,created_at,updated_at,payload,snapshot,plan)
  VALUES(?,?, 'AAA',?,'2026024','ENVIADA',1,'a','a',?,'{}','{}')`,rol,rol,corte,JSON.stringify(payload)).run()
  const f=await alta('PRUEBA'+rol)
  const t=await leer(f)
  assert.equal(t['TURN'+rol],'VESPERTINO')
  assert.equal(t['CICLO'+rol],'F')
  assert.equal(t.excepcionTurno,undefined)
  await fichaTxt(db,f,check)
  await db("UPDATE contrataciones SET estado='CANCELADA'").run()
 }
})
