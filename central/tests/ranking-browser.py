import asyncio
from playwright.async_api import async_playwright
H='http://127.0.0.1:8010'
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for width in [1280,390]:
   c=await b.new_context(viewport={'width':width,'height':844});await c.route('https://**/*',lambda r:r.abort());p=await c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));await p.goto(H+'/login');await p.locator('input[type=text]').first.fill('TESTADMIN');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPWorkflows&&window.SICIPCentral?.user')
   if width==390:await p.locator('[aria-controls=sicip-sidebar]').click()
   if width==390:await p.route('**/faltas/ranking/catalogos',lambda r:r.fulfill(status=503,json={'error':'Catálogo temporalmente fuera de servicio'}),times=1)
   await p.locator('[data-sicip-depto-btn]').click();await p.get_by_role('button',name='Control de Faltas',exact=False).click();box=p.locator('[data-faltas-ranking]');await box.locator('[data-ranking-results] tbody tr').first.wait_for();assert await box.locator('[data-ranking-results] tbody tr').count()==10;assert '13' in await box.locator('[data-ranking-results] tbody tr').first.inner_text();form=box.locator('form')
   if width==390:
    await box.locator('[data-catalog-error]').wait_for()
    await form.locator('[name=q]').fill('RANK10')
    await p.wait_for_function("document.querySelectorAll('[data-ranking-worker]').length===1")
    await box.get_by_text('Reintentar',exact=True).click()
    await box.locator('[data-catalog-error]').wait_for(state='hidden')
    await form.locator('[name=q]').fill('')
   for prefix in ['sf','sf-review']:
    await p.locator('#'+prefix+'-search').fill('101')
    await p.locator('#'+prefix+'-search + [role=listbox] button').first.click(timeout=4500)
    assert await p.locator('#'+prefix+'-mat').input_value()=='TESTADMIN'
    await p.locator('#'+prefix+'-search').fill('')
    assert await p.locator('#'+prefix+'-mat').input_value()==''
   assert await form.locator('[name=ambito]').input_value()=='ANIO'
   await form.locator('[name=desde]').fill('2026-11-17')
   await form.locator('[name=hasta]').fill('2026-12-17')
   assert await form.locator('[name=ambito]').input_value()=='RANGO'
   await form.locator('[type=submit]').click()
   await box.locator('[data-ranking-status]').filter(has_text='17/11/2026 al 17/12/2026 · Mostrando 1 de 1').wait_for(timeout=5000)
   assert await box.locator('[data-ranking-worker]').count()==1
   await box.locator('[data-ranking-worker]').click()
   assert '19/11/2026' in await p.locator('#sf-result').inner_text()
   await form.locator('[name=hasta]').fill('2026-11-16')
   await box.get_by_text('Indica ambas fechas.',exact=False).wait_for(timeout=4000)
   assert await box.locator('[data-ranking-worker]').count()==0
   assert await box.locator('[data-ranking-print]').is_disabled()
   await form.locator('[name=hasta]').fill('2026-11-19')
   await form.locator('[name=desde]').fill('2026-11-19')
   await box.locator('[data-ranking-worker]').wait_for(timeout=4000)
   await form.locator('[type=reset]').click()
   await p.wait_for_function("document.querySelectorAll('[data-ranking-worker]').length===10")
   assert await form.locator('[name=desde]').input_value()==''
   await form.locator('[name=mes]').select_option('11')
   await p.wait_for_function("document.querySelectorAll('[data-ranking-worker]').length===1 && document.querySelector('[data-ranking-results]').textContent.includes('2026-11-19')")
   await box.locator('[data-ranking-worker]').click()
   detalle=await p.locator('#sf-result').inner_text()
   assert '19/11/2026' in detalle and '/01/2026' not in detalle,detalle
   await form.locator('[name=mes]').select_option('7');await p.wait_for_function("document.querySelector('[data-ranking-results]')?.textContent.includes('TESTUSER')");assert await box.locator('[data-ranking-results] tbody tr').count()==1;await form.locator('[name=mes]').select_option('1');await form.locator('[name=categoria]').select_option('Enfermería');await p.wait_for_function("document.querySelectorAll('[data-ranking-results] tbody tr').length===6");await form.locator('[name=unidad]').select_option('U1');await form.locator('[name=q]').fill('RANK10');await p.wait_for_function("document.querySelectorAll('[data-ranking-results] tbody tr').length===1&&document.querySelector('[data-ranking-results]').textContent.includes('RANK10')");assert await form.locator('[name=q]').get_attribute('inputmode')=='text';await box.get_by_role('button',name='Ver faltas',exact=True).click();await p.locator('#sf-result').get_by_role('heading',name='Faltas por quincena').wait_for();assert await p.locator('#sf-result .sicip-flow-kpi b').first.inner_text()=='12';assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors;await p.screenshot(path='/tmp/ranking-'+str(width)+'.png',full_page=True);await c.close();print('Control de Faltas '+str(width)+': top 10, mes/categoría/unidad/nombre y consulta individual correctos.',flush=True)
  await b.close()
asyncio.run(main())
