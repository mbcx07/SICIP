"""Alta y edición comparten datos, con confirmación explícita. Sólo servidor sintético."""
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
   page.set_default_timeout(5500)
   await page.evaluate('()=>SICIPPersonal.disposiciones(null)')
   panel = page.locator('[data-sicip-module-panel=disposiciones]')
   await panel.locator('[data-new]').click()
   form = panel.locator('[data-disposicion]')
   fields = "f=>Array.from(f.elements).filter(x=>x.name&&x.offsetWidth).map(x=>x.name)"
   names = await form.evaluate(fields)
   assert names == ['oficina','numero_oficio','fecha_recepcion','matricula','nombre','beneficiario','movimiento','quincena_inclusion','fecha_compromiso'], names
   await form.locator('[name=oficina]').select_option('RETIRO')
   await form.locator('[name=numero_oficio]').fill('SIMPLE-'+str(width))
   await form.locator('[name=nombre]').fill('Persona sintética')
   await form.locator('[name=beneficiario]').fill('Beneficiario sintético')
   await form.locator('[name=movimiento]').select_option('INCLUSION')
   await form.locator('[name=fecha_compromiso]').fill(await form.locator('[name=fecha_recepcion]').input_value())
   await form.locator('[data-sent]:enabled').wait_for()
   await form.locator('[type=submit]').click()
   row=panel.locator('tbody tr').filter(has_text='SIMPLE-'+str(width))
   await row.locator('[data-edit-row]').click()
   assert await form.evaluate(fields)==names
   assert await form.locator('[name=beneficiario]').input_value()=='Beneficiario sintético'
   await form.locator('[data-sent]').check()
   await form.locator('[name=respuesta_referencia]').fill('Correo de prueba')
   await page.wait_for_timeout(900)
   assert await form.locator('[data-sent]').is_enabled()
   await form.locator('[type=submit]').click()
   await row.locator('.dispo-signal-VERDE').wait_for()
   assert not errors,errors
   print(width,'OK')
   await context.close()
  await browser.close()

asyncio.run(main())
