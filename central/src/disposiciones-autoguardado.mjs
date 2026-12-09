// Compare against server values, not defaults displayed by the form.
export function baseAutoguardado(guardado,visible){return Object.fromEntries(Object.entries(visible).map(([k,v])=>[k,typeof v==='boolean'?guardado[k]===true:String(guardado[k]??'')]));}
// Serial saves with immutable retry requests. Acknowledgements never replace newer input.
export function crearAutoguardado({leer,preparar,inicial=null,validar=()=>'',estado=()=>{},demora=600}){
 let confirmado=inicial===null?null:structuredClone(inicial),operacion=null,enCurso=null,timer=null,error=null,parado=false;
 const igual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const cambios=(actual,base)=>Object.fromEntries(Object.entries(actual).filter(([k,v])=>base===null||!igual(v,base[k])));
 const pendiente=()=>!!operacion||Object.keys(cambios(leer(),confirmado)).length>0;
 async function ejecutar(reintento=false){
  clearTimeout(timer);if(parado)return false;if(enCurso){await enCurso;return error?false:ejecutar(reintento);}if(error&&!reintento)return false;
  const actual=structuredClone(leer());if(!operacion){const patch=cambios(actual,confirmado);if(!Object.keys(patch).length){estado('guardado');return true;}const invalid=validar();if(invalid){estado('incompleto',invalid);return false;}operacion={snapshot:actual,enviar:preparar(patch,crypto.randomUUID())};}
  error=null;estado('guardando');const op=operacion;
  enCurso=(async()=>{try{await op.enviar();confirmado=op.snapshot;operacion=null;estado('guardado');return true;}catch(e){error=e;if(e.status===400)operacion=null;estado('error',e.message,e.status);return false;}})();
  const ok=await enCurso;enCurso=null;if(!ok)return false;if(pendiente())return ejecutar();return true;
 }
 return {get pendiente(){return pendiente();},get error(){return error;},cambio(){if(parado)return;clearTimeout(timer);if(error&&error.status!==400){estado('error',error.message,error.status);return;}error=null;estado('pendiente');timer=setTimeout(()=>ejecutar(),demora);},guardar:()=>ejecutar(true),detener(){parado=true;clearTimeout(timer);}};
}
