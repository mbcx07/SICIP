"""Prueba con SICIP_TEST_ESTATUTO=1."""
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
  await p.locator('[data-sicip-solicitudes-btn]').click()
  await p.locator('[data-sicip-depto-sub=licencias]').click()
  d=p.locator('main [data-sicip-module-panel=licencias]')
  await d.get_by_text('1A74-009-037',exact=False).wait_for()
  await d.locator('[name=tipo]').select_option(index=1)
  for name in ('inicio','fin'):await d.locator('[name='+name+']').fill('2026-12-30')
  await d.locator('[name=motivo]').fill('Ejemplo de prueba')
  await d.locator('[name=previas]').fill('Ninguna')
  await d.locator('button.primary').click()
  await p.frame_locator('.sicip-document-viewer iframe').get_by_text('Clave 1A74-009-037').wait_for()
  assert not errors,errors
  await b.close()
asyncio.run(main())
