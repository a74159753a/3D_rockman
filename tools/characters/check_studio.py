"""Exercise the packaged offline viewer, including a browser without WebGL 2."""
from pathlib import Path
from shutil import which
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]


def check_pixels(page):
    # Check the canvas itself so the static loading poster cannot pass this test.
    page.wait_for_function("""() => {
        const c = document.querySelector('#cpu')
        if (c.hidden || !document.querySelector('#poster').hidden) return false
        const pixels = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        let filled = 0
        const shades = new Set()
        for (let i = 0; i < pixels.length; i += 16) {
            if (pixels[i+3]) {
                filled++
                shades.add(pixels[i])
            }
        }
        return filled > 1000 && shades.size > 32
    }""")


def check_studio(chromium, html, webgl):
    browser = chromium.launch(
        executable_path=which('chromium'),
        args=['--enable-unsafe-swiftshader' if webgl else '--disable-webgl'],
    )
    page = browser.new_page(viewport={'width': 980, 'height': 680}, offline=True)
    page.set_default_timeout(120000)  # Software WebGL can be slow on headless CI.
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('request', lambda req: errors.append(req.url) if req.url.startswith('http') else None)
    if not webgl:
        # Exercise the decoder used on older Chromium versions.
        page.evaluate('Uint8Array.fromBase64 = undefined')
    page.set_content(html)
    page.locator('#status').wait_for(state='hidden')
    assert page.locator('#gpu').is_visible() == webgl
    page.click('#talk')
    page.wait_for_function("parseFloat(document.querySelector('output').value) > .06")
    page.locator('input').fill('350')
    assert page.locator('#talk').get_attribute('aria-pressed') == 'true'
    page.wait_for_function("parseFloat(document.querySelector('output').value) > 1.6")
    page.click('#idle')
    if webgl:
        page.locator('#mode').click()
        check_pixels(page)
    else:
        check_pixels(page)
        # Damaged GLB must show a recovery action and allow another selection.
        page.evaluate("""() => {
          const data = document.querySelector('#data-edge')
          window.original = data.textContent
          data.textContent = 'AAAA'
        }""")
        page.locator('nav button').nth(1).click()
        page.locator('#retry').wait_for()
        assert '失敗' in page.locator('#notice').inner_text()
        page.evaluate("() => { document.querySelector('#data-edge').textContent = window.original }")
        for index, name in enumerate(['ray', 'edge', 'kite']):
            page.locator('nav button').nth(index).click()
            page.locator('#status').wait_for(state='hidden')
            assert page.locator('#save').get_attribute('download') == name + '.glb'
            check_pixels(page)
            page.click('#talk')
            page.wait_for_function("parseFloat(document.querySelector('output').value) > .06")
            page.click('#skill')
            if name == 'edge':
                page.locator('#combo').click()
                page.locator('#slow').click()
                assert page.locator('#combo').get_attribute('aria-pressed') == 'true'
            page.locator('input').fill('400')
            if name == 'edge':
                page.wait_for_function("parseFloat(document.querySelector('output').value) > 0.95")
            page.locator('#bones').click()
            check_pixels(page)
            page.locator('#idle').click()
    assert not errors, errors
    browser.close()


if __name__ == '__main__':
    with ZipFile(ROOT / 'downloads/SkyRelay-Studio.zip') as archive:
        studio = archive.read('SkyRelay-Studio.html').decode()
    with sync_playwright() as pw:
        for enabled in [False, True]:
            check_studio(pw.chromium, studio, enabled)
            print(f'Offline studio passed (WebGL enabled = {enabled})')
