"""Prueba local con el servidor sintético de SICIP en el puerto 8010."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as w:
 b=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page();p.set_default_timeout(6000);p.on('pageerror',lambda e:print('Error',str(e)[:180]))
 p.goto('http://127.0.0.1:8010/login');p.locator('input[type=text]').first.fill('TESTADMIN');p.locator('input[type=password]').first.fill('PruebaSegura123!');p.get_by_role('button',name='Iniciar Sesión',exact=True).click();p.wait_for_function('window.SICIPCentral?.user');p.wait_for_timeout(1500)

 p.get_by_text('Departamento de Personal',exact=True).first.click();p.locator('[data-personal-confianza]').click()
 f=p.locator('[data-sicip-module-panel=confianza]')
 if os.getenv('SICIP_TEST_CB_UNIDADES'):
  f.locator('[data-act=unidades]').click()
  f.locator('select[name=clave]').select_option('03HF26')
  assert f.locator('[name=nombre]').input_value()=='HOSPITAL GENERAL DE SUBZONA MF 26'
  f.locator('[name=nombre]').fill('Unidad editada de prueba')
  f.get_by_text('Guardar nombre').click()
  f.get_by_text('Nombre guardado',exact=False).wait_for()
  f.locator('[data-act=nuevo]').click()
 f.locator('[name=m]').fill('TESTADMIN')
 f.locator('[role=option]').first.click()
 f.locator('[name=p]').fill('99999')
 f.get_by_text('No se encontró la plaza',exact=False).wait_for()
 f.locator('[name=p]').fill('00102')
 f.locator('[data-lookup]').filter(has_text='Plaza 102').wait_for()
 f.get_by_role('button',name='Registrar movimiento nominal').click()
 if os.getenv('SICIP_TEST_CB_UNIDADES'):
  assert f.locator('[name=unidad]').input_value()=='Unidad editada de prueba'
  assert f.locator('[name=descripcion]').input_value()=='DEPARTAMENTO DE CONSERVACION'
 assert 'Completa' in f.locator('[data-feedback]').inner_text()
 for k,v in dict(inicio='2027-01-01',unidad='Unidad de prueba',categoria='N51 JEFE SERVICIO UMH 80',puesto='DO.PM.CPAS.4.1.6 JEFE DE SERVICIO DE GINECO-OBSTETRICIA').items():f.locator('[name='+k+']').fill(v)
 f.locator('[name=sueldo]').fill('12578.88')
 f.locator('details').filter(has_text='Candidato y procedencia').locator('summary').click()
 origen=f.locator('[name=procedencia]'); modalidad=f.locator('[name=modalidadOrigen]')
 assert origen.locator('option').all_text_contents()[1:]==['Confianza B','Base','Otra']
 origen.select_option('Confianza B')
 assert modalidad.is_visible() and modalidad.evaluate('el=>el.required')
 modalidad.select_option('Interina')
 for valor in ['Base','Otra']:
  origen.select_option(valor)
  assert not modalidad.is_visible() and modalidad.input_value()==''
 origen.select_option('Confianza B')
 f.locator('[name=sueldoOrigen]').fill('$10,500.5')
 f.locator('[name=numero]').fill('SCMCB-03/2027/002')
 f.locator('details').filter(has_text='Firmas').locator('summary').click()
 f.locator('[name=jefe]').fill('DR. ADRIAN BERNARDO RODRIGUEZ PACHECO')
 assert f.locator('[name=numero]').input_value()=='2027/002'
 f.locator('[name=tipo]').select_option('INTERINO')
 f.get_by_role('button',name='Registrar movimiento nominal').click()
 assert 'Modalidad de Confianza B' in f.locator('[data-feedback]').inner_text()
 modalidad.select_option('Definitiva')
 f.get_by_role('button',name='Registrar movimiento nominal').click()
 f.locator('[data-feedback]').filter(has_text='registrado').wait_for()
 for t in ['CB14','CB15']:
  f.locator('[data-act='+t+']').click();p.wait_for_timeout(500);
  d=p.locator('dialog[open]').last;assert d.locator('[data-print]').is_enabled()
  frame=d.locator('iframe').element_handle().content_frame();frame.evaluate('window.print=()=>{}')
  assert frame.locator('[data-qr-propuesta]').count()==int(t=='CB14')
  if t=='CB14':
   assert frame.get_by_text('SCMCB-03/2027/002',exact=True).count()==1
   for amount in ['$12,578.88','$10,500.50']:
    assert frame.get_by_text(amount,exact=True).count()==1
   assert frame.get_by_text('Nombre y Firma',exact=True).count()==1
   assert frame.evaluate('''async()=>{const img=document.querySelector('main img');await img.decode();
    const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
    return ctx.getImageData(1500,100,1,1).data[3]===0 && ctx.getImageData(0,0,1,1).data[3]===255;}''')
  else:assert frame.locator('main img').get_attribute('src').endswith('cb15.png')
  d.locator('[data-print]').click();p.wait_for_timeout(300);assert not d.locator('[data-status]').inner_text();d.locator('[data-close]').click()
 f.locator('[data-act=log]').click();f.locator('tbody tr').first.wait_for();print('Impresiones',f.locator('tbody tr').count());assert f.locator('tbody tr').count()>=2
 f.locator('[data-act=lista]').click();f.locator('[data-act=edit]').first.click()
 assert origen.input_value()=='Confianza B' and modalidad.input_value()=='Definitiva'
 assert f.locator('[name=sueldo]').input_value()=='$12,578.88'
 assert f.locator('[name=sueldoOrigen]').input_value()=='$10,500.50'
 f.locator('[name=sueldo]').fill('13000')
 f.locator('[name=unidad]').fill('Cambio');f.get_by_text('Guardar cambios').click();f.locator('[data-feedback]').filter(has_text='registrado').wait_for()
 f.locator('[data-act=lista]').click();f.get_by_text('Cambio').wait_for()
 with p.expect_download() as dl:f.locator('[data-act=excel]').click()
 print(dl.value.suggested_filename);p.on('dialog',lambda d:d.accept());f.locator('[data-act=del]').first.click();f.get_by_text('Cambio').wait_for(state='detached');print('OK')
