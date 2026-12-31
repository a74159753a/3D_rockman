"""Smoke-test real button clicks in the standalone ZIP with and without WebGL."""
import json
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
    # Verify real decoded signal, including audio embedded as data URLs.
    page.evaluate("""() => {
      window.Audio = class extends Audio {
        constructor() {super(); window.dialogue = this}
      }
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function(node,...args) {
        if (node instanceof AudioDestinationNode && this instanceof DynamicsCompressorNode) {
          const meter = this.context.createAnalyser()
          connect.call(this, meter)
          const samples = new Float32Array(meter.fftSize)
          window.hasSignal = () => {
            meter.getFloatTimeDomainData(samples)
            return samples.some(v=>Math.abs(v)>.001)
          }
        }
        return connect.call(this,node,...args)
      }
    }""")
    page.set_content(html)
    page.click('[data-options]')
    page.locator('#voice-rate').press('ArrowRight')
    page.locator('#fx-volume').press('ArrowLeft')
    assert page.inner_text('#rate-value') == '1.00×'
    assert page.inner_text('#fx-value') == '75%'
    if webgl:
        page.click('#sample-sound')
        page.click('#sample-voice')
        page.wait_for_function('window.hasSignal?.() && dialogue.currentTime > .1')
        page.click('#options [data-voice]')
        assert page.locator('#sample-voice').is_disabled()
        page.click('#options [data-voice]')
    page.keyboard.press('Escape')
    assert page.evaluate('dialogue.paused')
    page.locator('#enter').click()
    page.click('[data-difficulty=hard]')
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
        assert '困難' in page.inner_text('.stage')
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
    if not webgl:
        # This origin has no persistent storage. Export and re-import a
        # portable save, then launch the saved encounter, not a new mission.
        page.click('#hangar [data-records]')
        with page.expect_download() as event:
            page.click('#export')
        save = json.loads(event.value.path().read_text())
        assert save['data']['unit'] == 2
        assert save['data']['delivery'] == 1 and save['data']['effectsVolume'] == .75
        assert save['data']['difficulty'] == 'hard'
        # Check imported saves with missing preferences and upgrade allocations.
        del save['data']['difficulty'], save['data']['times']
        del save['data']['training']
        save['data'].update(cleared=list(range(9)), checkpoint={
            'level': 9, 'unit': 2, 'seconds': 20, 'chips': [0, 2, 3], 'core': 'tide',
        })
        save['data']['midpoint'] = {
            'level': 1, 'unit': 0, 'seconds': 9, 'chips': [0, 1], 'core': 'wind', 'difficulty': 'easy',
        }
        page.set_input_files('#save-file', {
            'name': 'test.json', 'mimeType': 'application/json', 'buffer': json.dumps(save).encode(),
        })
        page.locator('#save-status', has_text='存檔已合併').wait_for()
        page.keyboard.press('Escape')
        page.click('#train')
        assert page.inner_text('#points') == '9 / 9'
        for row in page.locator('.upgrade').all():
            row.locator('button').last.click()
        assert '已啟用' in page.inner_text('#passive-name')
        page.click('#apply')
        page.click('#continue-mid')
        assert '簡單' in page.inner_text('.stage')
        page.locator('#interact', has_text='進入密室').click()
        page.locator('#route-status', has_text='冷卻水道').wait_for()
        page.keyboard.press('e')
        page.locator('#interact', has_text='進入密室').wait_for()
        assert page.inner_text('#total') == '02'
        page.keyboard.press('Escape')
        page.click('#select')
        page.click('#continue-arena')
        page.click('#skip')
        page.locator('#boss', has_text='1 / 3').wait_for()
        assert '普通' in page.inner_text('.stage')
        assert '穿星光軌' in page.inner_text('#weakness')
        assert page.inner_text('#total') == '03'
        assert '潮汐護盾' in page.inner_text('#active-core')
        assert '星芒散射' in page.inner_text('#special-meter')
        page.keyboard.press('k')
        page.wait_for_function('document.querySelector("#special-meter b").textContent.includes("s")')
        page.keyboard.press('Escape')
        page.click('#select')
        page.click('#hangar [data-records]')
        with page.expect_download() as exported:
            page.click('#export')
        updated = json.loads(exported.value.path().read_text())
        assert updated['data']['training'][2] == [1, 1, 1]
        print('Passed legacy save, upgrades, special weapon and arena resume', flush=True)
    assert not errors, errors
    browser.close()


if __name__ == '__main__':
    with ZipFile(ROOT / 'downloads/SkyRelay-Blue.zip') as archive:
        html = archive.read('SkyRelay-Blue.html').decode()
    with sync_playwright() as pw:
        for enabled in [False, True]:
            exercise(pw.chromium, html, enabled)
