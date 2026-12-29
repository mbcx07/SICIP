import test from 'node:test'
import assert from 'node:assert/strict'
import {database} from './d1-adapter.mjs'
import {lugarDocumento,lugarPlaza} from '../src/lugar-documento.mjs'
import {vac06HTML} from '../src/vac06.mjs'
test('Localidad de adscripción, cambios de contrato y periodos sin contrato',async()=>{
 const db=database()
 db.db.exec(`CREATE TABLE settings(key,value); INSERT INTO settings VALUES('active','A');
 CREATE TABLE personas(corte,matricula,tc,json);
 INSERT INTO personas VALUES ('A','1','08','{"departamento_padron":"1234560000"}'),('A','2','02','{}');
 CREATE TABLE plazas(corte,plaza TEXT,ocupante,departamento,json);
 INSERT INTO plazas VALUES('A','10','2','1234560000','{"localidad":"GRO NGO."}'),('A','11','','3456780000','{"localidad":"SN JOSE CABO"}');
 CREATE TABLE contrataciones(estado,payload);
 INSERT INTO contrataciones VALUES('ENVIADA','{"tipo":"CONTRATO","plaza":"11","suplente":"1","inicio":"2027-01-01","fin":"2027-01-15"}');`)
 const run=(s,...a)=>db.prepare(s).bind(...a)
 assert.equal(await lugarDocumento(run,'1','2027-01-15'),'San José del Cabo, B.C.S.')
 assert.equal(await lugarDocumento(run,'1','2027-01-16'),'Guerrero Negro, B.C.S.')
 assert.equal(await lugarDocumento(run,'2'),'Guerrero Negro, B.C.S.')
 db.db.exec("UPDATE contrataciones SET estado='CANCELADA'")
 assert.equal(await lugarDocumento(run,'1','2027-01-01'),'Guerrero Negro, B.C.S.')
 assert.equal(lugarPlaza('CD. CONST.'),'Ciudad Constitución, B.C.S.')
 assert.equal(lugarPlaza('SIN CLAVE'),'')
})
test('VAC-06 conserva unidad y localidad corregida',()=>{
 const html=vac06HTML({payload:{unidad_nombre:'Hospital Uno',v06_localidad:'Loreto, B.C.S.'},plan:{inicio:'2027-01-01',fin:'2027-01-15'}},{snapshot:{tc:'02'}})
 assert.match(html,/LUGAR: Hospital Uno · Loreto, B.C.S./)
})
