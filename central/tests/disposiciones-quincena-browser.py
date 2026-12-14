"""Completar y corregir la quincena después del alta. Sólo harness sintético."""
import asyncio
from playwright.async_api import async_playwright

HOST = 'http://127.0.0.1:8010'

async def main():
 async with async_playwright() as pw:
  browser = await pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
  for width in [1280, 390]:
   context = await browser.new_context(viewport={'width': width, 'height': 950})
   page = await context.new_page()
   errors = []
   page.on('pageerror', lambda e: errors.append(str(e)))
   await page.goto(HOST + '/login')
   await page.locator('input[type=text]').first.fill('TESTADMIN')
   await page.locator('input[type=password]').fill('PruebaSegura123!')
   await page.get_by_role('button', name='Iniciar Sesión', exact=True).click()
   await page.wait_for_function('SICIPCentral?.user && window.SICIPPersonal?.disposiciones')
   for office, initial in [('FUERZA', ''), ('RETIRO', '2026022')]:
    record = await page.evaluate("""async ({office, initial, width}) => {
     const cfg = await SICIPCentral.api('/api/disposiciones/config');
     return SICIPCentral.api('/api/disposiciones/registros', {method:'POST', body:JSON.stringify({
      uuid:crypto.randomUUID(), datos:{oficina:office, estado:'RECIBIDA',
       situacion:office==='FUERZA'?'ACTIVO':'JUBILADO', sin_matricula:office==='RETIRO',
       matricula:office==='FUERZA'?'TESTADMIN':'', nombre:'Persona sintética',
       numero_oficio:'QNA-EDICION-'+office+'-'+width, fecha_oficio:'',
       fecha_recepcion:cfg.hoy, fecha_gestion:cfg.hoy, fecha_compromiso:cfg.hoy,
       medio:'DIGITAL', tipo:'FAMILIAR', movimiento:'INCLUSION',
       quincena_inclusion:initial, beneficiario:'Beneficiaria sintética',
       tipo_beneficio:'355', observaciones:'Dato histórico que debe conservarse.'}})});
    }""", {'office': office, 'initial': initial, 'width': width})
    uid = record['uuid']
    await page.evaluate('(id)=>SICIPPersonal.disposiciones(null,id)', uid)
    panel = page.locator('[data-sicip-module-panel=disposiciones]')
    await panel.locator('[data-edit]').click()
    form = panel.locator('[data-disposicion]')
    field = form.locator('[name=quincena_inclusion]')
    assert await field.input_value() == initial
    assert not await field.get_attribute('placeholder')
    assert not await field.evaluate('(el)=>el.required')
    await field.fill('2026025')
    await page.wait_for_function("document.querySelector('[data-disposicion]').dataset.guardado==='incompleto'")
    unchanged = await page.evaluate('(id)=>SICIPCentral.api("/api/disposiciones/registros/"+id)', uid)
    assert unchanged['registro']['version'] == record['version']
    await field.fill('2026024')
    await page.wait_for_function("document.querySelector('[data-disposicion]').dataset.guardado==='guardado'")
    stored = await page.evaluate('(id)=>SICIPCentral.api("/api/disposiciones/registros/"+id)', uid)
    assert stored['registro']['datos']['quincena_inclusion'] == '2026024'
    assert stored['registro']['folio'] == record['folio']
    for key in ['beneficiario', 'tipo_beneficio', 'observaciones', 'fecha_recepcion']:
     assert stored['registro']['datos'][key] == record['datos'][key]
    assert len(stored['eventos']) == 2
    await form.get_by_role('button', name='Terminar edición', exact=True).click()
    await panel.locator('[data-filters]').wait_for()
    await page.reload()
    await page.wait_for_function('SICIPCentral?.user && window.SICIPPersonal?.disposiciones')
    await page.evaluate('(id)=>SICIPPersonal.disposiciones(null,id)', uid)
    await panel.locator('[data-edit]').click()
    assert await panel.locator('[name=quincena_inclusion]').input_value() == '2026024'
   assert not errors, errors
   await context.close()
   print(f'{width}: quincena vacía y existente editables en ambas oficinas; validación, guardado automático y persistencia sin alterar los demás datos.', flush=True)
  await browser.close()

asyncio.run(main())
