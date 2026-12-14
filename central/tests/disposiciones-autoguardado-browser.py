"""Guardado real del formulario, reintento con respuesta perdida y campos preservados. Sólo harness sintético."""
import asyncio
from playwright.async_api import async_playwright
H='http://127.0.0.1:8010'
async def main():
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for width in [1280,390]:
   c=await browser.new_context(viewport={'width':width,'height':950});p=await c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   await p.goto(H+'/login');await p.locator('input[type=text]').first.fill('TESTADMIN');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPPersonal?.disposiciones&&SICIPCentral?.user')
   if width==390 and not await p.locator('[data-sicip-depto-btn]').is_visible():await p.locator('[aria-controls=sicip-sidebar]').click()
   await p.locator('[data-sicip-depto-btn]').click();await p.locator('[data-personal-disposiciones]').click();panel=p.locator('[data-sicip-module-panel=disposiciones]');await panel.locator('[data-new]').click();f=panel.locator('[data-reception]');ref='AUTO-'+str(width);today=await f.locator('[name=fecha_recepcion]').input_value()
   await f.locator('[name=oficina]').select_option('FUERZA');await f.locator('[name=numero_oficio]').fill(ref);await f.locator('[name=quincena_inclusion]').fill('2026022');await f.locator('[name=fecha_compromiso]').fill(today);assert not await f.locator('[name=fecha_oficio]').evaluate('(e)=>e.required');await p.wait_for_function("document.querySelector('[data-reception]').dataset.guardado==='guardado'")
   rows=await p.evaluate('(ref)=>SICIPCentral.api("/api/disposiciones/registros?q="+ref)',ref);assert rows['resumen']['total']==1;record=rows['registros'][0];uid=record['uuid'];assert record['datos']['fecha_oficio']=='';assert record['datos']['quincena_inclusion']=='2026022'
   await f.locator('[name=observaciones]').fill('Recepción registrada sin conocer la fecha del oficio.');await p.wait_for_function("document.querySelector('[data-reception]').dataset.guardado==='guardado'");await f.get_by_role('button',name='Terminar recepción',exact=True).click();await panel.locator('[data-edit]').click();f=panel.locator('[data-disposicion]');assert await f.locator('[data-movimiento] select').evaluate_all('(es)=>es.map(e=>e.name)')==['tipo','movimiento'];assert await f.locator('[data-movimiento] input').evaluate_all('(es)=>es.map(e=>e.name)')==['quincena_inclusion'];assert await f.locator('[name=quincena_inclusion]').input_value()=='2026022'
   for name in ['tipo_beneficio','beneficiario','mes_inclusion','fecha_inicio','fecha_inclusion','fecha_gestion']:assert await f.locator('[name='+name+']').count()==0,name
   await f.locator('[name=tipo]').select_option('FAMILIAR');await f.locator('[name=movimiento]').select_option('ACTUALIZACION_CUENTA');await p.wait_for_function("document.querySelector('[data-disposicion]').dataset.guardado==='guardado'");stored=await p.evaluate('(id)=>SICIPCentral.api("/api/disposiciones/registros/"+id)',uid);assert stored['registro']['datos']['movimiento']=='ACTUALIZACION_CUENTA';assert stored['registro']['datos']['quincena_inclusion']=='2026022';assert stored['registro']['folio']==record['folio']
   # The first PUT is slow; text entered while it is in flight must become the next save.
   seen=asyncio.Event();release=asyncio.Event();first=True
   async def delay(route):
    nonlocal first
    if route.request.method=='PUT' and first:
     first=False;seen.set();await release.wait()
    await route.continue_()
   pattern='**/api/disposiciones/registros/'+uid;await p.route(pattern,delay);await f.locator('[name=observaciones]').fill('Primera nota');await asyncio.wait_for(seen.wait(),10);await f.locator('[name=observaciones]').fill('Nota definitiva mientras guarda');await f.locator('[name=numero_oficio]').fill(ref+'-CORREGIDO');release.set();await p.wait_for_function("document.querySelector('[data-disposicion]').dataset.guardado==='guardado'");await p.unroute(pattern,delay)
   stored=await p.evaluate('(id)=>SICIPCentral.api("/api/disposiciones/registros/"+id)',uid);assert stored['registro']['datos']['observaciones']=='Nota definitiva mientras guarda';assert stored['registro']['datos']['numero_oficio']==ref+'-CORREGIDO';assert stored['registro']['datos']['fecha_oficio']=='';count=len(stored['eventos'])
   # The server saves but the response is lost. Repeating must use the same request key.
   lost=True
   async def lose_response(route):
    nonlocal lost
    if route.request.method=='PUT' and lost:
     lost=False;await route.fetch();await route.abort('failed')
    else:await route.continue_()
   await p.route(pattern,lose_response);await f.locator('[name=observaciones]').fill('Nota confirmada después del reintento');await p.wait_for_function("document.querySelector('[data-disposicion]').dataset.guardado==='error'");assert 'Cambios sin guardar' in await f.locator('[data-save-status]').inner_text();await f.get_by_role('button',name='Reintentar guardado',exact=True).click();await p.wait_for_function("document.querySelector('[data-disposicion]').dataset.guardado==='guardado'");await p.unroute(pattern,lose_response);stored=await p.evaluate('(id)=>SICIPCentral.api("/api/disposiciones/registros/"+id)',uid);assert len(stored['eventos'])==count+1;assert stored['registro']['datos']['observaciones']=='Nota confirmada después del reintento';assert all(e['actor']=='TESTADMIN' for e in stored['eventos'])
   await f.locator('[name=observaciones]').fill('Cambio confirmado al salir del formulario');await panel.locator('[data-disposiciones-actions] [data-list]').click();await panel.locator('tbody tr').filter(has_text=ref+'-CORREGIDO').wait_for();await p.reload();await p.wait_for_function('SICIPCentral?.user&&window.SICIPPersonal?.disposiciones');stored=await p.evaluate('(id)=>SICIPCentral.api("/api/disposiciones/registros/"+id)',uid);assert stored['registro']['datos']['movimiento']=='ACTUALIZACION_CUENTA';assert stored['registro']['datos']['numero_oficio']==ref+'-CORREGIDO';assert stored['registro']['datos']['observaciones']=='Cambio confirmado al salir del formulario';assert not errors,errors;await c.close();print(f'{width}: alta sin fecha del oficio, guardado automático, edición durante guardado, reintento sin duplicar, datos históricos y folio preservados.',flush=True)
  await browser.close()
asyncio.run(main())
