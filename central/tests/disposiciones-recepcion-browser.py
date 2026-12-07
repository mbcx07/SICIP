"""Recepción de noviembre capturada después: vista previa, PDF y Excel. Sólo harness sintético."""
import asyncio
from pathlib import Path
import fitz,openpyxl
from playwright.async_api import async_playwright
HOST='http://127.0.0.1:8010';OUT=Path('/workspace/sicip-env/disposiciones-solo-recepcion-20261207');OUT.mkdir(exist_ok=True)
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for width in [1280,390]:
   c=await b.new_context(viewport={'width':width,'height':950},timezone_id='America/Mazatlan');p=await c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   await p.goto(HOST+'/login');await p.locator('input[type=text]').first.fill('TESTADMIN');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.wait_for_function('window.SICIPPersonal?.disposiciones&&window.SICIPCentral?.user')
   if width==390 and not await p.locator('[data-sicip-depto-btn]').is_visible():await p.locator('[aria-controls=sicip-sidebar]').click()
   await p.locator('[data-sicip-depto-btn]').click();await p.locator('[data-personal-disposiciones]').click();panel=p.locator('[data-sicip-module-panel=disposiciones]');await panel.locator('[data-new]').click();f=panel.locator('[data-reception]');ref='RECEPCION-NOV-'+str(width)
   await f.locator('[name=oficina]').select_option('FUERZA');await f.locator('[name=numero_oficio]').fill(ref);await f.locator('[name=fecha_recepcion]').fill('2026-11-20');await f.locator('[name=fecha_compromiso]').fill('2026-11-25');await f.get_by_role('button',name='Terminar recepción',exact=True).click();await panel.locator('[data-edit]').wait_for()
   await p.evaluate("async(width)=>SICIPCentral.api('/api/disposiciones/registros',{method:'POST',body:JSON.stringify({uuid:crypto.randomUUID(),datos:{oficina:'RETIRO',numero_oficio:'FUERA-'+width,fecha_recepcion:'2026-10-20',fecha_gestion:'2026-11-21',fecha_compromiso:'2026-11-24',medio:'DIGITAL'}})})",width)
   async def delay_previous(route):
    await asyncio.sleep(0.8);await route.continue_()
   await p.route('**/api/disposiciones/informe?quincena=2026023',delay_previous)
   await panel.locator('[data-report]').click();f=panel.locator('[data-report-form]');await f.locator('[name=anio]').select_option('2026');await f.locator('[name=quincena]').select_option('2026022');await panel.locator('[data-issue]:not([disabled])').wait_for();await asyncio.sleep(1);assert await panel.locator('[data-issue]').is_enabled();assert '16/11/2026 al 30/11/2026' in await panel.locator('[data-preview]').inner_text();assert await panel.locator('[data-preview] tbody tr').count()==(1 if width==1280 else 2);assert '0 gestiones' in await panel.locator('[data-preview]').inner_text()
   await panel.locator('[data-issue]').click();await panel.locator('[data-print]').wait_for();frame=p.frame_locator('.sicip-document-viewer iframe');await frame.locator('#sicip-paper').wait_for();assert ref in await frame.locator('body').inner_text();assert '20/11/2026' in await frame.locator('body').inner_text();html=await frame.locator('html').evaluate('(e)=>"<!doctype html>"+e.outerHTML');await p.locator('.sicip-document-viewer [data-close]').click()
   async with p.expect_download() as event:await panel.locator('[data-excel]').click()
   xlsx=OUT/f'recepcion-noviembre-{width}.xlsx';await (await event.value).save_as(xlsx);w=openpyxl.load_workbook(xlsx,read_only=True);rows=list(w['Disposiciones'].values);headers=list(rows[0]);assert any(row[headers.index('No. oficio')]==ref and row[headers.index('Fecha recepción')]=='2026-11-20' for row in rows[1:]);assert w['Gestiones'].max_row==1;assert 'Persona a quien se aplica el descuento' in headers;assert 'Persona afectada' not in headers
   paper=await c.new_page();await paper.goto(HOST+'/sicip-central/print-empty.html');await paper.set_content(html);await paper.emulate_media(media='print');pdf=OUT/f'recepcion-noviembre-{width}.pdf';await paper.pdf(path=str(pdf),prefer_css_page_size=True,print_background=True);doc=fitz.open(pdf);text=''.join(pg.get_text() for pg in doc);assert ref in ''.join(text.split()) and '20/11/2026' in text and '0 gestiones' in text;assert doc[0].rect.width>doc[0].rect.height;assert not errors,errors;await c.close();print(f'{width}: recepción de noviembre capturada después incluida en consulta, PDF y Excel, selección automática, impresión directa y sin casos de otra quincena.',flush=True)
  await b.close()
asyncio.run(main())
