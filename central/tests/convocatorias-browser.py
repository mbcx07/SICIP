"""Vacancy announcements are separate from replacement planning and physical registration."""
import asyncio,json,hashlib
from pathlib import Path
from playwright.async_api import async_playwright
H='http://127.0.0.1:8010'
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);errors=[]
  async def campaign(route):
   response=await route.fetch()
   data=await response.json()
   data['servidor']=1797465600000
   for row in data['convocatorias']:
    row['estado']='CERRADA' if row['fin']<'2026-12-17' else 'PROXIMAMENTE'
   await route.fulfill(response=response,json=data)
  async def login(mat,width=390):
   c=await b.new_context(viewport={'width':width,'height':900},accept_downloads=True);await c.route('https://**/*',lambda r:r.abort());await c.route('**/api/convocatorias',campaign);p=await c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));await p.goto(H+'/login');await p.locator('input[type=text]').first.fill(mat);await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPCentral?.user');return c,p
  async def api(p,path):return await p.evaluate('(p)=>SICIPCentral.api(p)',path)
  c,p=await login('TESTUSER');home=p.locator('[data-home-convocatorias]');await home.locator('.conv-card').nth(14).wait_for();assert await home.locator('.conv-card').count()==15;assert 'presencial' in await home.inner_text();access=await p.evaluate('SICIPCentral.user.accesos');assert 'cuadros.postular' not in access
  async with p.expect_download() as item:await home.locator('[download="2026.03.214.pdf"]').click()
  download=await item.value;path=await download.path();seed=json.loads(Path('central/src/convocatorias-seed.json').read_text());assert hashlib.sha256(Path(path).read_bytes()).hexdigest()==seed[-1]['sha256']
  await home.locator('[data-conv="1046"]').click();panel=p.locator('[data-convocatorias-panel]');await panel.locator('[data-conv-list]').wait_for();detail=panel.locator('[data-plaza="1046"]');assert await detail.get_attribute('open') is not None;assert 'Perfil 4' in await detail.inner_text();assert await panel.locator('input[type=file]').count()==0;assert 'no registra una inscripción' in await panel.inner_text();await panel.locator('[data-conv-search]').fill('5909');print('Búsqueda visible:',await panel.locator('[data-plaza]:visible').count(),flush=True);assert await panel.locator('[data-plaza]:visible').count()==1;assert await panel.locator('[data-plaza="5909"]').is_visible();assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await p.screenshot(path='/tmp/convocatorias-movil.png');print('Inicio móvil: 15 avisos, PDF original descargable, requisitos por plaza y registro presencial sin habilitar postulaciones.',flush=True)
  ca,a=await login('TESTADMIN',1280);before=await api(a,'/api/cuadros/TESTADMIN');await a.wait_for_function('window.SICIPCuadros');await a.evaluate('SICIPCuadros.showMiCuadro()');await a.get_by_role('button',name='Editar perfil del puesto',exact=True).click(timeout=20000);selector=a.locator('[data-cuadro-perfil]');await selector.wait_for();await selector.locator('option[value="2026.03.194"]').wait_for(state='attached');await selector.select_option('2026.03.194');assert await a.locator('textarea').first.input_value()==seed[0]['escolaridad_texto'];assert 'Tres años' in await a.locator('textarea').nth(1).input_value();await a.get_by_role('button',name='Guardar perfil del puesto',exact=True).click();await selector.wait_for(state='detached');after=await api(a,'/api/cuadros/TESTADMIN');assert after['candidatos']==before['candidatos'];assert after['escolaridadRequerida']==seed[0]['escolaridad_texto'];assert after['experienciaRequerida']==seed[0]['experiencia_texto'];assert len(after['candidatos'])==1;assert not errors,errors;print('Cuadro: perfil elegido explícitamente, requisitos guardados en nube y candidato existente conservado; no se crea inscripción a vacante.',flush=True);await b.close()
asyncio.run(main())
