import test from 'node:test'
import assert from 'node:assert/strict'
import {validarOmision} from '../src/omisiones-api.mjs'
import {codigo} from '../src/asistencia-control.mjs'
import {folioDeQR} from '../src/qr-folio.mjs'
import {formatoPara,regimenTC} from '../src/regimen-formatos.mjs'
test('APS: solo la salida requiere la misma quincena',()=>{
 assert.match(validarOmision('2026-12-15','Ambas','2026-12-15'),/Nivel Central/)
 {
  const tipo='Salida'
  assert.ok(validarOmision('2026-12-15',tipo,'2026-12-16'))
  assert.ok(validarOmision('2026-12-31',tipo,'2027-01-01'))
  assert.equal(validarOmision('2026-12-01',tipo,'2026-12-15'),undefined)
 }
 assert.equal(validarOmision('2026-12-15','Entrada','2026-12-16'),undefined)
 for(const dia of ['2026-02-29','2026-12-17',''])assert.ok(validarOmision(dia,'Entrada','2026-12-16'))
})
test('Formato por régimen, folio y separación de ausencias',()=>{
 assert.equal(formatoPara('omision',regimenTC('00')),'1A74-009-084')
 assert.equal(formatoPara('omision',regimenTC('02')),'1A74-009-041')
 assert.equal(folioDeQR('omi-14'),'OMI-14')
 for(const t of ['entrada','salida'])assert.equal(codigo('Omisión de '+t),'')
})
import {resumenOmisiones} from '../src/omisiones-api.mjs'
test('Estadística de omisiones sin duplicar la recepción ni la incidencia de APS',()=>{
 const inicio='2026-12-03'
 const aps=concepto=>({inicio,clase:'INCIDENCIA',concepto})
 assert.deepEqual(resumenOmisiones([{inicio,registro:'Entrada'}],[{inicio,tipo:'Omisión de entrada'}],[aps(723),aps('95'),aps('SS'),aps('JS'),aps('954')]),{'2026-12':{Entrada:1,Salida:1}})
})
