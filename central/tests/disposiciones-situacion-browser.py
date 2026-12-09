"""Situación visible sin tocar el selector: persistencia y cierre. Sólo harness sintético."""
import asyncio,sys
from playwright.async_api import async_playwright
H='http://127.0.0.1:8010';anterior='--formulario-anterior' in sys.argv
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for width in [1280,390]:
   c=await b.new_context(viewport={'width':width,'height':950});p=await c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));await p.goto(H+'/login');await p.locator('input[type=text]').first.fill('TESTADMIN');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('SICIPCentral?.user&&window.SICIPPersonal?.disposiciones')
   for office,situation,mat in [('FUERZA','','TESTADMIN'),('RETIRO','JUBILADO','')]:
    record=await p.evaluate("async(arg)=>{const cfg=await SICIPCentral.api('/api/disposiciones/config');return SICIPCentral.api('/api/disposiciones/registros',{method:'POST',body:JSON.stringify({uuid:crypto.randomUUID(),datos:{oficina:arg[0],situacion:arg[1],matricula:arg[2],sin_matricula:!arg[2],nombre:arg[2]?'':'Persona jubilada sintética',estado:'RECIBIDA',tipo:'FAMILIAR',movimiento:'CANCELACION',numero_oficio:'SITUACION-'+arg[0]+'-'+arg[3],fecha_oficio:cfg.hoy,fecha_recepcion:cfg.hoy,fecha_gestion:cfg.hoy,fecha_compromiso:cfg.hoy,medio:'DIGITAL',beneficiario:'Beneficiario de prueba',quincena_inclusion:'2026023'}})})}",[office,situation,mat,width]);uid=record['uuid'];sent=[]
    def capture(req):
     if req.method=='PUT' and req.url.endswith('/registros/'+uid):sent.append(req.post_data_json)
    p.on('request',capture);await p.evaluate('(id)=>SICIPPersonal.disposiciones(null,id)',uid);panel=p.locator('[data-sicip-module-panel=disposiciones]');await panel.locator('[data-edit]').click();f=panel.locator('[data-disposicion]');assert await f.locator('[name=situacion]').input_value()==('ACTIVO' if office=='FUERZA' else 'JUBILADO');await f.locator('[name=situacion]').evaluate('(el)=>{window.situationChanges=0;el.addEventListener("change",()=>window.situationChanges++)}');today=await f.locator('[name=fecha_recepcion]').input_value()
    await f.locator('[name=estado]').select_option('CONCLUIDA');await f.locator('[name=analisis]').fill('Se verificó el oficio.');await f.locator('[name=conclusion]').fill('Se atendió la solicitud de cancelación.');await f.locator('[name=fecha_conclusion]').fill(today);await f.locator('[name=motivo]').fill('Nota de modificación sin cambiar la situación.');await p.wait_for_function("document.querySelector('[data-disposicion]').dataset.guardado==='guardado'");assert await p.evaluate('window.situationChanges')==0
    if office=='FUERZA':assert (not any('situacion' in x['datos'] for x in sent) if anterior else any(x['datos'].get('situacion')=='ACTIVO' for x in sent)),sent
    await f.get_by_role('button',name='Terminar edición',exact=True).click();await panel.locator('[data-edit]').wait_for();stored=await p.evaluate('(id)=>SICIPCentral.api("/api/disposiciones/registros/"+id)',uid);data=stored['registro']['datos'];assert data['situacion']==('ACTIVO' if office=='FUERZA' else 'JUBILADO');assert data['estado']=='CONCLUIDA';assert data['beneficiario']==record['datos']['beneficiario'];assert data['quincena_inclusion']=='2026023';assert stored['registro']['folio']==record['folio'];p.remove_listener('request',capture)
   assert not errors,errors;await c.close();print(f'{width} (formulario anterior={anterior}): Activo visible se guarda sin tocar el selector; Jubilado se conserva; cierre y datos históricos correctos.',flush=True)
  await b.close()
asyncio.run(main())
