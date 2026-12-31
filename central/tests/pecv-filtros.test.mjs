import test from 'node:test'
import assert from 'node:assert/strict'
import {impedimentoPECV,errorFechaPECV} from '../src/pecv-domain.mjs'
import {FESTIVOS} from '../src/vacaciones-2027.mjs'
test('PECV exige vigencia, contratación y año de programación válidos',()=>{
 const permite=(tc,estado=1,anios=3,inicio='2027-09-29')=>impedimentoPECV({tc,estado,anios},{regimen:Number(tc)===0?'ESTATUTO':'CCT'},'2027-01-03',inicio)
 for(const tc of ['00','01','02'])assert.equal(permite(tc),'')
 for(const tc of ['03','07','08','09',null])assert.ok(permite(tc))
 assert.match(permite('08'),/suplente/)
 assert.ok(permite('02',2))
 assert.match(permite('00',1,0),/año de servicio/)
 assert.match(permite('02',1,1,'2028-01-01'),/año en curso/)
})
test('PECV bloquea meses críticos, prolongaciones y ambos lados del festivo',()=>{
 const revisar=f=>errorFechaPECV(f,'2027-01-01','2027-12-28',FESTIVOS,[{inicio:'2027-04-19',fin:'2027-04-29'}])
 assert.equal(revisar('2027-02-03'),'')
 for(const f of ['2027-08-12','2027-12-09'])assert.match(revisar(f),/agosto/)
 for(const f of ['2027-03-24','2027-03-25','2027-03-28','2027-09-14','2027-09-17'])assert.match(revisar(f),/descanso obligatorio/)
 for(const f of ['2027-04-18','2027-04-24','2027-04-30'])assert.ok(revisar(f))
 assert.match(revisar('2026-11-04'),/mismo año/)
})
