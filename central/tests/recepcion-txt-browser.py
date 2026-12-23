"""Recepción con envío inmediato y relación diaria. Usar únicamente con el servidor local sintético SICIP_TEST_RECEPCION=1."""
import asyncio
from playwright.async_api import async_playwright
H='http://127.0.0.1:8010'
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);errors=[]
  async def login(mat,width=1280):
   c=await b.new_context(viewport={'width':width,'height':1000});await c.route('https://**/*',lambda r:r.abort());p=await c.new_page();p.set_default_timeout(7000);p.on('pageerror',lambda e:errors.append(str(e)));await p.goto(H+'/login');await p.locator('input[type=text]').first.fill(mat);await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPCentral?.user&&window.SICIPDocumentos');return c,p
  async def api(p,path,method='GET',data=None):return await p.evaluate('(v)=>SICIPCentral.api(v.path,{method:v.method,...(v.data?{body:JSON.stringify(v.data)}:{})})',dict(path=path,method=method,data=data))
  ca,a=await login('TESTADMIN')
  await a.goto(H+'/recepciones')
  await a.get_by_text('Registrar manualmente',exact=True).click()
  await a.wait_for_function("document.querySelector('#sicip-recep-tipo')?.options.length>1")
  assert not await a.get_by_text('Recepción de TXT nacional y contador mensual').count()
  await a.locator('#sicip-recep-tipo').select_option('TXT (Trabajador x Trabajador)')
  await a.locator('#sicip-recep-folio').fill('202603741')
  await a.locator('#sicip-recep-fecha-inicio').fill('2026-12-31')
  await a.locator('#sicip-recep-dias').fill('1')
  await a.locator('#sicip-recep-trab-buscar').fill('TESTUSER')
  await a.locator('#sicip-recep-trab-resultados [role=option]').first.click()
  box=a.locator('[data-txt-mes]')
  await box.locator('[data-suplente] input').fill('TESTADMIN')
  await box.locator('[role=option]').first.click()
  for f in await box.locator('select:not([data-fijo])').all():await f.select_option('O')
  await box.get_by_text('0 de 10 usados',exact=False).last.wait_for()
  async with a.expect_response(lambda r:r.url.endswith('/api/recepcion/documentos') and r.request.method=='POST') as result:
   await a.locator('#sicip-recep-guardar-btn').click()
  r=await result.value
  assert r.ok,await r.text()
  await box.wait_for(state='hidden')
  assert not errors,errors
  await b.close()
asyncio.run(main())
