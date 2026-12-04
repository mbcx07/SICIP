"""Permiso puntual para trabajador y jefe; no concede las demás herramientas."""
import asyncio
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for user,width in [('TESTUSER',1280),('TESTJEFE',390)]:
   p=await b.new_page(viewport={'width':width,'height':950});await p.goto('http://127.0.0.1:8010/login');await p.locator('input[type=text]').first.fill(user);await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPCentral?.user');assert await p.evaluate('SICIPCentral.user.rol')==('TRABAJADOR' if user=='TESTUSER' else 'JEFE_SERVICIO')
   if width==390 and not await p.locator('[data-sicip-depto-btn]').is_visible():await p.locator('[aria-controls=sicip-sidebar]').click()
   await p.locator('[data-sicip-depto-btn]').click();await p.locator('[data-tools-toggle]').click();buttons=p.locator('[data-tools-sub] button');assert await buttons.count()==1;await buttons.first.click();await p.get_by_role('heading',name='Relación pagos de nivelación · Historial').wait_for();await p.locator('[data-new]').click();f=p.locator('[data-calc]');await f.locator('[name=matricula]').fill('TESTUSER');await f.locator('[data-worker]').click();await f.locator('[data-person] strong').wait_for();await f.locator('[name=categoria_titular]').fill('OFICIAL DE PERSONAL 80');await f.locator('[name=categoria_suplente]').fill('AUX UNIV DE OFICINAS 80');await f.locator('[name=antiguedad]').fill('7');await f.locator('[name=turno]').select_option('MV')
   for name in ['titular_61','suplente_61','crm']:await f.locator('[name='+name+']').select_option('NO')
   await f.get_by_role('button',name='Calcular y revisar').click();await f.get_by_role('heading',name='Revisión del cálculo',exact=True).wait_for();assert '1,492.44' in await f.locator('[data-result]').inner_text();assert await p.evaluate("fetch('/api/herramientas/casos?tipo=CONCEPTOS').then(r=>r.status)")==403;assert await p.evaluate("fetch('/api/herramientas/casos?tipo=REINTEGRO').then(r=>r.status)")==403;assert await p.evaluate("fetch('/api/admin/personal/catalogo').then(r=>r.status)")==403;await p.close();print(user+': acceso desde menú y cálculo de Nivelación sin cambiar rol; otros módulos privados rechazados.')
  await b.close()
asyncio.run(main())
