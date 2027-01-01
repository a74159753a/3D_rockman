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
    assets = page.evaluate("async () => (await import('/tools/characters/atlas.js')).bake()")
    browser.close()

public = Path(__file__).resolve().parents[2] / 'public'
crew = assets['crew']
assert len(crew) == 3
files = {f'crew{i}.png': portrait for i, portrait in enumerate(crew)}
files.update({'pilot.png': crew[0], 'battle.webp': assets['sheet']})
for name, data in files.items():
    path = public / name
    assert data.startswith(f'data:image/{path.suffix[1:]};base64,')
    path.write_bytes(base64.b64decode(data.split(',')[1]))
    print(path, path.stat().st_size)
