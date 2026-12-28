import test from 'node:test'
import assert from 'node:assert/strict'
import {cargarIndicador,clase} from '../src/indicador-ausencias.mjs'
import {ACCESOS,puede,puedeOtorgar} from '../src/accesos.mjs'
test('Dotación se asigna de forma independiente de Recepción',()=>{
 assert(ACCESOS.includes('personal.dotacion'))
 assert(puedeOtorgar('AREA_PERSONAL','personal.dotacion'))
 const u={rol:'AREA_PERSONAL',accesosDefinidos:true,accesos:['personal.dotacion']}
 assert(puede(u,'personal.dotacion'))
 assert(!puede(u,'personal.recepcion'))
})
test('Seis metas de Estrategia y exclusión de maternidad',()=>{
 assert.deepEqual(['39','71','64','72','67R','69','68'].map(t=>clase(t,1)),[0,1,2,3,4,5,-1])
 assert.equal(clase('Licencia sin goce de sueldo',4),0)
 assert.equal(clase('Licencia sin goce de sueldo',3),1)
})
test('Cuenta solo días transcurridos de la quincena, sin duplicar y respetando justificación',async()=>{
 const r={matricula:'A',inicio:'2026-12-14',fin:'2026-12-23',tipo:'Incapacidad por enfermedad general'}
 const calcular=await cargarIndicador(()=>({all:()=>({results:[r,r,{...r,tipo:'72'}]})}),'2026-12-17')
 const m=calcular([{id:'A'},{id:'B'},{id:null}])
 assert.equal(m.rubros[4].dias,2)
 assert.equal(m.rubros[4].valor,200/30)
 assert.equal(m.rubros[3].dias,0)
 assert.equal(m.color,'rojo')
 assert.equal(calcular([]).color,'gris')
})
