import test from 'node:test'
import assert from 'node:assert/strict'
import {fundamento,evaluar,ciclo,CON,SIN,EXTRA,opciones} from '../src/licencias-reglas.mjs'
import {formatoLicencia} from '../src/licencias-formato.mjs'
const p={regimen:'CCT',formato:'036',historial:[],hoy:'2026-12-29',festivos:['2027-01-01'],faltas:[],base:true,turno:'Matutino',descansos:[5,6],antiguedad:360}
const d={tipo:SIN,codigo:'personal',inicio:'2027-01-06',fin:'2027-01-10'}
const evalua=(x={},y={})=>evaluar({...p,...y},{...d,...x})
test('cierre del contrato y antecedentes manuales sin duplicar descansos ni solapamientos',()=>{
 assert.equal(ciclo('2027-10-15').desde,'2025-10-16')
 assert.equal(ciclo('2027-10-16').desde,'2027-10-16')
 const x={tipo:SIN,inicio:'2026-12-10',fin:'2026-12-13'}
 const r=evalua({manual:[x,{...x,fin:'2026-12-14'}]},{historial:[x]})
 assert.equal(r.usados,5);assert.equal(r.dias,5);assert.deepEqual(r.errores,[])
 assert.equal(evalua({inicio:'2027-10-16',fin:'2027-10-16',manual:[x]}).usados,0)
 assert.match(evalua({inicio:'2027-10-15',fin:'2027-10-16'}).errores.join(),/cierre/)
 assert.match(evalua({manual:[{...x,inicio:'2026-01-01'}]}).errores.join(),/^$/)
 assert.match(evalua({manual:[{...x,inicio:'2026-01-01',fin:'2026-12-31'}]}).errores.join(),/supera/)
})
test('anticipación hábil, cuarta falta y 20 días ante la CRL',()=>{
 assert.match(evalua({inicio:'2027-01-05'}).errores.join(),/cinco/)
 assert.match(evalua({},{faltas:[1,2,3,4].map(i=>'2026-12-0'+i)}).errores.join(),/Cuarta/)
 assert.match(evalua({tipo:EXTRA,codigo:'tarde'}).errores.join(),/20 días/)
 assert.deepEqual(evalua({tipo:EXTRA,codigo:'tarde',inicio:'2027-01-18',fin:'2027-01-19'}).errores,[])
})
test('documentación y equivalencia de veladas, estímulo y régimen',()=>{
 const caso={tipo:CON,codigo:'hijo',edad:'10'}
 const r=evalua(caso)
 assert.equal(r.dias,3);assert.match(r.documentos,/opinión médica/);assert.match(r.avisos.join(),/032/)
 assert.match(evalua(caso,{turno:'Nocturno'}).errores.join(),/veladas/)
 assert.equal(opciones(EXTRA,true).length,0)
 assert.match(evalua({...caso,codigo:'cancer',edad:'17',ejercidos:'0'},{regimen:'ESTATUTO'}).errores.join(),/edad/)
 assert.match(evalua({...caso,codigo:'cancer',ejercidos:'360'}).errores.join(),/364/)
})
test('formato de Estatuto separa conceptos y conserva QR',()=>{
 const doc=formatoLicencia({...d,regimen:'ESTATUTO'},'<svg/>')
 assert.match(doc,/009-037/);assert.match(doc,/909 SEGURO/);assert.match(doc,/<svg/);assert.doesNotMatch(doc,/130 RECUP/)
})
test('los anexos con sueldo se entregan en copia y el original médico solo se coteja',()=>{
 for(const stat of [true,false])for(const [codigo] of opciones(CON,stat)){
  const r=evalua({tipo:CON,codigo,edad:'10'},{regimen:stat?'ESTATUTO':'CCT'})
  assert.doesNotMatch(r.documentos,/original/i)
  if(codigo==='hijo')assert.match(r.avisos.join(),/copia de la nota médica.*solo para cotejo/)
 }
})
test('el aviso de parentesco corresponde al motivo antes de elegir fechas',()=>{
 const aviso=codigo=>evalua({tipo:CON,codigo,inicio:'',fin:''}).parentesco
 for(const codigo of ['muerte','grave','fuera','privacion','cirugia','hospital','traslado'])
  assert.match(aviso(codigo),/madre, padre, hija, hijo, cónyuge, concubina o concubinario/)
 assert.match(aviso('traslado'),/propia atención/)
 assert.match(aviso('muerte'),/específico para hermanos/)
 for(const k of ['hijo','hm','boda','desaparicion'])assert.equal(aviso(k),undefined)
})
test('enfermedad grave de hijo solo requiere acreditación adicional desde los 18 años',()=>{
 const ver=(edad,acredita)=>evalua({tipo:CON,codigo:'hijo',edad,acredita})
 for(const edad of [undefined,'','0','16','17']){
  const r=ver(edad)
  assert.ok(!r.requiereAcreditacion)
  assert.doesNotMatch([r.documentos,...r.avisos,...r.errores].join(),/intelectual|acreditación adicional/)
 }
 assert.equal(ver('18').requiereAcreditacion,true)
 assert.match(ver('18').errores.join(),/acreditación adicional/)
 assert.deepEqual(ver('18','on').errores,[])
})
test('la nota por enfermedad grave de hijo requiere emisor médico e información clínica a cualquier edad',()=>{
 for(const edad of ['', '17', '18']){
  const {documentos}=evalua({tipo:CON,codigo:'hijo',edad})
  assert.match(documentos,/expedida por una médica o un médico/)
  assert.match(documentos,/información clínica suficiente para determinar si la enfermedad es grave/)
  assert.match(documentos,/personal administrativo no sustituye la nota médica/)
 }
})
test('todos los motivos tienen fundamento sin reasignar el inciso derogado',()=>{
 for(const stat of [false,true])for(const tipo of [CON,SIN,EXTRA])
  for(const [k] of opciones(tipo,stat))assert.ok(fundamento(k,stat),k)
 assert.match(fundamento('hijo'),/fracc. I, inc. i\)/)
 assert.match(fundamento('hm'),/fracc. II, inc. c\)/)
 assert.equal(fundamento('robo'),fundamento('cita'))
})
test('solo se permite prórroga sin sueldo',()=>{
 assert.match(evalua({tipo:CON,codigo:'boda',prorroga:'Sí'}).errores.join(),/prórroga/)
 assert.deepEqual(evalua({prorroga:'Sí'}).errores,[])
})
test('con sueldo omite antecedentes manuales y saldo, pero conserva control de coincidencias con nómina',()=>{
 const solicitud={tipo:CON,codigo:'boda',manual:[{}]}
 const anterior={tipo:SIN,inicio:'2026-11-01',fin:'2026-11-05'}
 const r=evalua(solicitud,{historial:[anterior]})
 assert.deepEqual(r.errores,[])
 assert.deepEqual(r.previas,[])
 assert.equal(r.usados,0)
 assert.match(evalua(solicitud,{historial:[d]}).errores.join(),/coincide/)
 assert.match(evalua({manual:[{}]}).errores.join(),/anteriores/)
})
test('aviso inmediato de anticipación aun sin motivo ni término y sin contar festivos',()=>{
 const x={codigo:'',fin:'',inicio:'2027-01-05'}
 assert.match(evalua(x).errorInicio,/06\/01\/2027/)
 assert.match(evalua(x,{regimen:'ESTATUTO'}).errorInicio,/cinco/)
 assert.equal(evalua({...x,inicio:'2027-01-06'}).errorInicio,undefined)
 assert.equal(evalua({...x,tipo:CON}).errorInicio,undefined)
})
test('antigüedad por plaza y días trabajados en Bolsa para TC08',()=>{
 assert.ok(evalua({},{anios:0}).errorAntiguedad)
 assert.equal(evalua({},{anios:1}).errorAntiguedad,undefined)
 const perfil={sustituto:true,contratos:[d],antiguedad:null}
 for(const diasBolsa of [null,0,364])assert.ok(evalua({},{...perfil,diasBolsa}).errorAntiguedad)
 assert.deepEqual(evalua({},{...perfil,diasBolsa:365}).errores,[])
 assert.equal(evalua({tipo:CON,codigo:'boda'},perfil).errorAntiguedad,undefined)
 assert.equal(evalua({tipo:EXTRA,codigo:'ant'},{anios:0}).errorAntiguedad,undefined)
})
test('con sueldo excluye descansos, incluso si se declaran como laborables',()=>{
 const x={tipo:CON,codigo:'boda',inicio:'2027-01-08',fin:'2027-01-11',fechasLaborales:['2027-01-09']}
 assert.deepEqual(evalua(x).laborales,[x.inicio,x.fin])
 assert.equal(evalua({inicio:x.inicio,fin:x.fin}).dias,4)
 assert.match(evalua({...x,inicio:'2027-01-09',fin:'2027-01-10'}).errores.join(),/solo incluye descansos/)
 assert.deepEqual(evalua(x,{descansos:null}).laborales,x.fechasLaborales)
 assert.deepEqual(evalua(x,{sustituto:true,contratos:[{inicio:x.inicio,fin:x.fin,laborales:['2027-01-10']}]}).laborales,['2027-01-10'])
})
test('el ciclo anclado distingue veladas y jornadas acumuladas',()=>{
 const x={tipo:CON,codigo:'boda'}
 const ancla='2027-01-11'
 assert.deepEqual(evalua(x,{ancla,ciclo:'1010100',turno:'Nocturno'}).laborales,['2027-01-06','2027-01-08'])
 assert.deepEqual(evalua(x,{ancla,ciclo:'0000011',turno:'Jornada acumulada'}).laborales,['2027-01-09','2027-01-10'])
})
