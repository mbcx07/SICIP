import asyncio,json,fitz
from pathlib import Path
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);ctx=await b.new_context(viewport={'width':1440,'height':1000});await ctx.route('https://**/*',lambda r:r.abort());p=await ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  print('login',flush=True);await p.goto('http://127.0.0.1:8010/');await p.locator('input[type=text]').first.fill('TESTADMIN');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();print('esperando módulo',flush=True);await p.wait_for_function('!!window.SICIPPersonal?.pd44');await p.locator('[data-sicip-depto-btn]').click();
  release=asyncio.Event()
  async def slow(route):
   await release.wait()
   await route.continue_()
  await p.route('**/api/pd44?*',slow)
  await p.locator('[data-personal-pd44]').click();panel=p.locator('[data-sicip-module-panel="pd44"]');await panel.get_by_role('button',name='Nueva reclamación',exact=True).click()
  print('captura',flush=True);f=panel.locator('[data-lookup]');await f.locator('[name=matricula]').fill('TESTUSER')
  async with p.expect_response(lambda r:'/api/pd44?' in r.url) as pending:
   release.set()
  await (await pending.value).body()
  await p.wait_for_timeout(150)
  assert await f.locator('[name=matricula]').input_value()=='TESTUSER'
  assert await f.get_by_role('button',name='Buscar trabajador').count()==0
  assert await f.get_by_label('Matrícula, nombre o plaza').is_visible()
  await f.get_by_role('option').filter(has_text='TESTUSER').first.click()
  f=panel.locator('[data-capture] form');await f.locator('[name=del]').fill('2026-10-16');await f.locator('[name=al]').fill('2026-10-31')
  await f.locator('[name=concepto]').select_option('35');await f.locator('[name=soporte]').select_option(index=1)
  await f.locator('[name=motivo]').fill('Reintegro de descuento sintético para validación.');await f.locator('[name=jefe]').fill('TESTADMIN')
  await f.get_by_role('button',name='Registrar documento').click()
  assert await panel.locator('input[type=file], [data-attach], [data-files]').count()==0
  print('impresión',flush=True);frame=p.locator('iframe[title="Solicitud 1A74-009-141"]');await frame.wait_for();html=await frame.evaluate('(f)=>f.srcdoc');doc=await ctx.new_page();await doc.set_content(html);await doc.pdf(path='/workspace/sicip-env/pd44-form.pdf',prefer_css_page_size=True,print_background=True);pdf=fitz.open('/workspace/sicip-env/pd44-form.pdf');assert len(pdf)==2,len(pdf);assert all('1A74-009-141' in page.get_text() for page in pdf);assert 'REPORTE 5' in pdf[1].get_text();pdf[0].get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save('/workspace/sicip-env/pd44-print-front.png');await doc.close();await p.get_by_role('button',name='Cerrar',exact=True).last.click()
  await panel.get_by_role('heading',name='R-000001 · Registrada en unidad').wait_for();await panel.get_by_role('button',name='Registrar entrega física').click();await panel.get_by_role('heading',name='R-000001 · Recibida en OOAD').wait_for()
  await p.set_viewport_size({'width':390,'height':844});assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await p.screenshot(path='/workspace/sicip-env/pd44-mobile.png',full_page=True);assert not errors,errors;print('PD44: captura guiada, padrón central, dos caras carta, tránsito, recepción y móvil comprobados.');await b.close()
asyncio.run(main())
