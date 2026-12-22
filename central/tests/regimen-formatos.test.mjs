import test from 'node:test'
import assert from 'node:assert/strict'
import {datosRegimen,regimenTC,formatoPara} from '../src/regimen-formatos.mjs'
import {formatoLicencia} from '../src/licencias-formato.mjs'
import {vac06HTML} from '../src/vac06.mjs'
test('TC 0 y 00 identifican Estatuto. Una clave ausente o desconocida no determina el formato',()=>{
 for(const k of [0,'0','00'])assert.equal(regimenTC(k),'ESTATUTO')
 for(const k of ['01',2,3,5,7,8,9])assert.equal(regimenTC(k),'CCT')
 for(const k of ['',null,undefined,' ','11'])assert.equal(regimenTC(k),null)
 for(const [t,c,e] of [['pase','038','083'],['horario','079','102'],['omision','041','084'],['licencia','036','037'],['vacaciones','064','066']]){
  assert.equal(formatoPara(t,'CCT'),'1A74-009-'+c)
  assert.equal(formatoPara(t,'ESTATUTO'),'1A74-009-'+e)
  assert.equal(formatoPara(t,null),null)
 }
})
test('prevalece el TC de la plaza ocupada y se detectan regímenes mixtos',async()=>{
 const db=results=>()=>({all:async()=>({results})})
 const z={plaza:'0',tc:'01',turno:'1'}
 assert.deepEqual(await datosRegimen(db([z]),'TEST',''),{regimen:'ESTATUTO',turno:'Matutino'})
 assert.equal((await datosRegimen(db([z,{plaza:'2'}]),'TEST','')).regimen,null)
})
test('formatos estatutarios de vacaciones y licencias sin campos de pago de CCT',()=>{
 const p={regimen:'ESTATUTO',modalidad:'NORMAL',numero:1,anio:2027,snapshot:{tc:'00'},payload:{marca:'2'}}
 const r={tipo:'PROGRAMACION',payload:{marca:'2'},plan:{inicio:'2027-01-20',fin:'2027-02-02'},matricula:'TEST'}
 const html=vac06HTML(r,p,{roles:[{registro:r,periodo:p}]})
 assert.match(html,/1A74-009-066/)
 assert.doesNotMatch(html,/009-064|Cuatrimestrales|Histórico de acumulados/)
 assert.throws(()=>vac06HTML(r,p,{roles:[{registro:r,periodo:p},{registro:r,periodo:{...p,regimen:'CCT'}}]}))
 const solicitud={tipo:'Licencia con goce de sueldo',regimen:'ESTATUTO',motivo:'<prueba>'}
 assert.match(formatoLicencia(solicitud,''),/1A74-009-037/)
 assert.match(formatoLicencia(solicitud,''),/&lt;prueba&gt;/)
 assert.match(formatoLicencia({...solicitud,regimen:'CCT'},''),/1A74-009-036/)
})
