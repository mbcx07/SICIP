"""Synthetic local end-to-end workflow reconstructed from the supplied workbook."""
import asyncio,json,os
from pathlib import Path
import fitz
from playwright.async_api import async_playwright
SNAP=json.loads(Path(os.environ.get('SICIP_TEST_SNAPSHOT','/workspace/sicip-env/central-snapshot-full.json')).read_text());Z=next(z for z in SNAP['plazas']if z['puesto'][:2] in ('20','21') and z['ocupante_matricula'] and z['tipo_plaza_codigo']=='11' and z['horario_codigo']=='104');P=next(p for p in SNAP['personas']if p['matricula']!=Z['ocupante_matricula'] and p['tipo_contratacion_clave']=='08' and p['puesto_padron'][:6]==Z['puesto'][:6]);REF={'titular':Z['ocupante_matricula'],'plaza':Z['plaza_id'],'suplente':P['matricula']}
async def login(context,user):
 page=await context.new_page();await page.goto('http://127.0.0.1:8010/');await page.locator('input[type=text]').first.fill(user);await page.locator('input[type=password]').fill('PruebaSegura123!');await page.get_by_role('button',name='Iniciar Sesión',exact=True).click();await page.locator('[data-coverage-new]').wait_for(state='attached',timeout=45000);return page
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);context=await browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True);await context.route('https://**/*',lambda r:r.abort());page=await login(context,'TESTJEFE');errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  await page.locator('[data-sicip-jefe-servicio-root]>button').click();await page.locator('[data-coverage-new]').click();form=page.locator('[data-coverage-form]');await form.wait_for(timeout=45000)
  panel=page.locator('[data-sicip-module-panel=contratacion]')
  assert await panel.locator('[data-new]').get_attribute('aria-pressed')=='true'
  opciones=form.locator('.cg-options button')
  assert await opciones.count()==4
  for width in (390,1440):
   await page.set_viewport_size({'width':width,'height':900})
   assert await opciones.evaluate_all('''buttons=>buttons.every(b=>{
    const css=getComputedStyle(b)
    return css.textAlign==='center' && css.justifyContent==='center' && css.alignItems==='center' && b.scrollWidth<=b.clientWidth
   })''')
  print('Cuatro solicitudes centradas en celular y escritorio.')
  await form.locator('[data-type=CONTRATO]').click()
  assert not await form.locator('[data-vacante]').count()
  vacant=next(z['plaza_id'] for z in SNAP['plazas'] if not z['ocupante_matricula'] and z['puesto'].startswith(('20','21')) and z['tipo_plaza_codigo']=='11')
  titular=form.locator('[data-picker=titular]')
  await titular.locator('input').fill(vacant)
  await titular.get_by_role('option').filter(has_text='Plaza vacante '+vacant+' ·').click()
  assert await form.locator('[name=plaza]').input_value()==vacant
  assert await form.locator('[name=motivo]').input_value()=='PLAZA_VACANTE'
  await form.locator('select[name=motivo]').select_option('VACACIONES')
  async def persona(role):
   picker=form.locator('[data-picker='+role+']');await picker.locator('input').fill(REF[role]);await picker.get_by_role('option').filter(has_text=REF[role]).click()
  await persona('titular')
  await form.locator('select[name=plaza]').select_option(REF['plaza'])
  await form.locator('[name=inicio]').fill('2026-08-01');await form.locator('[name=fin]').fill('2026-08-15')
  for day in ['0','6']:await form.locator('[data-rest=titular][value="'+day+'"]').check()
  assert await form.locator('[data-next]').is_disabled()
  assert await form.get_by_role('alert').filter(has_text='El sábado es descanso del titular.').is_visible()
  await form.locator('[name=inicio]').fill('2026-08-03')
  assert await form.locator('[data-next]').is_enabled()
  await form.get_by_text('Ausencias y documentos del mes').wait_for()
  await form.locator('[name=validado]').check();await form.locator('[data-next]').click()
  await persona('suplente')
  assert not await form.locator('[data-rest=suplente]').first.is_visible()
  assert not await form.locator('select[name=horario_codigo]').is_visible()
  assert not await form.locator('[name=horas_dia]').is_visible()
  assert not await form.locator('[name=horario]').is_editable()
  assert await form.locator('[name=horario]').input_value()==Z['horario'].strip()
  await form.get_by_text('Ausencias del periodo').wait_for()
  await form.locator('[data-next]').click()
  for role,mat in [('jefe',REF['titular']),('dependencia',REF['suplente'])]:
   root=form.locator('[data-signer='+role+']');await root.locator('input').fill(mat);await root.get_by_role('option').filter(has_text=mat).click()
  assert await form.locator('[data-calendar]').count()==0
  assert 'Gasto estimado' in await form.locator('[data-cost]').text_content()
  await form.get_by_role('button',name='Guardar borrador',exact=True).click();await page.get_by_text('Borrador C-000001 guardado.',exact=False).wait_for();await page.reload();await page.locator('[data-coverage-new]').wait_for(state='attached');await page.evaluate("window.SICIPContratacion.open(null,'list')");await page.get_by_role('button',name='Abrir',exact=True).first.click();await form.wait_for();assert await form.locator('[name=inicio]').input_value()=='2026-08-03';assert await form.locator('[data-rest=titular]:checked').count()==2
  assert await panel.locator('[data-list]').get_attribute('aria-pressed')=='true'
  await page.set_viewport_size({'width':390,'height':844});assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await page.set_viewport_size({'width':1440,'height':1000});print('Captura recuperada: titular, plaza, suplente, tipo, motivo, periodo y descansos; borrador persistente.',flush=True)
  await form.get_by_text('Ausencias y documentos del mes').wait_for()
  await form.locator('[name=validado]').check();await form.locator('[data-next]').click()
  await form.get_by_text('Ausencias del periodo').wait_for();await form.locator('[data-next]').click()
  await form.locator('[data-send]').click();assert await page.get_by_role('button',name='Autorizar',exact=True).count()==0
  frame=page.frame_locator('dialog[open] iframe');await frame.get_by_text('EJEMPLAR DEL TRABAJADOR',exact=False).wait_for();assert await frame.locator('.slip').count()==2;assert await frame.get_by_text('1A74-009-100',exact=False).count()>0;await page.locator('dialog[open] [data-close]').click();await page.screenshot(path='/workspace/sicip-env/contratacion-desktop.png');await page.set_viewport_size({'width':390,'height':844});assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await page.screenshot(path='/workspace/sicip-env/contratacion-mobile.png');print('Solicitud enviada, impresión de sustitución y vista móvil sin desborde.',flush=True)
  desk=await browser.new_context(viewport={'width':1440,'height':1000});await desk.route('https://**/*',lambda r:r.abort());admin=await login(desk,'TESTADMIN');admin.on('pageerror',lambda e:errors.append(str(e)));admin.on('dialog',lambda d:d.accept());await admin.locator('[data-sicip-depto-btn]').click();await admin.locator('[data-coverage-inbox]').click();await admin.get_by_role('button',name='Abrir',exact=True).first.click();assert not await admin.locator('[data-action=AUTORIZAR],[data-action=DEVOLVER],[data-received]').count()
  await admin.evaluate("async()=>{const t=document.createElement('div');t.id='recepcion-test';document.body.prepend(t);await window.SICIPRecepcion.buscar('C-000001',t)}")
  recibo=admin.locator('#recepcion-test')
  assert await recibo.locator('[data-receive],[data-revision]').count()==3,await recibo.inner_text()
  await recibo.locator('[data-revision=AUTORIZAR]').click()
  await recibo.get_by_text('AUTORIZADA',exact=False).wait_for()
  await admin.get_by_role('button',name='Ver historial',exact=True).click();await admin.locator('[data-event-list]').get_by_text('AUTORIZAR',exact=False).wait_for()
  # Generate an actual PDF from the same HTML the application's preview prints.
  html=await admin.evaluate("async()=>{const r=await fetch('/api/contratacion').then(r=>r.json());return window.SICIPContratacion.printHTML(r.solicitudes[0]);}");preview=await desk.new_page();await preview.set_content(html);await preview.locator('.qr img').first.evaluate('(img)=>img.decode()');await preview.add_script_tag(path='/workspace/SICIP/central/public/vendor/jsQR.js');decoded=await preview.locator('.qr img').first.evaluate('''img=>{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const pixels=ctx.getImageData(0,0,c.width,c.height);return window.jsQR(pixels.data,c.width,c.height)?.data;}''');assert decoded=='C-000001',decoded;assert await preview.locator('.qr').first.evaluate('''el=>{const box=el.getBoundingClientRect(),cell=el.closest('td.title').getBoundingClientRect(),img=el.querySelector('img').getBoundingClientRect();return box.top>cell.top+2&&box.bottom<cell.bottom-2&&box.right<cell.right-2&&Math.abs(img.width-10*96/25.4)<1;}''');assert await preview.locator('table').first.evaluate('(h)=>h.scrollWidth<=h.clientWidth+1');await preview.pdf(path='/workspace/sicip-env/cobertura-prueba.pdf',format='Letter',print_background=True,prefer_css_page_size=True);pdf=fitz.open('/workspace/sicip-env/cobertura-prueba.pdf');assert len(pdf)==1,len(pdf);text=''.join(p.get_text()for p in pdf);assert text.count('C-000001')>=2 and 'AUTORIZADA'in text and 'EJEMPLAR DEL TRABAJADOR'in text and 'EJEMPLAR DE PERSONAL'in text;await preview.close();print('Personal: revisión, autorización, auditoría y PDF con corte y calendario de origen.',flush=True)
  await admin.get_by_role('button',name='Bandeja de coberturas',exact=True).first.click()
  async with admin.expect_download() as d:await admin.get_by_role('button',name='Exportar registros mostrados',exact=True).click()
  assert (await d.value).suggested_filename.endswith('.csv');assert not errors,errors;print('Exportación y cero errores JavaScript no controlados.',flush=True)
  async def presupuesto_simulado(route):
   response=await route.fetch()
   data=await response.json()
   data['presupuesto']={'unidades':[{'clave':'03AA01','nombre':'Unidad de prueba','datos':{'2027':{'NIVELACION':[125000]*12}}}],'gasto':[{'quincena':'2027001','tipo':'NIVELACION','clave':'03AA01','centavos':15000}],'sinClave':0}
   await route.fulfill(response=response,json=data)
  await admin.route('**/api/contratacion/gastos-unidad',presupuesto_simulado)
  await admin.locator('[data-coverage-new]').evaluate('(el)=>el.click()')
  chart=admin.locator('.gasto-unidad')
  await chart.locator('[data-gu-unidad]').wait_for(timeout=12000)
  assert await chart.locator('button[data-mes]').count()==12
  await chart.locator('[data-pres-tipo]').select_option('NIVELACION')
  assert await chart.locator('[data-pres-detalle] tbody tr').count()==12
  assert '1,100.00' in await chart.locator('[data-pres-detalle] tbody tr').first.inner_text()
  for w in (390,1440):
   await admin.set_viewport_size({'width':w,'height':900})
   await chart.locator('[data-mes="8"]').evaluate('(el)=>el.click()')
   assert await chart.locator('[data-mes="8"]').get_attribute('aria-pressed')=='true'
   assert await chart.evaluate('(c)=>c.scrollWidth<=c.clientWidth+1')
  await admin.locator('[data-type=NIVELACION]').evaluate('(el)=>el.click()')
  assert await admin.locator('[data-niv]').count()==10
  print('Gráfica mensual y selector de unidades en móvil y escritorio.')
  await page.set_viewport_size({'width':1440,'height':900})
  await page.locator('[data-coverage-new]').evaluate('(el)=>el.click()')
  await form.locator('[data-type=TIEMPO_EXTRA]').click()
  await persona('titular')
  await form.locator('select[name=plaza]').select_option(REF['plaza'])
  await form.locator('select[name=motivo]').select_option('VACACIONES')
  await form.locator('[name=inicio]').fill('2026-08-01')
  assert await form.locator('[name=fin]').get_attribute('max')=='2026-08-15'
  await form.locator('[name=fin]').fill('2026-08-16')
  assert await form.locator('[data-next]').is_disabled()
  assert await form.get_by_text('El periodo debe quedar en la misma quincena.',exact=False).is_visible()
  await form.locator('[name=fin]').fill('2026-08-03')
  assert await form.locator('[data-next]').is_enabled()
  await form.get_by_text('Ausencias y documentos del mes').wait_for()
  await form.locator('[name=validado]').check()
  await form.locator('[data-next]').click()
  await persona('suplente')
  await form.get_by_text('Ausencias del periodo').wait_for()
  await form.get_by_text('no tiene contrato autorizado vigente',exact=False).first.wait_for(timeout=5000)
  assert await form.locator('[data-next]').is_disabled()
  REF['suplente']=next(z['ocupante_matricula'] for z in SNAP['plazas'] if z.get('ocupante_matricula') and z.get('tipo_contratacion_codigo')=='2' and z.get('horario','').startswith('14.00 A 21.30') and sum(t.get('ocupante_matricula')==z['ocupante_matricula'] for t in SNAP['plazas'])==1)
  await persona('suplente')
  await form.get_by_text('Ausencias del periodo').wait_for()
  campo=form.locator('[name=horas_dia]')
  assert await campo.get_attribute('max')=='8'
  for val,blocked in [('8.01',True),('6.51',True),('6.5',False)]:
   await campo.fill(val)
   assert await form.locator('[data-next]').is_disabled()==blocked
   assert await campo.evaluate('el=>el.validity.valid')!=blocked
  print('Tiempo extra: bloqueo inmediato por jornada y quincena, 19.5 permitido.')
  await browser.close()
asyncio.run(main())
