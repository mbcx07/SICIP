"""Local synthetic UI checks: administration, shared budget, signers and exact quincena."""
import asyncio,json,os
from pathlib import Path
from playwright.async_api import async_playwright
SNAP=json.loads(Path(os.environ.get('SICIP_TEST_SNAPSHOT','/workspace/sicip-env/central-snapshot-full.json')).read_text());Z=next(z for z in SNAP['plazas']if z['ocupante_matricula'] and z['puesto'].startswith(('20','21')) and z['tipo_plaza_codigo']=='11' and z['horario_codigo']=='104');P=next(p for p in SNAP['personas']if p['matricula']!=Z['ocupante_matricula'] and p['tipo_contratacion_clave']=='08')
async def login(context,user):
 p=await context.new_page();await p.goto('http://127.0.0.1:8010');await p.locator('input[type=text]').first.fill(user);await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPContratacion');return p
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);admin=await b.new_context(viewport={'width':1440,'height':1000});p=await login(admin,'TESTADMIN');errors=[];p.on('pageerror',lambda e:errors.append(str(e)));await p.evaluate("window.SICIPModuleHost.showReact();history.pushState({},'', '/admin?seccion=coberturas');dispatchEvent(new PopStateEvent('popstate'))");await p.locator('[data-jornada]').wait_for(timeout=20000)
  f=p.locator('[data-jornada]');vals={'nombre':'Jornada autorizada de prueba','quincena':'2026015','unidad':'Unidad de prueba','categorias':P['puesto_padron'],'horas':'8','presupuesto':'50000'}
  for k,v in vals.items():await f.locator('[name='+k+']').fill(v)
  await f.locator('[name=estado]').select_option('AUTORIZADA');await f.get_by_role('button',name='Guardar catálogo',exact=True).click();await p.locator('[data-j-status]').get_by_text('Catálogo guardado.',exact=True).wait_for();print('Catálogo administrativo guardado.',flush=True)
  tf=p.locator('[data-tab]');await tf.locator('[name=quincena]').fill('2026015');await tf.locator('[name=nombre]').fill('Tabulador de prueba 2026015');await tf.locator('[name=datos]').fill(json.dumps([{'puesto':P['puesto_padron'],'descripcion':'Prueba','sueldo_nuevo':100,'c011':100}]));await tf.locator('[data-publish]').click();await p.locator('[data-t-status]').get_by_text('Versión publicada',exact=False).wait_for();await p.locator('[data-t-list]').get_by_text('Tabulador de prueba 2026015',exact=True).first.wait_for();print('Tabulador publicado desde Administración.',flush=True)
  await p.set_viewport_size({'width':390,'height':844});assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');await p.set_viewport_size({'width':1440,'height':1000});await p.screenshot(path='/workspace/sicip-env/contratacion-admin-v6.png',full_page=True)
  jefe=await b.new_context(viewport={'width':1440,'height':1000});j=await login(jefe,'TESTJEFE');j.on('pageerror',lambda e:errors.append(str(e)));await j.evaluate('window.SICIPContratacion.open()');form=j.locator('[data-coverage-form]');await form.wait_for();assert await form.locator('[data-signer=jefe] [data-picked]').inner_text()=='Sin firmante seleccionado'
  await form.locator('[data-type=TIEMPO_EXTRA]').click()
  await form.locator('[data-route]').select_option('programa')
  await form.locator('[name=inicio]').fill('2026-08-01');await form.locator('[name=fin]').fill('2026-08-02')
  await form.locator('[name=unidad]').fill('Unidad de prueba');await form.locator('[name=servicio]').fill('Servicio de prueba')
  opt=form.locator('[name=jornada_id] option',has_text='Jornada autorizada de prueba')
  await opt.wait_for(state='attached')
  await form.locator('[name=jornada_id]').select_option(await opt.get_attribute('value'))
  await form.locator('[name=validado]').check();await form.locator('[data-next]').click()
  picker=form.locator('[data-picker=suplente]');await picker.locator('input').fill(P['matricula']);await picker.get_by_role('option').filter(has_text=P['matricula']).click()
  await form.locator('[data-signer=jefe] [data-picked]').get_by_text(Z['ocupante_matricula'],exact=False).wait_for(state='attached')
  await form.locator('[data-signer=dependencia] [data-picked]').get_by_text(P['matricula'],exact=False).wait_for(state='attached')
  await form.locator('[name=horario_codigo]').select_option('104')
  assert await form.locator('[name=horas_dia]').is_visible()
  rates=json.loads((Path(__file__).resolve().parents[1]/'src/cobertura-costos.json').read_text())
  cost=rates[P['puesto_padron']]['hora']*16
  await form.locator('[data-balance]').get_by_text(f'{cost:,.2f}',exact=False).wait_for()
  assert await form.locator('[name=motivo]').input_value()=='JORNADA_AUTORIZADA'
  await form.locator('[data-back]').click()
  await form.locator('[name=inicio]').fill('2025-08-01');await form.locator('[name=inicio]').dispatch_event('change')
  await j.get_by_text('No está cargada la base de la quincena 2025015',exact=False).wait_for()
  await form.get_by_role('button',name='Guardar borrador',exact=True).click()
  await form.locator('[data-error]').get_by_text('Carga la base de la quincena detectada',exact=False).wait_for()
  assert not errors,errors;print('Firmantes recordados, saldo visible y base faltante bloqueada.',flush=True)
  calc=await admin.new_page();await calc.goto('http://127.0.0.1:8010/fuerza-trabajo/calculadora-nivelacion.html');await calc.locator('#syncStatus').get_by_text('Tabulador publicado para quincena 2026015',exact=False).wait_for(timeout=45000);assert await calc.locator('#tabuladorSelect option:checked').get_attribute('value')!='referencia-no-publicada'
  await calc.locator('#quincena').fill('2026014');await calc.locator('#quincena').dispatch_event('change');await calc.locator('#syncStatus').get_by_text('No hay tabulador publicado para 2026014',exact=False).wait_for();assert await calc.locator('#tabuladorSelect option:checked').get_attribute('value')=='referencia-no-publicada'
  print('Administración integrada, catálogo autorizado, presupuesto visible, tabulador por quincena, firmas recordadas por trabajador y base ausente bloqueada.');await b.close()
asyncio.run(main())
