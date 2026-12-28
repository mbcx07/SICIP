"""Recepción con envío inmediato y relación diaria. Usar únicamente con el servidor local sintético SICIP_TEST_RECEPCION=1."""
import asyncio
from playwright.async_api import async_playwright
H='http://127.0.0.1:8010'
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);errors=[]
  async def login(mat,width=1280):
   c=await b.new_context(viewport={'width':width,'height':1000});await c.route('https://**/*',lambda r:r.abort());p=await c.new_page();p.set_default_timeout(7000);p.on('pageerror',lambda e:errors.append(str(e)));await p.goto(H+'/login');await p.locator('input[type=text]').first.fill(mat);await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPCentral?.user&&window.SICIPDocumentos');return c,p
  async def api(p,path,method='GET',data=None):return await p.evaluate('(v)=>SICIPCentral.api(v.path,{method:v.method,...(v.data?{body:JSON.stringify(v.data)}:{})})',dict(path=path,method=method,data=data))
  ca,a=await login('TESTADMIN');await a.goto(H+'/recepciones');await a.locator('#sicip-recep-selector').wait_for();await a.get_by_text('Registrar manualmente',exact=True).click();await a.wait_for_function("document.querySelector('#sicip-recep-tipo')?.options.length>1");cats=(await api(a,'/api/recepcion/catalogo'))['categorias'];cat=next(c for c in cats if c.get('subtipos'));await a.locator('#sicip-recep-tipo').select_option(cat['label']);await a.locator('#sicip-recep-subtipo').select_option(cat['subtipos'][0]);await a.locator('#sicip-recep-folio').fill('OF-DERIVA-01');await a.locator('#sicip-recep-fecha-inicio').fill('2026-11-17');await a.locator('#sicip-recep-dias').fill('1');assert await a.locator('#sicip-recep-fecha-termino').input_value()=='2026-11-17';await a.locator('#sicip-recep-trab-buscar').fill('TESTUSER');await a.locator('#sicip-recep-trab-resultados [role=option]').first.click()
  await a.locator('[data-elegir] input').wait_for()
  await a.locator('[data-elegir] input').fill('TESTUSER')
  await a.locator('[data-elegir] [role=option]').first.click()
  await a.locator('#sicip-recep-guardar-btn').click()
  await a.locator('[data-resultado-derive]').filter(has_text='Remesa E-').wait_for()
  assert not await a.locator('[data-elegir] input').input_value()
  await a.locator('[data-destino-envio]').select_option('TESTUSER')
  await a.locator('[data-imprimir-dia]').click()
  frame=a.frame_locator('.sicip-document-viewer iframe')
  await frame.get_by_text('OF-DERIVA-01',exact=False).wait_for()
  assert await frame.locator('tbody tr').count()==1
  await a.locator('.sicip-document-viewer [data-close]').click()
  await a.evaluate('''async()=>{const target=document.createElement('div');target.id='test-qr';document.body.prepend(target);await SICIPRecepcion.buscar(JSON.stringify({folio:'P-000001'}),target)}''')
  qr=a.locator('#test-qr')
  await qr.locator('[data-validate-pass]').check()
  await qr.locator('[data-elegir] input').wait_for()
  await qr.locator('[data-elegir] input').fill('OOAD')
  await qr.locator('[data-receive]').click()
  await qr.locator('[data-resultado-derive]').filter(has_text='Remesa E-').wait_for()
  await a.locator('[data-destino-envio]').select_option('OOAD')
  await a.locator('[data-imprimir-dia]').click()
  await frame.get_by_text('P-000001',exact=False).wait_for()
  assert await frame.locator('tbody tr').count()==1
  await a.locator('.sicip-document-viewer [data-close]').click()
  btn=qr.locator('[data-cancelar-derivacion]')
  folio=await btn.get_attribute('data-cancelar-derivacion')
  a.once('dialog',lambda dialog:dialog.accept('Destino equivocado'))
  await btn.click()
  await qr.get_by_text('cancelada.',exact=False).wait_for()
  info=await api(a,'/api/recepcion/envios/'+folio)
  assert info['cancelado'] and not info['puede_cancelar']
  doc=info['documentos'][0]
  assert doc['estado_actual']==doc['snapshot']['estado'] and doc['custodio']==doc['snapshot']['custodio']
  assert not errors,errors
  await b.close()
  print('Derivación inmediata y reporte diario verificados')
asyncio.run(main())
