import asyncio,json,time,subprocess,tempfile
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
 camera=Path(tempfile.gettempdir())/'sicip-qr-test-camera.y4m'
 subprocess.run(['ffmpeg','-y','-loglevel','error','-loop','1','-i',str(Path(__file__).parent/'fixtures/qr-recepcion.png'),'-vf','hflip','-t','1','-r','10','-pix_fmt','yuv420p','-f','yuv4mpegpipe',str(camera)],check=True)

 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+str(camera)])
  context=await b.new_context(viewport={'width':1440,'height':1000},permissions=['camera']);await context.route('https://**/*',lambda r:r.abort());await context.route('**/api/postulaciones**',lambda r:r.fulfill(content_type='application/json',body='[]') if r.request.method=='GET' else r.continue_());page=await context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('dialog',lambda d:d.accept())
  await page.goto('http://127.0.0.1:8010/');await page.locator('input[type=text]').first.fill('TESTADMIN');await page.locator('input[type=password]').fill('PruebaSegura123!');await page.get_by_role('button',name='Iniciar Sesión',exact=True).click();await page.wait_for_function('window.SICIPCentral?.user')
  page.set_default_timeout(9000)
  await page.evaluate("history.pushState({},'', '/recepciones');dispatchEvent(new PopStateEvent('popstate'))")
  scan=page.locator('.sicip-recep-method-card').filter(has_text='Escanear QR')
  d=page.locator('.sicip-recep-qr-overlay')
  consultas=[]
  async def documento(route):
   folio=route.request.url.split('folio=')[-1]
   consultas.append(folio)
   await route.fulfill(json=dict(folio=folio,nombre='Empleado de prueba',matricula='TESTUSER',tipo='Omisión de entrada',estado='SOLICITADA',inicio='2026-12-29',fin='2026-12-29'))
  await page.route('**/api/seguimiento/documento?folio=*',documento)
  async def resultado(folio):
   await page.locator('#sicip-recep-folio-result h3').filter(has_text=folio).wait_for()
   assert consultas.count(folio)==1,consultas
  await scan.wait_for()
  assert 'Cámara web, celular o dispositivo' in await scan.inner_text()
  assert not await page.get_by_role('button',name='Lector QR USB').count()
  await page.evaluate("""() => {
    const media=navigator.mediaDevices, open=media.getUserMedia.bind(media)
    window.restoreCamera=()=>{media.getUserMedia=open}
    media.getUserMedia=async ()=>{throw new DOMException('','NotAllowedError')}
  }""")
  for key,n in [('Enter',1),('Tab',2),('',3)]:
   await scan.click()
   await d.locator('[data-usb]').click()
   field=d.locator('#sicip-usb-form input')
   await field.press_sequentially('R-'+str(n))
   if key: await field.press(key)
   else: await d.get_by_text('Leer código',exact=True).click()
   await d.wait_for(state='detached')
   assert await page.locator('#sicip-recep-folio-input').input_value()==f'R-{n:06d}'
   await resultado(f'R-{n:06d}')
  await scan.click()
  await d.locator('[data-usb]').click()
  await d.locator('#sicip-usb-form input').press_sequentially("OMI'42")
  await resultado('OMI-42')
  await page.locator('#sicip-recep-folio-input').fill('LIC-25')
  await resultado('LIC-25')
  await scan.click()
  await d.locator('[type=file]').set_input_files(Path(__file__).parent/'fixtures/qr-recepcion.png')
  await resultado('R-123456')
  consultas.clear()
  await page.locator('#sicip-recep-folio-input').fill('')
  await page.evaluate('restoreCamera();window.BarcodeDetector=class {detect(){return new Promise(()=>{})}};window.jsQR=()=>null')
  print('USB OK',flush=True)
  await scan.click()
  await page.wait_for_function("document.querySelector('#sicip-recep-folio-input')?.value==='R-123456'")
  await resultado('R-123456')
  assert await d.count()==0
  await page.evaluate("""() => {
    window.jsQR=()=>null;window.BarcodeDetector=undefined;window.SICIPFolioQR=()=>null
    const m=navigator.mediaDevices, open=m.getUserMedia.bind(m)
    m.enumerateDevices=async()=>['A','B'].map(deviceId=>({deviceId,kind:'videoinput'}))
    m.getUserMedia=async opts=>{
      window.chosen=opts.video.deviceId?.exact
      return open({video:true})
    }
    window.__SICIP_RECEP_QR_SCAN__()
  }""")
  await d.locator('select').select_option('B')
  await page.wait_for_function("window.chosen==='B' && document.querySelector('dialog video')?.readyState>=2")
  await d.locator('video').evaluate('(v)=>window.track=v.srcObject.getVideoTracks()[0]')
  await d.locator('[data-usb]').click()
  assert await page.evaluate("track.readyState==='ended'")
  await d.locator('[data-end]').click()
  assert not errors,errors
  print('Cámara OK')
  await b.close()
asyncio.run(main())
