// Se integra en el módulo heredado de recepción junto a processQRData.
const scannerIcon = `<svg aria-hidden="true" width="1.55em" height="1.55em" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M10 5h14a5 5 0 0 1 5 5v2a3 3 0 0 1-3 3h-2l3 11a2 2 0 0 1-2 2h-4l-4-13h-7z" fill="currentColor" fill-opacity=".12"/>
  <path d="M14 6v8m0 2 1 3h3M7 7 3 4m4 6H2m5 3-4 3m18 8h4"/>
</svg>`;
let lectorActivo;
// También se puede escanear directamente en Buscar por Folio.
let pendienteFolio;
document.addEventListener('input',e=>{
  const field=e.target;
  if(field.id!=='sicip-recep-folio-input')return;
  clearTimeout(pendienteFolio);
  const value=field.value;
  pendienteFolio=setTimeout(()=>{
    if(field.isConnected&&field.offsetWidth&&value===field.value&&window.SICIPFolioQR?.(value))processQRData(value);
  },500);
});
document.addEventListener('click',e=>{
  if(e.target.closest?.('#sicip-recep-folio-section button'))clearTimeout(pendienteFolio);
},true);
document.addEventListener('keydown',e=>{
  if(e.target.id!=='sicip-recep-folio-input'||!['Enter','Tab'].includes(e.key))return;
  clearTimeout(pendienteFolio);
  if(window.SICIPFolioQR?.(e.target.value)){
    e.preventDefault();
    e.stopPropagation();
    processQRData(e.target.value);
  }
},true);
window.__SICIP_RECEP_QR_CANCEL__ = () => lectorActivo?.close();
window.__SICIP_RECEP_QR_SCAN__ = function(mode) {
  lectorActivo?.close();
  const d = document.createElement('dialog');
  lectorActivo = d;
  d.className = 'sicip-recep-qr-overlay';
  d.id='sicip-qr-reader';
  d.setAttribute('aria-labelledby','qr-reader-title');
  d.innerHTML = `<style>
    #sicip-qr-reader{box-sizing:border-box;width:min(94vw,480px);height:fit-content;max-height:92dvh;overflow:auto;display:block;background:#fff;color:#143e33;border:none;border-radius:18px;padding:clamp(16px,4vw,26px);text-align:left;margin:auto;box-shadow:0 18px 64px #092e2740;font:inherit}
    #sicip-qr-reader::backdrop{background:rgba(7,35,29,.47)}
    #sicip-qr-reader *{box-sizing:border-box}
    #sicip-qr-reader h2{font-size:21px;font-weight:750;margin:0 0 18px;text-align:left;color:#004b38}
    #sicip-qr-reader button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:8px 15px;border:1px solid #bad3c8;border-radius:9px;color:#00533d;background:white;font:inherit;font-size:15px;font-weight:650;cursor:pointer}
    #sicip-qr-reader button:hover{background:#edf6f1}
    #sicip-qr-reader .qr-modes{display:grid;grid-template-columns:1fr 1.25fr;background:#eff5f2;padding:4px;border-radius:12px;margin-bottom:20px}
    #sicip-qr-reader .qr-modes button{border:0;background:transparent;padding:5px;font-size:clamp(12px,3.5vw,15px)}
    #sicip-qr-reader button:disabled,#sicip-qr-reader [type=submit]{background:#00543e;color:white;border-color:#00543e;opacity:1;cursor:default}
    #sicip-qr-reader [type=submit]{cursor:pointer}
    #sicip-qr-reader [type=submit]:hover{background:#003c2e}
    #sicip-qr-reader label{display:block;font-size:14px;font-weight:650;color:#21443a}
    #sicip-qr-reader input,#sicip-qr-reader select{display:block;width:100%;padding:11px 12px;border-radius:9px;border:1px solid #b5cbc3;background:#fff;color:#143e33;font:inherit;font-size:16px;font-weight:400;margin-top:7px}
    #sicip-qr-reader input:focus,#sicip-qr-reader button:focus-visible{outline:3px solid #83c7ad66;border-color:#00694f}
    #sicip-qr-reader p{font-size:14px;line-height:1.45;color:#52685f;margin:10px 0 0}
    #sicip-qr-reader .qr-actions{margin-top:20px;padding-top:16px;border-top:1px solid #e2ebe6;display:flex;justify-content:flex-end;gap:10px}
    #sicip-qr-reader [hidden]{display:none}
  </style>
    <h2 id="qr-reader-title">Leer código QR</h2>
    <div class="qr-modes">
      <button type="button" data-camera><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h3l2-3h6l2 3h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/></svg>Cámara</button>
      <button type="button" data-usb>${scannerIcon}Lector QR USB</button>
    </div>
    <section data-cam><label>Cámara web o del celular<select><option value="">Predeterminada</option></select></label>
    <video muted autoplay playsinline style="width:100%;max-height:43dvh;object-fit:contain;margin-top:10px;border-radius:10px"></video>
    <button type="button" data-foto>Leer QR de una imagen</button>
    <input type="file" hidden accept="image/png,image/jpeg,image/webp"></section>
    <form id="sicip-usb-form" hidden><label>Código del documento<input autocomplete="off" placeholder="Escanea el código QR" maxlength="2048" required></label></form>
    <p role="status"></p>
    <div class="qr-actions"><button data-end type="button">Cerrar</button><button type="submit" form="sicip-usb-form">Leer código</button></div>`;
  document.body.append(d);
  const get = s => d.querySelector(s);
  const video=get('video'), select=get('select'), input=get('#sicip-usb-form input'), status=get('p');
  const media=navigator.mediaDevices;
  let generation=0, timer;
  function stop(){
    generation++;
    clearTimeout(timer);
    video.srcObject?.getTracks().forEach(t=>t.stop());
    video.srcObject=null;
  }
  function close(){
    stop();
    window.removeEventListener('pagehide',close);
    window.removeEventListener('popstate',close);
    if(lectorActivo===d) lectorActivo=null;
    d.remove();
  }
  d.onclose=close;
  get('[data-end]').onclick=()=>d.close();
  window.addEventListener('pagehide',close);
  window.addEventListener('popstate',close);
  d.showModal();
  function read(raw){
    if(!d.open)return false;
    const folio=window.SICIPFolioQR?.(raw);
    if(!folio){
      status.textContent='El código no corresponde a un folio SICIP. Vuelve a escanear.';
      return false;
    }
    d.close();
    close();
    clearTimeout(pendienteFolio);
    processQRData(folio);
    return true;
  }
  get('form').onsubmit=e=>{e.preventDefault();if(!read(input.value))input.select();};
  input.oninput=()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(d.open&&!get('form').hidden&&input.value.trim())get('form').requestSubmit();
    },380);
  };
  input.onkeydown=e=>{
    if(['Tab','Enter'].includes(e.key) && input.value){e.preventDefault();get('form').requestSubmit();}
  };
  function switchMode(usb){
    stop();
    get('form').hidden=!usb;
    get('[type=submit]').hidden=!usb;
    get('[data-cam]').hidden=usb;
    get('[data-camera]').disabled=!usb;
    get('[data-usb]').disabled=usb;
  }
  get('[data-usb]').onclick=()=>{
    switchMode(true);
    status.textContent='Escanea el QR. SICIP buscará el documento automáticamente.';
    input.focus();
  };
  let segundo;
  const alternativo=()=>import('/sicip-central/qr-camara.mjs').then(m=>segundo=m.decodificar);
  const foto=get('[type=file]');
  get('[data-foto]').onclick=()=>foto.click();
  foto.onchange=async()=>{
    const file=foto.files[0];
    if(!file)return;
    foto.value='';
    switchMode(false);
    const turno=generation;
    get('[data-camera]').disabled=false;
    status.textContent='Leyendo imagen…';
    try{
      const decodificar=segundo||await alternativo();
      const img=await createImageBitmap(file);
      try{
        if(!d.open||turno!==generation)return;
        const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
        for(const limite of [2400,1200,720]){
          const k=Math.min(2,limite/Math.max(img.width,img.height));
          c.width=img.width*k;c.height=img.height*k;
          ctx.drawImage(img,0,0,c.width,c.height);
          const frame=ctx.getImageData(0,0,c.width,c.height);
          const code=decodificar(frame)||window.jsQR?.(frame.data,c.width,c.height)?.data;
          if(code){read(code);return;}
        }
        status.textContent='No se reconoció el QR. Prueba con una imagen más cercana del código completo.';
      }finally{img.close();}
    }catch{if(turno===generation)status.textContent='No se pudo leer la imagen. Selecciona un archivo JPG o PNG.';}
  };
  async function camera(id){
    switchMode(false);
    const current=generation, active=()=>current===generation&&d.open;
    status.textContent='Abriendo cámara…';
    if(!segundo)alternativo().catch(()=>{});
    try{
      if(!media?.getUserMedia)throw Error();
      const stream=await media.getUserMedia({audio:false,video:{
        ...(id?{deviceId:{exact:id}}:{facingMode:{ideal:'environment'}}),
        width:{ideal:1920},height:{ideal:1080}
      }});
      if(!active()){stream.getTracks().forEach(t=>t.stop());return;}
      video.srcObject=stream;
      await video.play();
      if(!active())return;
      const track=stream.getVideoTracks()[0];
      const caps=track?.getCapabilities?.();
      if(caps?.focusMode?.includes('continuous'))track.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
      const selected=stream.getVideoTracks()[0]?.getSettings?.().deviceId;
      media.enumerateDevices?.().then(devices=>{
        if(!active())return;
        const cameras=devices.filter(x=>x.kind==='videoinput'&&x.deviceId);
        if(cameras.length)select.replaceChildren(...cameras.map((x,i)=>new Option(x.label||'Cámara '+(i+1),x.deviceId,false,x.deviceId===selected)));
      }).catch(()=>{});
      status.textContent='Centra el QR con buena iluminación. Acércalo hasta que se vea nítido.';
      if(!window.jsQR)await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='/sicip-central/vendor/jsQR.js';
        script.onload=resolve; script.onerror=()=>alternativo().then(resolve,reject);
        document.head.append(script);
      });
      if(!active())return;
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
      let detector,detecting=false,pass=0;
      try{if(window.BarcodeDetector)detector=new BarcodeDetector({formats:['qr_code']});}catch{}
      async function scan(){
        if(!active())return;
        if(video.readyState>=2&&video.videoWidth){
          // Algunas cámaras virtuales dejan pendiente la detección nativa.
          // Mantener una sola petición y continuar leyendo los fotogramas locales.
          if(detector&&!detecting){
            detecting=true;
            Promise.resolve().then(()=>detector.detect(video)).then(codes=>{
              if(!active())return;
              for(const code of codes)if(code.rawValue&&read(code.rawValue))break;
            }).catch(()=>{detector=null;}).finally(()=>{detecting=false;});
          }
          const w=video.videoWidth,h=video.videoHeight;
          // Alternar la hoja completa y el centro ampliado para cámaras de baja resolución.
          const step=pass++%8,mode=Math.floor(step/2),side=Math.min(w,h);
          const sw=mode%2?side*(mode===1 ? .7 : .4):w,sh=mode%2?sw:h;
          const scale=mode===0?Math.min(1,1100/sw):mode===2?Math.min(1,1920/sw):Math.min(3,840/sw);
          canvas.width=Math.round(sw*scale);canvas.height=Math.round(sh*scale);
          // El celular conectado como webcam puede transmitir la imagen en espejo.
          ctx.setTransform(step%2?-1:1,0,0,1,step%2?canvas.width:0,0);
          ctx.drawImage(video,(w-sw)/2,(h-sh)/2,sw,sh,0,0,canvas.width,canvas.height);
          const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
          if(mode===3){
            const a=frame.data;
            for(let i=0;i<a.length;i+=4){
              const v=((a[i]+2*a[i+1]+a[i+2])/4-128)*1.6+128;
              a[i]=a[i+1]=a[i+2]=v;
            }
          }
          try{
            const code=segundo?.(frame)||window.jsQR?.(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'})?.data;
            if(code&&read(code))return;
          }catch{status.textContent='No se pudo analizar la imagen. Centra el QR o elige otra cámara.';}
          if(pass===16)status.textContent='Aún no se reconoce el QR. Acerca solo el código al centro, evita reflejos o selecciona otra cámara.';
        }
        if(active())timer=setTimeout(()=>scan().catch(e=>{if(active())failed(e)}),100);
      }
      await scan();
    }catch(error){if(active())failed(error);}
  }
  function failed(error){
    stop();
    get('[data-camera]').disabled=false;
    status.textContent=error?.name==='NotAllowedError'?'Permite el acceso a la cámara en el navegador y vuelve a pulsar Cámara.':'Revisa la conexión, cierra otras aplicaciones que usen la cámara y vuelve a pulsar Cámara. También puedes usar el lector USB.';
  }
  select.onchange=()=>camera(select.value);
  get('[data-camera]').onclick=()=>camera(select.value);
  if(mode==='usb')get('[data-usb]').click();else camera();
};
