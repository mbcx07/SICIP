import test from 'node:test'
import assert from 'node:assert/strict'
import {coberturasDia,coincide,validarExtra,validarDiaTxt} from '../src/asistencia-control.mjs'
import {suplenciasDePlaza,resumen,participaEnVisita} from '../src/asistencia-api.mjs'
const fecha='2026-12-28',j=(horario,turno,fechaDia=fecha)=>({horario,turno,fecha:fechaDia})
test('Turnos, límites contiguos y salida nocturna',()=>{
 for(const [a,b,result] of [
 [j('08:00 A 14:00',1),j('14:00 A 21:00',2),false],
 [j('08:00 A 16:00',1),j('14:00 A 21:00',2),true],
 [j('08:00 A 10:00',1),j('11:00 A 13:00',1),true],
 [j('21:00 A 08:00',3),j('07:00 A 15:00',1,'2026-12-29'),true],
 [j('21:00 A 08:00',3),j('08:00 A 15:00',1,'2026-12-29'),false]
 ]){assert.equal(coincide(a,b),result);assert.equal(coincide(b,a),result)}
})
test('Cruce recíproco',async()=>{
 const t={DIATXT:fecha,MATTITULAR:'A',MATSUST:'B',HORTITULAR:'08:00 A 14:00',TURNTITULAR:'MATUTINO'}
 const d={tipo:'TIEMPO_EXTRA',suplente:'B',inicio:fecha,fin:fecha,horario:'14:00 A 21:00'},plan={dias:[{fecha,cubrir:true}]}
 const db=()=>({first:()=>null,all:()=>({results:[{datos:JSON.stringify(t),payload:JSON.stringify(d),plan:JSON.stringify(plan),turno:2}]})})
 const check=ok=>assert.ok(ok)
 await validarExtra(db,d,plan,check,2);await validarDiaTxt(db,t,check)
 d.horario='13:30 A 21:00'
 await assert.rejects(validarExtra(db,d,plan,check,2));await assert.rejects(validarDiaTxt(db,t,check))
})
test('Semáforo sin duplicar personas',()=>{
 const r={trabaja:true,ausente:true,id:'A',plaza:'1'},s={...r,id:'B',plaza:'2',cobertura:'TXT'}
 assert.equal(resumen([]).color,'gris')
 assert.equal(resumen([r]).color,'rojo')
 assert.equal(resumen([s]).color,'verde')
 assert.equal(resumen([r,s,r]).color,'amarillo')
 assert.equal(resumen([r,s,r]).cobertura,50)
})

import {ausenciasDia} from '../src/asistencia-api.mjs'
import {puedeMonitorear,ACCESOS} from '../src/accesos.mjs'
test('El permiso estatal de seguimiento es independiente de Control de Faltas',()=>{
 const u={rol:'AREA_PERSONAL',accesosDefinidos:true,accesos:['personal.faltas']}
 assert(ACCESOS.includes('seguimiento.ausencias'))
 assert.equal(puedeMonitorear(u),false)
 assert.equal(puedeMonitorear({...u,accesos:['seguimiento.ausencias']}),true)
 assert.equal(puedeMonitorear({...u,rol:'TRABAJADOR',accesos:['seguimiento.ausencias']}),false)
 assert.equal(puedeMonitorear({rol:'ADMIN'}),true)
})
test('Detalle diario separa causas, respeta descansos y conserva el suplente sin duplicar',()=>{
 const r={id:'A',nombre:'A',trabaja:true,ausente:true,claves:['V'],motivo:'Vacaciones'}
 const rows=ausenciasDia([r,{...r,cobertura:'Sustitución · X'},{...r,id:'B',claves:['F'],motivo:'Falta'},{...r,id:'C',trabaja:false}])
 assert.equal(rows.length,2)
 assert.equal(rows.find(x=>x.id==='A').cobertura,'Sustitución · X')
 assert.equal(rows.find(x=>x.id==='A').programada,true)
 assert.equal(rows.find(x=>x.id==='B').programada,false)
})

test('Visita diaria excluye residentes médicos y conserva otros puestos y personal en formación',()=>{
 for(const categoria of ['RESIDENTE 1            80','RESIDENTE 2 80','RESIDENTE 3 80','MÉDICO RESIDENTE 4'])
  assert.equal(participaEnVisita({id:'X',categoria}),false)
 for(const categoria of ['RESIDENTE CONSTRUCCIONES E1','INTERNO DE PREGRADO 80','PAS ENFERMERIA B SS 80'])
  assert.equal(participaEnVisita({id:'X',categoria}),true)
 assert.equal(participaEnVisita({id:''}),false)
})

test('La visita incluye coberturas enviadas y recibidas y excluye canceladas',async()=>{
 const {DatabaseSync}=await import('node:sqlite')
 const sql=new DatabaseSync(':memory:')
 sql.exec('CREATE TABLE contrataciones(estado TEXT,payload TEXT,plan TEXT)')
 const db=(query,...args)=>({all:()=>({results:sql.prepare(query).all(...args)})})
 const plaza={id:'A',plaza:'123'}
 const datos={inicio:fecha,fin:fecha,titular:'A',suplente:'B',plaza:'123',motivo:'VACACIONES'}
 sql.prepare("INSERT INTO contrataciones VALUES ('ENVIADA',?,'{}')").run(JSON.stringify(datos))
 assert.equal((await coberturasDia(db,fecha)).length,1)
 assert.deepEqual(suplenciasDePlaza(await coberturasDia(db,fecha),plaza),[datos])
 sql.exec("UPDATE contrataciones SET estado='CANCELADA'")
 assert.deepEqual(await coberturasDia(db,fecha),[])
 sql.exec("UPDATE contrataciones SET estado='RECIBIDA'")
 const rows=await coberturasDia(db,fecha)
 assert.deepEqual(suplenciasDePlaza(rows,plaza),[datos])
 assert.deepEqual(suplenciasDePlaza(rows,{...plaza,plaza:'456'}),[])
 assert.deepEqual(suplenciasDePlaza([{...datos,suplente:'A'}],plaza),[])
 sql.close()
})
