const uploads=new Map<string,string>();
export async function managementAPI(path:string,options:RequestInit={}){
 let r:Response;try{r=await fetch(path,{credentials:'same-origin',signal:AbortSignal.timeout(45000),...options,headers:{'Content-Type':'application/json',...options.headers}});}catch{throw Error('No se confirmó la operación. Revisa tu conexión y vuelve a intentarlo sin cerrar la edición.');}let d:any;try{d=await r.json();}catch{throw Error('No se pudo confirmar la operación. Reintenta.');}if(!r.ok){if(r.status===401)try{(window.parent as any).SICIPCentral?.expireSession();}catch{}throw Object.assign(Error(d.error||'No se pudo completar la operación.'),{status:r.status});}return d;
}
export async function uploadDraftFile(file:File){
 if(file.size>8*1024*1024)throw Error('El archivo debe pesar hasta 8 MB.');const key=[file.name,file.size,file.lastModified].join('|');if(!uploads.has(key))uploads.set(key,crypto.randomUUID());const data=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('No se pudo leer el archivo.'));r.readAsDataURL(file);});const r=await managementAPI('/api/draft-bcs/files',{method:'POST',body:JSON.stringify({request_id:uploads.get(key),name:file.name,base64:data})});return r.url;
}
