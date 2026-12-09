import test from 'node:test';import assert from 'node:assert/strict';import {crearAutoguardado} from '../src/disposiciones-autoguardado.mjs';
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
test('una edición durante una respuesta lenta se guarda después sin sobrescribir lo que sigue escribiéndose',async()=>{
 let input={oficio:'Original',observaciones:''},version=1,concurrent=0,max=0;const entered=deferred(),release=deferred(),calls=[];
 const c=crearAutoguardado({leer:()=>input,inicial:input,preparar:(patch,key)=>{const body={patch,key,version};return async()=>{calls.push(body);max=Math.max(max,++concurrent);if(calls.length===1){entered.resolve();await release.promise;}version++;concurrent--;};}});
 input={...input,oficio:'Primero'};const saving=c.guardar();await entered.promise;input={...input,oficio:'Segundo',observaciones:'Se continúa escribiendo.'};release.resolve();assert.equal(await saving,true);assert.equal(max,1);assert.equal(calls.length,2);assert.deepEqual(calls[0].patch,{oficio:'Primero'});assert.deepEqual(calls[1].patch,{oficio:'Segundo',observaciones:'Se continúa escribiendo.'});assert.deepEqual(calls.map(x=>x.version),[1,2]);assert.equal(input.oficio,'Segundo');assert.equal(c.pendiente,false);c.detener();
});
test('una confirmación perdida reintenta la misma operación y luego guarda la edición posterior sin duplicar',async()=>{
 let input={oficio:'Anterior'},once=true;const calls=[],applied=new Set(),states=[];
 const c=crearAutoguardado({leer:()=>input,inicial:input,estado:s=>states.push(s),preparar:(patch,key)=>{const body=JSON.stringify({patch,key});return async()=>{calls.push(body);applied.add(key);if(once){once=false;throw Object.assign(Error('Sin conexión'),{status:0});}};}});
 input={oficio:'Primero'};assert.equal(await c.guardar(),false);assert.equal(c.pendiente,true);input={oficio:'Segundo'};c.cambio();assert.equal(calls.length,1);assert.equal(await c.guardar(),true);assert.equal(calls[0],calls[1]);assert.notEqual(calls[1],calls[2]);assert.equal(applied.size,2);assert.equal(c.pendiente,false);assert.ok(states.includes('error'));assert.equal(states.at(-1),'guardado');c.detener();
});
test('una versión modificada por otro operador conserva la captura y permanece sin confirmar',async()=>{
 let input={oficio:'Anterior'},calls=0;const c=crearAutoguardado({leer:()=>input,inicial:input,preparar:()=>async()=>{calls++;throw Object.assign(Error('Otra persona actualizó la disposición.'),{status:409});}});input={oficio:'Mi corrección'};assert.equal(await c.guardar(),false);input={oficio:'Mi corrección posterior'};c.cambio();assert.equal(calls,1);assert.equal(c.pendiente,true);assert.equal(c.error.status,409);assert.equal(input.oficio,'Mi corrección posterior');c.detener();
});
test('no da de alta una recepción incompleta y permite corregir una validación sin perder la edición',async()=>{
 let input={oficio:''},invalid=true,fail=true;const calls=[];const c=crearAutoguardado({leer:()=>input,validar:()=>invalid?'Falta número de oficio.':'',preparar:(patch,key)=>async()=>{calls.push({patch,key});if(fail){fail=false;throw Object.assign(Error('Número inválido'),{status:400});}}});assert.equal(await c.guardar(),false);assert.equal(calls.length,0);input={oficio:'Corregido'};invalid=false;assert.equal(await c.guardar(),false);input={oficio:'Definitivo'};c.cambio();assert.equal(await c.guardar(),true);assert.equal(calls.length,2);assert.notEqual(calls[0].key,calls[1].key);assert.equal(c.pendiente,false);c.detener();
});

test('el valor mostrado por defecto se envía si aún no existe en la nube, sin reenviar números sin cambios',async()=>{
 const {baseAutoguardado}=await import('../src/disposiciones-autoguardado.mjs');const almacenado={situacion:'',monto_ordenado:200,sin_matricula:false,observaciones:''};let visible={situacion:'ACTIVO',monto_ordenado:'200',sin_matricula:false,observaciones:''};const sent=[];const c=crearAutoguardado({leer:()=>visible,inicial:baseAutoguardado(almacenado,visible),preparar:(patch)=>async()=>sent.push(patch)});
 visible={...visible,observaciones:'Corrección del oficio.'};assert.equal(await c.guardar(),true);assert.deepEqual(sent,[{situacion:'ACTIVO',observaciones:'Corrección del oficio.'}]);assert.equal(c.pendiente,false);c.detener();
});
