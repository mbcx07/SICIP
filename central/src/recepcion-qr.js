// Se integra en el módulo heredado de recepción junto a processQRData.
const scannerIcon = `<svg aria-hidden="true" width="1.55em" height="1.55em" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M10 5h14a5 5 0 0 1 5 5v2a3 3 0 0 1-3 3h-2l3 11a2 2 0 0 1-2 2h-4l-4-13h-7z" fill="currentColor" fill-opacity=".12"/>
  <path d="M14 6v8m0 2 1 3h3M7 7 3 4m4 6H2m5 3-4 3m18 8h4"/>
</svg>`;
let lectorActivo;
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
    <video muted autoplay playsinline style="width:100%;max-height:43dvh;object-fit:contain;margin-top:10px;border-radius:10px"></video></section>
    <form id="sicip-usb-form" hidden><label>Código del documento<input autocomplete="off" placeholder="Escanea el código QR" maxlength="2048" required></label></form>
    <p role="status"></p>
    <div class="qr-actions"><button data-end type="button">Cerrar</button><button type="submit" form="sicip-usb-form">Leer código</button></div>`;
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
    get('[type=submit]').hidden=!usb;
    get('[data-cam]').hidden=usb;
    get('[data-camera]').disabled=!usb;
    get('[data-usb]').disabled=usb;
  }
  get('[data-usb]').onclick=()=>{
    switchMode(true);
    status.textContent='Si la lectura no inicia automáticamente, selecciona «Leer código».';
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
