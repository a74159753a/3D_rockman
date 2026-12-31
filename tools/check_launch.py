"""Smoke-test real button clicks in the standalone ZIP with and without WebGL."""
from pathlib import Path
from shutil import which
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def exercise(chromium, html, webgl):
    browser = chromium.launch(
        executable_path=which('chromium'),
        args=['--enable-unsafe-swiftshader' if webgl else '--disable-webgl'],
    )
    page = browser.new_page(viewport={'width': 1100, 'height': 640}, offline=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda r: errors.append(r.url[:120]) if r.url.startswith('http') else None)
    page.set_default_timeout(60000)
    page.set_content(html)
    if not webgl:
        # Reject one startup before any view is committed. A second real
        # click must still start the simulation and the animation loop.
        page.evaluate("""() => {
          const decode = HTMLImageElement.prototype.decode
          HTMLImageElement.prototype.decode = function() {
            HTMLImageElement.prototype.decode = decode
            return Promise.reject(new Error('Test decode failure'))
          }
        }""")
        page.locator('#launch').click()
        page.locator('#launch-error').wait_for()
        assert page.locator('#hangar').is_visible()
        page.evaluate("""() => {
          window.AudioContext = class {constructor(){throw Error('Test audio unavailable')}}
        }""")
    for index in ([1, 0] if webgl else [0, 1, 2]):
        page.locator('#tiles button').nth(index).click()
        page.locator('#units button').nth(index).click()
        manual = webgl and index == 0
        page.locator('#compatible' if manual else '#launch').click()
        page.locator('#cinema').wait_for()
        assert not page.locator('#hangar').is_visible()
        if webgl and not manual:
            assert page.locator('#world').get_attribute('data-mode') == 'webgl'
            page.evaluate("""() => {
              const gl = document.querySelector('#world').getContext('webgl2')
              gl.getExtension('WEBGL_lose_context').loseContext()
            }""")
        page.locator('#world[data-mode="canvas"]').wait_for()
        page.locator('#skip').click()
        assert page.locator('#hint').is_visible()
        page.keyboard.down('d')
        page.keyboard.down('j')
        page.keyboard.press('Space')
        page.keyboard.press('Shift')
        page.wait_for_function("document.querySelector('.power i').style.transform !== 'scaleX(1)'")
        if index != 2:
            page.locator('#weapon').wait_for()
        page.keyboard.up('d')
        page.keyboard.up('j')
        page.keyboard.press('Escape')
        page.locator('#resume').wait_for()
        assert page.evaluate("""() => {
          const c = document.querySelector('#world')
          const ctx = c.getContext('2d')
          const pixels = ctx.getImageData(0, 0, c.width, c.height).data
          const shades = new Set()
          for(let i = 0; i < pixels.length; i+=160) shades.add(pixels[i])
          return shades.size > 64
        }""")
        page.locator('#select').click()
        page.locator('#hangar').wait_for()
        print(f'Passed WebGL={webgl}, pilot={index}, manual={manual}', flush=True)
    assert not errors, errors
    browser.close()


if __name__ == '__main__':
    with ZipFile(ROOT / 'downloads/SkyRelay-Blue.zip') as archive:
        html = archive.read('SkyRelay-Blue.html').decode()
    with sync_playwright() as pw:
        for enabled in [False, True]:
            exercise(pw.chromium, html, enabled)
