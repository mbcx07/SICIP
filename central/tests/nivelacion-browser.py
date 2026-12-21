from pathlib import Path
import asyncio
from playwright.async_api import async_playwright
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for width in [1280,390]:
   p=await b.new_page(viewport={'width':width,'height':950});await p.goto('http://127.0.0.1:8010/login');await p.locator('input[type=text]').first.fill('TESTADMIN');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPCentral?.user');await p.evaluate("SICIPHerramientas.open(null,'NIVELACION')")
   await p.get_by_role('button',name='Ver manual').click()
   viewer=p.get_by_role('dialog',name='Manual de nivelación')
   img=viewer.locator('img')
   for i in range(12):
    if i:await viewer.get_by_label('Página siguiente').click()
    await img.evaluate('e=>e.decode()')
    assert await img.evaluate('e=>e.naturalWidth===1200 && e.clientWidth>0')
   await viewer.get_by_text('Ampliar').click()
   await viewer.get_by_text('Ajustar').click()
   await viewer.locator('select').select_option('0')
   await viewer.locator('[data-sheet] a').first.click()
   assert await viewer.locator('select').input_value()=='1'
   await viewer.get_by_label('Índice').click()
   assert await viewer.locator('select').input_value()=='0'
   await viewer.screenshot(path=f'/tmp/visor{width}.png')
   async with p.expect_download() as event:
    await p.get_by_role('link',name='Descargar manual (PDF)').click()
   assert (await (await event.value).path()).read_bytes()==(Path(__file__).resolve().parents[1]/'public/manual-nivelacion.pdf').read_bytes()
   await viewer.get_by_text('Cerrar').click()
   await p.locator('[data-new]').click();f=p.locator('[data-calc]');assert await f.locator('[name=del],[name=al],[name=dias_pagar]').count()==0
   for name,value in [('dias','8'),('titular_50','200'),('suplente_50','200'),('titular_20','250'),('suplente_20','250')]:assert await f.locator('[name='+name+']').input_value()==value
   await f.locator('[name=matricula]').fill('TESTUSER');await f.locator('[data-worker]').click();await f.locator('[data-person] strong').wait_for();cfg=await p.evaluate("SICIPCentral.api('/api/herramientas/config')");rows=cfg['nivelacion']['filas']
   for name,cat in [('categoria_titular','OFICIAL DE PERSONAL    80'),('categoria_suplente','AUX UNIV DE OFICINAS   80')]:
    r=next(x for x in rows if x['categoria']==cat);await f.locator('[name='+name+']').fill(' '.join(cat.split()))
   await f.locator('[name=antiguedad]').fill('7');await f.locator('[name=turno]').select_option('MV')
   for name in ['titular_61','suplente_61','crm']:await f.locator('[name='+name+']').select_option('NO')
   await f.get_by_role('button',name='Calcular y revisar').click();await f.get_by_text('Revisión del cálculo',exact=True).wait_for();assert '1,492.44' in await f.locator('[data-result]').inner_text();await f.locator('[data-reviewed]').check();await f.locator('[data-save]').click();await p.locator('[data-print]').wait_for();assert 'undefined' not in await p.locator('[data-view]').inner_text();assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await p.screenshot(path=f'/workspace/sicip-env/nivelacion-{width}.png');await p.close();print(f'{width}: sin fechas, valores predeterminados correctos, cálculo y guardado central verificados.')
  await b.close()
asyncio.run(main())
