// Build a self-contained, file:// compatible inspection tool, independent of the game.
import { build } from 'vite'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
const base = 'tools/characters/'
const bundle = await build({
  configFile: false,
  publicDir: false,
  build: { write: false, lib: { entry: base + 'viewer.js', formats: ['iife'], name: 'RigInspector' } },
})
const js = [bundle].flat()[0].output.find((o) => o.type === 'chunk').code
const crew = {}
for (const name of ['ray', 'edge', 'kite'])
  crew[name] = (await readFile('art/characters/' + name + '.glb')).toString('base64')
const page = (await readFile(base + 'view.html', 'utf8')).replace(
  '<script type="module" src="./viewer.js"></script>',
  () => '<script>window.crew=' + JSON.stringify(crew) + '</script><script>' + js + '</script>',
)
await mkdir('dist', { recursive: true })
const file = 'dist/SkyRelay-Studio.html'
await writeFile(file, page)
execFileSync('zip', ['-j', '-X', 'downloads/SkyRelay-Studio.zip', file])
