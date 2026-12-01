"""DRAFT BCS management uses synthetic local data only."""
import asyncio,json,zipfile
from pathlib import Path
from playwright.async_api import async_playwright
H='http://127.0.0.1:8010';OUT=Path('/workspace/sicip-env/draft-bcs-modulo-20261201')
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for width in [1280,390]:
   c=await b.new_context(viewport={'width':width,'height':1000},accept_downloads=True);await c.route('https://**/*',lambda r:r.abort());p=await c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   await p.goto(H+'/login');await p.locator('input[type=text]').first.fill('TESTADMIN');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPCentral?.user');
   if width==390:await p.locator('[aria-controls=sicip-sidebar]').click()
   await p.get_by_role('button',name='DRAFT BCS',exact=True).wait_for();await p.get_by_role('button',name='DRAFT BCS',exact=True).click();await p.locator('[data-draft-view=admin]').click();frame=p.frame_locator('iframe[title="DRAFT BCS · Administración"]');await frame.get_by_role('heading',name='DRAFT BCS',exact=True).wait_for();await frame.get_by_role('button',name='Contactos',exact=True).click();email=frame.locator('input[type=email]').first;await email.fill('nuevo'+str(width)+'@example.test');save=frame.get_by_role('button',name='Guardar cambios en la nube',exact=True);assert await save.is_enabled();await save.click();await frame.get_by_role('status').filter(has_text='Cambios guardados en la nube').wait_for();assert await save.is_disabled();d=await p.evaluate("SICIPCentral.api('/api/public/draft')");assert d['contacts'][0]['email']=='nuevo'+str(width)+'@example.test'
   # Change the very same zone counter used by public details.
   await frame.get_by_role('button',name='Suplentes por zona',exact=True).click();await frame.locator('input[type=number]').fill('3' if width==1280 else '4');await frame.get_by_role('button',name='Registrar',exact=True).click();await save.click();await frame.get_by_role('status').filter(has_text='Cambios guardados en la nube').wait_for();d=await p.evaluate("SICIPCentral.api('/api/public/draft')");assert d['vacancyCounts']['1']['suplentes']==(3 if width==1280 else 4)
   await frame.get_by_role('button',name='Localidades',exact=True).click();await frame.get_by_label('Nombre de la localidad',exact=True).fill('Localidad sintética '+str(width));await frame.get_by_role('button',name='Preparar localidad',exact=True).click();await save.click();await frame.get_by_role('status').filter(has_text='Cambios guardados en la nube').wait_for()
   await frame.get_by_role('button',name='Reportes',exact=True).click();await frame.get_by_role('button',name='Descargar PowerPoint (.pptx)',exact=False).wait_for();
   async with p.expect_download(timeout=30000) as download:
    await frame.get_by_role('button',name='Descargar PowerPoint (.pptx)',exact=False).click()
   file=await download.value;path=OUT/('reporte-'+str(width)+'.pptx');await file.save_as(path);assert zipfile.is_zipfile(path)
   await p.screenshot(path=str(OUT/f'modulo-{width}.png'));assert not errors,errors;assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await c.close();print(f'{width}: módulo en menú SICIP, permisos, guardado de contacto/localidad/08 conectado a publicidad y exportación PowerPoint reales en harness sintético.',flush=True)
  # A normal employee cannot see the module or fetch its private data.
  c=await b.new_context();await c.route('https://**/*',lambda r:r.abort());p=await c.new_page();await p.goto(H+'/login');await p.locator('input[type=text]').first.fill('TESTUSER');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPCentral?.user');assert await p.locator('[data-draft-bcs-root]').count()==0;status=await p.evaluate("fetch('/api/draft-bcs/state').then(r=>r.status)");assert status==403;await c.close();await b.close()
asyncio.run(main())
