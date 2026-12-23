import test from 'node:test'
import assert from 'node:assert/strict'
import {check} from '../src/contratacion-domain.mjs'

test('solo guardia festiva admite al titular como suplente en borrador y envío',()=>{
 for(const draft of [true,false]){
  for(const tipo of ['GUARDIA_FESTIVA','CONTRATO','NIVELACION','TIEMPO_EXTRA']){
   for(const motivo of ['GUARDIA_FESTIVA','GUARDIA_NO_FESTIVA','VACACIONES']){
    const d={tipo,motivo,titular:'TESTBASE',suplente:'TESTBASE',inicio:'2026-12-25',fin:'2026-12-25'}
    assert.equal(check(d,{},draft).errors.some(e=>e.includes('personas distintas')),tipo!=='GUARDIA_FESTIVA'||motivo!=='GUARDIA_FESTIVA')
   }
  }
 }
})
