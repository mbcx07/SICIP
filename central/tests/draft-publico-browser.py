"""Public, unauthenticated catalog on desktop and mobile; no operational writes."""
import asyncio,json,sys
from pathlib import Path
from playwright.async_api import async_playwright
HOST=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8012'
OUT=Path('/workspace/sicip-env/draft-20261201');OUT.mkdir(exist_ok=True)
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for width in [1280,390]:
   c=await b.new_context(viewport={'width':width,'height':900},user_agent='Mozilla/5.0');p=await c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   if HOST.startswith('http://127.'):
    await c.route('**/api/public/draft-2026',lambda r:r.fulfill(status=200,content_type='application/json',body=(OUT/'public-api.json').read_text()))
   await p.goto(HOST+'/draft-2026/',wait_until='domcontentloaded');await p.get_by_role('heading',name='IMSS Baja California Sur').wait_for(timeout=30000)
   assert '/login' not in p.url
   assert await p.locator('input[type=password]').count()==0
   assert await p.locator('body').evaluate('(e)=>e.scrollWidth<=innerWidth+1')
   await p.screenshot(path=str(OUT/f'draft-inicio-{width}.png'))
   await p.get_by_role('button',name='Explorar Plazas y Sedes').click();search=p.get_by_role('textbox',name='Buscar especialidad o localidad');await search.fill('radiodiagn');await p.get_by_role('heading',name='Radiodiagnóstico',exact=True).first.wait_for();await p.get_by_role('button',name='Detalles',exact=True).first.click();await p.get_by_role('dialog',name='Detalles de plaza').wait_for();await p.get_by_role('button',name='Cerrar detalles de plaza').click()
   await search.fill('NO EXISTE ESTA ESPECIALIDAD');await p.get_by_role('status').filter(has_text='No se encontraron plazas').wait_for();await search.fill('');await p.screenshot(path=str(OUT/f'draft-catalogo-{width}.png'))
   assert not errors,errors
   assert await p.locator('body').evaluate('(e)=>e.scrollWidth<=innerWidth+1')
   assert not await c.cookies(), 'El portal público no debe crear sesión'
   print(f'Draft {width}: sin sesión, presentación, catálogo, búsqueda, detalles y resultado vacío correctos.',flush=True);await c.close()
  # Failure is explicit and recovery works; never show fallback initial vacancies.
  c=await b.new_context();p=await c.new_page();attempt=0
  async def reply(route):
   nonlocal attempt
   attempt+=1
   if attempt==1:await route.fulfill(status=503,content_type='application/json',body=json.dumps({'error':'Fuente no disponible temporalmente.'}))
   else:await route.fulfill(status=200,content_type='application/json',body=(OUT/'public-api.json').read_text())
  await c.route('**/api/public/draft-2026',reply);await p.goto(HOST+'/draft-2026/',wait_until='domcontentloaded');await p.get_by_role('alert').wait_for();await p.get_by_role('button',name='Volver a intentar').click();await p.get_by_role('heading',name='IMSS Baja California Sur').wait_for();assert attempt==2;await c.close();await b.close()
asyncio.run(main())
