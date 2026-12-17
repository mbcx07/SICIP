"""Synthetic tests only: no records or messages in production."""
import asyncio,io,fitz,openpyxl
from pathlib import Path
from playwright.async_api import async_playwright
HOST='http://127.0.0.1:8010'
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);ctx=await b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True);await ctx.route('https://**/*',lambda r:r.abort());p=await ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  async def dialog(d):
   print('Dialog:',d.message,flush=True);await d.dismiss()
  p.on('dialog',dialog)
  await p.goto(HOST);await p.locator('input[type=text]').first.fill('TESTADMIN');await p.locator('input[type=password]').fill('PruebaSegura123!');await p.get_by_role('button',name='Iniciar Sesión',exact=True).click();await p.locator('[data-sicip-depto-btn]').click();await p.locator('[data-personal-vacaciones]').click();await p.locator('[data-program-guide][data-step="1"]').wait_for();print('identidad',flush=True)
  p.set_default_timeout(6000)
  for width in [1440,390]:
   await p.set_viewport_size({'width':width,'height':900})
   if width==390 and await p.locator("[aria-controls=sicip-sidebar][aria-expanded=true]").count():await p.locator("[aria-controls=sicip-sidebar]").first.click()
   await p.locator('[data-tab=madre]').click()
   await p.locator('[data-vac-view] input').fill('TESTUSER')
   await p.locator('[data-vac-view] [role=option]').filter(has_text='TESTUSER').first.click()
   box=p.locator('[data-roles-madre]')
   await box.wait_for()
   assert await box.locator('article').count()==2
   assert '16/08/2027 al 27/08/2027' in await box.inner_text()
   assert 'Concepto 048 sin ausencia' in await box.inner_text()
   assert await p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   await p.locator('[data-tab=tramite]').click()
   await p.locator('[data-program-guide] [name=matricula]').fill('TESTUSER')
   await p.locator('[data-program-guide] [role=option]').filter(has_text='TESTUSER').first.click()
   await p.locator('[data-identity] [data-roles-madre]').wait_for()
   print('Roles madre y programación',width,'OK')
  assert not errors,errors
  await b.close()
asyncio.run(main())
