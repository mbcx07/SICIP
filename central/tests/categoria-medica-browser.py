"""Consulta compartida: categoría médica, filtros combinados y paginación. Sólo padrón sintético."""
import asyncio
from playwright.async_api import async_playwright
H='http://127.0.0.1:8010'
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for width in [1280,390]:
   c=await b.new_context(viewport={'width':width,'height':950});p=await c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));await p.goto(H+'/login');await p.locator('input[type=text]').first.fill('TESTADMIN');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('SICIPCentral?.user');await p.evaluate('SICIPCentral.open()');panel=p.locator('[data-sicip-central-panel]');f=panel.locator('form.central-filters')
   async def total(n):await panel.locator('[data-total]').get_by_text(f'{n} resultado(s)',exact=True).wait_for()
   await total(56);assert await f.locator('[name=categoria] option').count()==3;await f.locator('[name=categoria]').select_option('MNF');await total(52);await panel.locator('[data-next]').click();assert await panel.locator('tbody tr').count()==2;assert 'Página 2 de 2' in await panel.locator('[data-page]').inner_text();await f.locator('[name=categoria]').select_option('MF');await total(2);assert 'Página 1 de 1' in await panel.locator('[data-page]').inner_text()
   await f.locator('[name=occupied]').select_option('yes');await total(1);assert 'MF001' in await panel.locator('tbody').inner_text();await f.locator('[name=tc]').select_option('08');await total(0);await f.locator('[name=occupied]').select_option('no');await total(1);assert 'MF002' in await panel.locator('tbody').inner_text();await f.locator('[name=q]').fill('MF002');await total(1)
   await f.locator('[name=scope]').select_option('plazas');await total(0);await f.locator('[name=tc]').select_option('');await f.locator('[name=q]').fill('');await total(1);assert '202' in await panel.locator('tbody').inner_text();await f.locator('[name=categoria]').select_option('MNF');await total(1);assert '302' in await panel.locator('tbody').inner_text();await f.locator('[name=occupied]').select_option('yes');await total(1);assert '301' in await panel.locator('tbody').inner_text();await f.locator('[name=q]').fill('201');await total(0);await f.locator('[name=categoria]').select_option('MF');await total(1);assert '201' in await panel.locator('tbody').inner_text();await f.locator('[name=q]').fill('');await f.locator('[name=occupied]').select_option('');await f.locator('[name=tc]').select_option('02');await total(2)
   assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth+2');assert not errors,errors;await c.close();print(f'{width}: MF/MNF separados, categoría vigente prioritaria, personas y plazas ocupadas/vacantes, contratación, búsqueda y paginación combinados.',flush=True)
  await b.close()
asyncio.run(main())
