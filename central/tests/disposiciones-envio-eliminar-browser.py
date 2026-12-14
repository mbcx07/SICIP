"""Envío confirmado, quincena vacía y eliminación auditada. Sólo harness sintético."""
import asyncio
from playwright.async_api import async_playwright

HOST = 'http://127.0.0.1:8010'

async def main():
 async with async_playwright() as pw:
  browser = await pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
  for width in [1280, 390]:
   context = await browser.new_context(viewport={'width': width, 'height': 1000})
   page = await context.new_page()
   errors = []
   page.on('pageerror', lambda e: errors.append(str(e)))
   await page.goto(HOST + '/login')
   await page.locator('input[type=text]').first.fill('TESTADMIN')
   await page.locator('input[type=password]').fill('PruebaSegura123!')
   await page.get_by_role('button', name='Iniciar Sesión', exact=True).click()
   await page.wait_for_function('SICIPCentral?.user && window.SICIPPersonal?.disposiciones')
   record = await page.evaluate("""async width => {
    const cfg=await SICIPCentral.api('/api/disposiciones/config');
    const yesterday=new Date(Date.parse(cfg.hoy+'T12:00:00Z')-86400000).toISOString().slice(0,10);
    const r=await SICIPCentral.api('/api/disposiciones/registros',{method:'POST',body:JSON.stringify({uuid:crypto.randomUUID(),datos:{
     oficina:'FUERZA',estado:'RECIBIDA',situacion:'ACTIVO',matricula:'TESTADMIN',
     numero_oficio:'ENVIO-ELIMINAR-'+width,fecha_recepcion:yesterday,fecha_gestion:cfg.hoy,
     fecha_compromiso:yesterday,medio:'DIGITAL',tipo:'FAMILIAR',movimiento:'INFORMACION',quincena_inclusion:''}})});
    return SICIPCentral.api('/api/disposiciones/registros/'+r.uuid,{method:'PUT',body:JSON.stringify({
     request_key:crypto.randomUUID(),version:r.version,motivo:'Análisis listo, falta enviar a Jurídicos.',
     datos:{estado:'CONCLUIDA',analisis:'Oficio revisado.',conclusion:'Se preparó la respuesta.',fecha_conclusion:cfg.hoy}})});
   }""", width)
   uid, folio = record['uuid'], record['folio']
   assert record['semaforo']['color'] == 'ROJO'
   await page.evaluate('(id)=>SICIPPersonal.disposiciones(null,id)', uid)
   panel = page.locator('[data-sicip-module-panel=disposiciones]')
   await panel.locator('[data-edit]').click()
   form = panel.locator('[data-disposicion]')
   field = form.locator('[name=quincena_inclusion]')
   assert await field.input_value() == ''
   assert not await field.get_attribute('placeholder')
   await form.get_by_role('button', name='Terminar edición', exact=True).click()
   await panel.locator('[data-filters]').wait_for()
   await panel.locator('[data-disposiciones-actions] [data-list]').click()
   row = panel.locator('tbody tr').filter(has_text=folio)
   await row.wait_for()
   assert 'Pendiente de respuesta a Jurídicos' in await row.inner_text()
   check = row.locator('[data-respuesta-check]')
   assert not await check.is_checked()
   await check.check()
   reply = row.locator('[data-respuesta-inline]')
   await reply.locator('[data-reply-ref]').fill('Oficio de respuesta de prueba')
   # The regular ten-second refresh must preserve the reply being captured.
   await asyncio.sleep(10.5)
   assert await reply.locator('[data-reply-ref]').input_value() == 'Oficio de respuesta de prueba'
   stored = await page.evaluate('(id)=>SICIPCentral.api("/api/disposiciones/registros/"+id)', uid)
   assert stored['registro']['estado'] == 'CONCLUIDA'
   await reply.locator('[data-confirm-reply]').click()
   await row.locator('.dispo-signal-VERDE').wait_for()
   assert await check.is_checked() and await check.is_disabled()
   await row.get_by_role('button', name='Eliminar registro', exact=True).click()
   remove = row.locator('[data-remove-inline]')
   await remove.locator('[data-confirm-remove]').click()
   assert 'Describe el error' in await remove.locator('[data-remove-status]').inner_text()
   await remove.locator('[data-cancel-remove]').click()
   await row.get_by_role('button', name='Eliminar registro', exact=True).click()
   await remove.locator('[data-remove-reason]').fill('El caso se capturó en un expediente equivocado.')
   lost = True
   async def lose_response(route):
    nonlocal lost
    if route.request.method == 'PUT' and lost:
     lost = False
     await route.fetch()
     await route.abort('failed')
    else:
     await route.continue_()
   pattern = '**/api/disposiciones/registros/' + uid
   await page.route(pattern, lose_response)
   await remove.locator('[data-confirm-remove]').click()
   await remove.get_by_role('button', name='Reintentar eliminación', exact=True).wait_for()
   await remove.locator('[data-confirm-remove]').click()
   await row.wait_for(state='detached')
   await page.unroute(pattern, lose_response)
   stored = await page.evaluate('(id)=>SICIPCentral.api("/api/disposiciones/registros/"+id)', uid)
   assert stored['registro']['estado'] == 'ANULADA'
   assert stored['registro']['folio'] == folio
   assert len(stored['eventos']) == 4
   assert stored['eventos'][-1]['actor'] == 'TESTADMIN'
   assert 'expediente equivocado' in stored['registro']['datos']['motivo_eliminacion']
   await panel.locator('[name=estado]').select_option('ANULADA')
   await row.wait_for()
   assert 'Eliminado por error de captura' in await row.inner_text()
   await panel.locator('[data-disposiciones-actions] [data-new]').click()
   field = panel.locator('[data-reception] [name=quincena_inclusion]')
   assert await field.input_value() == '' and not await field.get_attribute('placeholder')
   assert not errors, errors
   await context.close()
   print(f'{width}: análisis pendiente, envío explícito en verde, quincena sin ejemplo y eliminación auditada con reintento sin duplicar.', flush=True)
  await browser.close()

asyncio.run(main())
