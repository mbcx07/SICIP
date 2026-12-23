"""Prueba local con SICIP_TEST_TXT=1 y personas sintéticas."""
import asyncio
from playwright.async_api import async_playwright
H='http://127.0.0.1:8010'
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);errors=[]
  async def login(mat,width=1280):
   c=await b.new_context(viewport={'width':width,'height':1000});await c.route('https://**/*',lambda r:r.abort());p=await c.new_page();p.set_default_timeout(7000);p.on('pageerror',lambda e:errors.append(str(e)));await p.goto(H+'/login');await p.locator('input[type=text]').first.fill(mat);await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPCentral?.user&&window.SICIPDocumentos');return c,p
  async def api(p,path,method='GET',data=None):return await p.evaluate('(v)=>SICIPCentral.api(v.path,{method:v.method,...(v.data?{body:JSON.stringify(v.data)}:{})})',dict(path=path,method=method,data=data))
  c,p=await login('TESTADMIN')
  await p.locator('[data-sicip-depto-btn]').click()
  await p.locator('[data-sicip-depto-sub=txt]').click()
  d=p.locator('main [data-sicip-module-panel=txt]')
  await d.locator('h1').wait_for()
  assert not await p.locator('dialog.receipt-editor[open]').count()
  await d.locator('[data-convenio]').click()
  await p.frame_locator('.sicip-document-viewer iframe').locator('img').nth(3).wait_for()
  await p.locator('.sicip-document-viewer [data-close]').click()
  for role,mat in [('TITULAR','TESTADMIN'),('SUST','TESTUSER')]:
   w=d.locator('[data-persona='+role+']')
   await w.locator('input').fill(mat)
   await w.locator('[role=option]').first.click()
  await p.wait_for_function("document.querySelector('[name=CATSUST]').value && document.querySelector('[name=CATTITULAR]').value")
  for n in ['TITULAR','SUST']:
   assert await d.locator('[name=HOR'+n+']').input_value()==('7.00 A 15.00' if n=='TITULAR' else '15.00 A 23.00')
   assert await d.locator('[name=JORN'+n+']').input_value()=='80'
   assert await d.locator('[name=TURN'+n+']').input_value()==('MATUTINO' if n=='TITULAR' else 'VESPERTINO')
  assert await d.locator('[name=DESCTITULAR]').input_value()=='Sábado y Domingo'
  assert await d.locator('[name=DIATXT]').input_value()
  assert await d.locator('[name=descansa]').is_checked()
  assert await d.locator('[name=traslape]').input_value()=='0'
  for s in await d.locator('[data-txt] select:visible').all():
   if not await s.input_value():await s.select_option(index=1)
  for s in await d.locator('[data-txt] input[required]:not([type=file]):not([type=number]):not([readonly])').all():
   if not await s.input_value():await s.fill('2026-12-23' if await s.get_attribute('type')=='date' else 'PERSONAL DE PRUEBA')
  for name in ['faltas','traslape','jornadas']:await d.locator('[name='+name+']').fill('0')
  for name in ['verificado','asistencia','sancion','nacional','descansa']:await d.locator('[name='+name+']').check()
  await d.locator('[name=JUSTIFICA]').fill('No es posible continuar, prueba de error')
  await d.locator('[type=file]').set_input_files(dict(name='prueba.png',mimeType='image/png',buffer=await p.screenshot()))
  await d.locator('[data-txt] button.primary').click()
  await p.wait_for_timeout(1700)
  print(errors,await d.locator('[role=status]').first.inner_text())
  src=await p.locator('.sicip-document-viewer iframe').get_attribute('srcdoc')
  tab=await c.new_page()
  await tab.goto(H+"/login")
  await tab.set_content(src)
  await tab.pdf(path='/tmp/txt-prueba.pdf',prefer_css_page_size=True,print_background=True)
  assert not errors,errors
  await b.close()
asyncio.run(main())
