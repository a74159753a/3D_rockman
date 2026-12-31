"""Start npm run dev first. Pass the local Vite URL as the first argument."""
import base64
from pathlib import Path
from shutil import which
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page()
    page.goto(sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173/')
    data = page.evaluate("async () => (await import('/tools/characters/atlas.js')).bake()")
    assert data.startswith('data:image/webp;base64,')
    path = Path(__file__).resolve().parents[2] / 'public' / 'battle.webp'
    path.write_bytes(base64.b64decode(data.split(',')[1]))
    print(path, path.stat().st_size)
    browser.close()
