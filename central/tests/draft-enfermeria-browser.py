"""Publicidad en Inicio para usuarios, sede BCS y vencimiento sin parpadeo. Sólo datos sintéticos."""
import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
H='http://127.0.0.1:8010';OUT=Path('/workspace/sicip-env/draft-enfermeria-20261211')
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for user,width in [('TESTUSER',1280),('TESTADMIN',390)]:
   c=await b.new_context(viewport={'width':width,'height':1000});p=await c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));stamp='2026-12-11T10:00:00-07:00';cached=None
   async def home(route):
    nonlocal cached
    if cached is None:cached=await (await route.fetch()).json()
    payload={**cached,'actualizado':stamp};await route.fulfill(status=200,json=payload)
   await p.route('**/api/inicio',home);await p.goto(H+'/login');await p.locator('input[type=text]').first.fill(user);await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();ad=p.locator('[data-home-draft-enfermeria]');await ad.locator('.home-draft-enfermeria').wait_for();assert await ad.is_visible();assert await p.locator('.home-draft-enfermeria').count()==1;assert 'Aula 2' in await ad.inner_text();assert 'Jefatura de Servicios de Desarrollo de Personal' in await ad.inner_text();assert 'LA PAZ' in await ad.inner_text();await ad.locator('summary').click();assert '16 de enero de 2027' in await ad.inner_text();await p.evaluate('window.noticeNode=document.querySelector("[data-home-draft-enfermeria]")');stamp='2026-12-11T10:01:00-07:00';await p.evaluate('dispatchEvent(new Event("focus"))');await p.wait_for_timeout(250);assert await p.evaluate('window.noticeNode===document.querySelector("[data-home-draft-enfermeria]")');assert await ad.locator('details').evaluate('(e)=>e.open');assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');
   if width==390:await ad.locator('summary').click()
   await ad.screenshot(path=str(OUT/f'aviso-{width}.png'))
   for value,hidden in [('2026-12-11T06:59:59Z',True),('2026-12-11T07:00:00Z',False),('2026-12-19T06:59:59Z',False),('2026-12-19T07:00:00Z',True),('2027-01-16T12:00:00-07:00',True)]:
    stamp=value
    async with p.expect_response('**/api/inicio'):await p.evaluate('dispatchEvent(new Event("focus"))')
    await p.wait_for_function('(v)=>document.querySelector(".home-sync")?.textContent.includes(new Date(v).toLocaleTimeString("es-MX"))',arg=value)
    await p.wait_for_function('(h)=>document.querySelector("[data-home-draft-enfermeria]").hidden===h',arg=hidden)
   await p.evaluate("async()=>{const m=await import('/sicip-central/draft-enfermeria-client.mjs');const n=document.createElement('section');n.id='aviso-vencimiento-prueba';document.body.append(n);m.montarDraftEnfermeria(n,{actualizado:'2026-12-19T06:59:59.950Z'});if(n.hidden)throw Error('El aviso venció antes de tiempo');}");await p.wait_for_function('document.querySelector("#aviso-vencimiento-prueba").hidden');assert not errors,errors;await c.close();print(f'{user} {width}: sede local, fechas, diseño, nodo estable y retiro automático al terminar el Draft verificados.',flush=True)
  await b.close()
asyncio.run(main())
