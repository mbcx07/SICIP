"""Prueba local con personas sintéticas."""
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
  await p.locator('[data-sicip-depto-sub=dotacion]').click()
  d=p.locator('main [data-sicip-module-panel=dotacion]')
  await d.locator('h1').wait_for()
  assert not await p.locator('dialog.receipt-editor[open]').count()
  await d.locator('[name=subcomision]').select_option('Confianzas B')
  assert await d.locator('[name=movimiento]').is_disabled()
  await d.locator('[name=subcomision]').select_option('Bolsa de Trabajo')
  assert await d.locator('[name=movimiento] option').count()==8
  await d.locator('[name=movimiento]').select_option('Cambio de Turno')
  await d.locator('[name=subcomision]').select_option('Becas')
  assert await d.locator('[name=movimiento]').input_value()=='Solicitud de beca'
  await d.locator('[name=subcomision]').select_option('Escalafón')
  assert await d.locator('[name=movimiento] option').count()==9
  await d.locator('[name=movimiento]').select_option('Solicitud de cambio de área')
  for area in ('worker','to'):
   await d.locator(f'[data-{area}] input').fill('TESTUSER')
   await d.locator(f'[data-{area}] [role=option]').first.click()
  await d.locator('[name=tipo]').fill('Solicitud prueba')
  await d.get_by_text('Registrar recepción',exact=True).click()
  await d.locator('tbody input').first.check()
  await d.locator('[data-group]').click()
  frame=p.frame_locator('.sicip-document-viewer iframe')
  await frame.get_by_text('Solicitud prueba',exact=False).first.wait_for()
  assert not errors,errors
  await b.close()
asyncio.run(main())
