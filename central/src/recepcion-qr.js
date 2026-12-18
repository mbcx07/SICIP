// Se integra en el módulo heredado de recepción junto a processQRData.
let lectorActivo;
window.__SICIP_RECEP_QR_CANCEL__ = () => lectorActivo?.close();
window.__SICIP_RECEP_QR_SCAN__ = function(mode) {
  lectorActivo?.close();
  const d = document.createElement('dialog');
  lectorActivo = d;
  d.className = 'sicip-recep-qr-overlay';
  d.style.cssText = 'width:min(94vw,540px);height:fit-content;max-height:92dvh;overflow:auto;display:block;background:white;color:#153d32;border:none;border-radius:16px;padding:20px;text-align:center;margin:auto';
  d.innerHTML = `<h2>Leer código QR</h2>
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
    <button type="button" data-camera>Cámara</button><button type="button" data-usb>Lector USB</button></div>
    <section data-cam><label>Cámara web o del celular<select style="width:100%"><option value="">Predeterminada</option></select></label>
    <video muted autoplay playsinline style="width:100%;max-height:43dvh;object-fit:contain"></video></section>
    <form hidden><label>Escanea con la pistola en este campo<input autocomplete="off" maxlength="2048" style="width:100%" required></label>
    <button>Leer código</button></form>
    <p role="status"></p><button data-end type="button">Cerrar</button>`;
  document.body.append(d);
  const get = s => d.querySelector(s);
  const video=get('video'), select=get('select'), input=get('input'), status=get('p');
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
    processQRData(folio);
    return true;
  }
  get('form').onsubmit=e=>{e.preventDefault();if(!read(input.value))input.select();};
  input.onkeydown=e=>{
    if(e.key==='Tab' && input.value){e.preventDefault();get('form').requestSubmit();}
  };
  function switchMode(usb){
    stop();
    get('form').hidden=!usb;
    get('[data-cam]').hidden=usb;
    get('[data-camera]').disabled=!usb;
    get('[data-usb]').disabled=usb;
  }
  get('[data-usb]').onclick=()=>{
    switchMode(true);
    status.textContent='Usa el lector en modo teclado. Si no envía Enter, pulsa Leer código.';
    input.focus();
  };
  async function camera(id){
    switchMode(false);
    const current=generation, active=()=>current===generation&&d.open;
    status.textContent='Abriendo cámara…';
    try{
      if(!media?.getUserMedia)throw Error();
      const stream=await media.getUserMedia({audio:false,video:{
        ...(id?{deviceId:{exact:id}}:{facingMode:{ideal:'environment'}}),
        width:{ideal:1280},height:{ideal:720}
      }});
      if(!active()){stream.getTracks().forEach(t=>t.stop());return;}
      video.srcObject=stream;
      await video.play();
      if(!active())return;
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
        script.onload=resolve; script.onerror=reject;
        document.head.append(script);
      });
      if(!active())return;
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
      let center=false;
      function scan(){
        if(!active())return;
        try{
          if(video.readyState>=2&&video.videoWidth){
            const w=video.videoWidth,h=video.videoHeight;
            const side=Math.min(w,h);
            const sw=center?side:w,sh=center?side:h;
            center=!center;
            const scale=Math.min(1,1280/sw);
            canvas.width=Math.round(sw*scale);canvas.height=Math.round(sh*scale);
            ctx.drawImage(video,(w-sw)/2,(h-sh)/2,sw,sh,0,0,canvas.width,canvas.height);
            const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
            const code=window.jsQR(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'});
            if(code?.data&&read(code.data))return;
          }
          timer=setTimeout(scan,120);
        }catch{failed();}
      }
      scan();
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
