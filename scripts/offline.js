// Bundle JS and CSS into one local HTML file. Use system fonts for offline play.
import { build } from 'vite'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'

const result = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    lib: { entry: 'src/main.js', name: 'SkyRelay', formats: ['iife'] },
  },
  plugins: [
    {
      name: 'offline-fonts',
      enforce: 'pre',
      transform(code, id) {
        if (id.endsWith('/src/style.css')) {
          return code.replace(/^@import .*fontsource.*$/gm, '').replaceAll('Rajdhani,', 'Arial,')
        }
      },
    },
  ],
})
const files = [result].flat().flatMap((bundle) => bundle.output)
const js = files.find((file) => file.type === 'chunk').code
const css = files.find((file) => file.fileName.endsWith('.css')).source
let html = await readFile('index.html', 'utf8')
html = html
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace('<script type="module" src="/src/main.js"></script>', () => '<script>' + js + '</script>')
for (const [name, mime] of [
  ['battle.webp', 'image/webp'],
  ['faces.jpg','image/jpeg'],
  ['pilot.png', 'image/png'],
  ['crew0.png', 'image/png'],
  ['crew1.png', 'image/png'],
  ['crew2.png', 'image/png'],
  ['sectors.jpg', 'image/jpeg'],
  ['alpine.jpg', 'image/jpeg'],
]) {
  const bytes = await readFile('public/' + name)
  if (!html.includes('/' + name)) throw new Error('Missing asset reference: ' + name)
  html = html.replaceAll('/' + name, 'data:' + mime + ';base64,' + bytes.toString('base64'))
}
if (html.includes('/src/main.js')) throw new Error('Game script was not embedded')
await mkdir('dist', { recursive: true })
await mkdir('downloads', { recursive: true })
await writeFile('dist/SkyRelay-Blue.html', html)
execFileSync('zip', ['-j', '-X', 'downloads/SkyRelay-Blue.zip', 'dist/SkyRelay-Blue.html'])
