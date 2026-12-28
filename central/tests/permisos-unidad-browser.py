"""Servidor local de pruebas con SICIP_TEST_GESTOR=1 y cuentas sintéticas."""
import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        page = await browser.new_page()
        await page.route('https://**/*', lambda r: r.abort())
        page.set_default_timeout(8000)
        await page.goto('http://127.0.0.1:8010/login')
        await page.locator('input[type=text]').first.fill('TESTADMIN')
        await page.locator('input[type=password]').fill('PruebaSegura123!')
        await page.get_by_role('button', name='Iniciar Sesión', exact=True).click()
        await page.locator('[data-gestor-unidad]').click()
        panel = page.locator('[data-sicip-module-panel=permisos-unidad]')
        await panel.locator('[name=matricula]').fill('TESTUSER')
        consultar = panel.get_by_text('Consultar permisos')
        await consultar.click()
        permiso = panel.locator('input[value="personal.faltas"]')
        inicial = await permiso.is_checked()
        for valor in (not inicial, inicial):
            await permiso.set_checked(valor)
            assert not await panel.locator('input[value^="administracion."]').count()
            await panel.get_by_text('Guardar permisos').click()
            await panel.get_by_text('Permisos guardados para', exact=False).wait_for()
            await consultar.click()
            assert await permiso.is_checked() == valor
        await browser.close()

asyncio.run(main())
