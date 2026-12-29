"""Synthetic accounts and paginated padrón; never resets a production password."""
import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright
HOST='http://127.0.0.1:8010'
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);ctx=await b.new_context(viewport={'width':1440,'height':1000});await ctx.route('https://**/*',lambda r:r.abort());p=await ctx.new_page();errors=[];p.on('pageerror',lambda e:(errors.append(str(e)),print('JS:',str(e),flush=True)))
  async def api(path,method='GET',data=None):return await p.evaluate('(x)=>window.SICIPCentral.api(x.p,{method:x.m,...(x.d?{body:JSON.stringify(x.d)}:{})})',{'p':path,'m':method,'d':data})
  await p.goto(HOST);await p.locator('input[type=text]').first.fill('TESTADMIN');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.locator('nav.sidebar').wait_for();await p.evaluate("()=>{window.SICIPModuleHost?.showReact();history.pushState({},'', '/admin');dispatchEvent(new PopStateEvent('popstate'))}")
  await p.get_by_role('button',name='Personal y Plazas',exact=True).wait_for();await p.locator('.central-counts').wait_for();assert await p.get_by_role('button',name='Usuarios',exact=True).count()==0;assert await p.get_by_role('button',name='Roles / Módulos',exact=True).count()==0;assert await p.get_by_role('button',name='Cargar quincena',exact=True).count()==0;assert await p.locator('[type=file]').count()==0;assert await p.evaluate('(async()=> (await window.SICIPCentral.load()).personas.length)()')==1504
  await p.set_viewport_size({'width':520,'height':900})
  await p.reload()
  await p.locator('.central-counts').wait_for()
  await p.set_viewport_size({'width':1440,'height':1000})
  await p.locator('nav.sidebar').wait_for()
  await p.evaluate("""()=>{const m=document.querySelector('.sicip-shell-body>main');let box=m.parentNode;m.remove();const panel=document.createElement('section');panel.textContent='prueba';panel.dataset.sicipModulePanel='prueba';window.SICIPModuleHost.mount(panel);box.append(m)}""")
  await p.locator('main [data-sicip-module-panel=prueba]').wait_for()
  await p.locator('nav.sidebar').wait_for()
  await p.evaluate("SICIPModuleHost.showReact()")
  await p.goto(HOST+'/recepciones')
  await p.locator('nav.sidebar').wait_for()
  await p.reload()
  await p.locator('nav.sidebar').wait_for()
  await p.go_back()
  await p.locator('nav.sidebar').wait_for()
  await p.locator('.central-counts').wait_for()
  await p.locator('.central-filters [name=q]').fill('TESTUSER');await p.get_by_text('1 resultado(s)',exact=True).wait_for();await p.locator('[data-row="0"]').click();await p.locator('[data-access-tree]').wait_for();print('cuenta abierta',flush=True);assert await p.locator('[name=acceso][value="personal.vacaciones"]').count()==1;assert await p.locator('[name=acceso][value="personal.reclamaciones"]').count()==1;assert await p.locator('[name=acceso][value="jefe.cobertura.nueva"]').count()==1
  # Configure a worker's accessible public modules, preserving their role and credentials.
  while await p.locator('[name=acceso]:checked:not(:disabled)').count():
   before=await p.locator('[name=acceso]:checked:not(:disabled)').count();await p.locator('[name=acceso]:checked:not(:disabled)').first.uncheck();assert await p.locator('[name=acceso]:checked:not(:disabled)').count()<before
  await p.locator('[name=acceso][value=inicio]').check();await p.locator('[name=acceso][value="personal.normativas"]').check();await p.get_by_role('button',name='Guardar permisos',exact=True).click();await p.get_by_text('Permisos guardados en línea',exact=False).wait_for();saved=await api('/api/admin/personal/TESTUSER');assert saved['accesos']==['inicio','personal.normativas'];assert saved['rol']=='TRABAJADOR';print('permisos guardados',flush=True)
  # Reset confirms the exact person and gives an honest email outcome.
  await p.get_by_role('button',name='Reiniciar contraseña',exact=True).click();assert 'TESTUSER' in await p.locator('[data-reset-confirm]').inner_text();await p.get_by_role('button',name='Confirmar restablecimiento',exact=True).click();await p.get_by_text('Contraseña restablecida.',exact=False).wait_for();assert 'No tiene correo verificado' in await p.locator('[data-account-status]').inner_text();assert (await api('/api/admin/personal/TESTUSER'))['primerAcceso'];print('reset guardado',flush=True)
  await p.set_viewport_size({'width':390,'height':844});assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await p.screenshot(path='/workspace/sicip-env/admin-personal-mobile.png');await p.set_viewport_size({'width':1440,'height':1000})
  # Accounts absent from the old user list remain selectable from the full base.
  await p.locator('.central-filters [name=q]').fill('TESTNEW');await p.locator('tbody tr').filter(has=p.get_by_text('TESTNEW',exact=True)).wait_for();await p.locator('[data-row="0"]').click();await p.get_by_text('todavía no tiene cuenta',exact=False).wait_for();assert await p.locator('[data-reset-password]').is_disabled();await p.locator('[name=activo]').check();await p.get_by_role('button',name='Guardar permisos',exact=True).click();await p.get_by_text('Permisos guardados en línea',exact=False).wait_for();assert (await api('/api/admin/personal/TESTNEW'))['activo'];print('Padrón completo de 1504 matrículas, permisos individuales, cuenta nueva, reset y móvil comprobados.',flush=True)
  # Actual password and forced-change flag through a separate client, without touching real accounts.
  r=await ctx.request.post(HOST+'/api/login',data={'matricula':'TESTUSER','password':'TESTUSER'},headers={'Origin':HOST});assert r.status==200;d=await r.json();assert d['usuario']['primerAcceso'];await p.goto(HOST);await p.locator('nav.sidebar').wait_for();await p.locator('[data-sicip-depto-btn]').wait_for();await p.locator('[data-sicip-depto-btn]').click();await p.locator('[data-personal-normativas]').wait_for();assert await p.locator('[data-personal-vacaciones]').count()==0;assert await p.locator('[data-personal-pd44]').count()==0;status=await p.evaluate("async()=>{try{await window.SICIPCentral.api('/api/mis-tramites');return 200}catch(e){return e.status}}");assert status==403,status;assert not errors,errors;await b.close();print('Matrícula/matrícula, primer acceso y permisos efectivos comprobados.',flush=True)
asyncio.run(main())
