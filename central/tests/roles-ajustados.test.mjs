import test from 'node:test'
import assert from 'node:assert/strict'
import {ajustarRol,agregarProgramacion} from '../src/roles-madre.mjs'
import {printCoverage} from '../src/contratacion-print.mjs'
test('descansos domingo y lunes ajustan el rol sin duplicar la ausencia',()=>{
 const r={inicio:'2027-08-16',fin:'2027-08-27',rol:15,ausencia:true}
 Object.assign(r,ajustarRol(r,{patron:'SEMANAL',ciclo:'0111110',ancla:'2027-01-04',hora_inicio:'08:00',hora_fin:'16:00'}))
 assert.deepEqual(r.ajustado,{inicio:'2027-08-17',fin:'2027-08-28',regreso:'2027-08-31',jornadas:10})
 const filas=[]
 const add=(tipo,inicio,fin)=>filas.push([inicio,fin])
 agregarProgramacion([r],[],new Map(),add)
 agregarProgramacion([r],[{estado:'AUTORIZADA',tipo:'DIFERIMIENTO',plan:JSON.stringify({madre:r})}],new Map(),add)
 assert.deepEqual(filas,[['2027-08-17','2027-08-28']])
 assert.ok(ajustarRol(r,null).revision)
})
test('dos ejemplares con QR y sin leyendas internas',t=>{
 const prev=globalThis.qrcode
 t.after(()=>{globalThis.qrcode=prev})
 globalThis.qrcode=()=>({addData(){},make(){},createDataURL(){return ''}})
 for(const tipo of ['CONTRATO','NIVELACION','TIEMPO_EXTRA','GUARDIA_FESTIVA']){
  const html=printCoverage({estado:'ENVIADA',payload:{tipo,descansos_titular:[6,0],descansos_suplente:[6,0]},snapshot:{},plan:{}})
  assert.doesNotMatch(html,/RECORTAR POR AQUÍ|Pendiente de autorización|ENVIADA/i)
  assert.equal(html.split('class="qr"').length,3)
 }
})
