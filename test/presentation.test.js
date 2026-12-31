import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { weather, impact, front } from '../src/atmosphere.js'
import { jawMotion } from '../src/surface.js'
import { createGame, tick } from '../src/game.js'
import { normalize, backup, restore } from '../src/progress.js'

test('ten distinct weather layers stay behind the action and fit the instance buffer', () => {
  const colors = new Set()
  for (let i = 0; i < 10; i++) {
    const profile = weather(i)
    colors.add(profile.color)
    for (const t of [0, 5, 86400]) {
      let count = 0
      profile.each(87, t, (x, y, z, vx, vy, w) => {
        count++
        assert.ok(x >= 71 && x <= 103 && y >= -5 && y <= 12 && z < 0)
        assert.ok(w > 0 && Math.hypot(vx, vy) > 0)
      })
      assert.equal(count, profile.count)
    }
  }
  assert.equal(colors.size, 10)
})
test('shock fronts expand and fade, with a distinct fifth strike', () => {
  assert.equal(impact('slash', 4), null)
  for (const [type, detail] of [
    ['slash', 5],
    ['cannon'],
    ['special', 0],
    ['special', 1],
    ['special', 2],
    ['break'],
    ['explode'],
  ]) {
    const [color, r, d] = impact(type, detail)
    assert.match(color, /^#[0-9a-f]{6}$/)
    assert.ok(r > 0)
    assert.deepEqual(front(0, d), { scale: 0, alpha: 1 })
    assert.deepEqual(front(d + 0.1, d), { scale: 1, alpha: 0 })
    assert.ok(front(0.5 * d, d).scale > front(0.25 * d, d).scale)
  }
})

test('hard landings emit once and never repeat when standing on a platform', () => {
  const g = createGame()
  g.mode = 'playing'
  let count = 0
  for (let n = 0; n < 300; n++)
    tick(g, { jump: n === 0 }, (e) => {
      if (e === 'land') count++
    })
  assert.equal(count, 1)
  assert.ok(g.hero.ground)
})
test('audio preferences are validated, saved and kept local during import', () => {
  const data = normalize({ effectsVolume: 0, delivery: 1.1 })
  const merged = restore(data, backup(normalize()))
  assert.equal(merged.effectsVolume, 0)
  assert.equal(merged.delivery, 1.1)
  for (const value of [NaN, -1, null, '1', 3]) {
    const invalid = normalize({ effectsVolume: value, delivery: value })
    assert.equal(invalid.effectsVolume, 0.8)
    assert.equal(invalid.delivery, 0.95)
  }
})

const guides = JSON.parse(readFileSync(new URL('../src/dialogue.json', import.meta.url)))
for (const [unit, id] of ['ray', 'edge', 'kite'].entries()) {
  test(id + ' voice guides move the jaw of the shipped model without displacing its eyes', () => {
    for (const key of ['launch', 'end']) {
      const guide = guides[key + unit]
      assert.match(guide, /^[0-9a-f]{40,}$/)
      assert.match(guide, /[a-f]/)
      assert.match(guide, /00/)
    }
    const file = readFileSync(new URL('../art/characters/' + id + '.glb', import.meta.url))
    const end = 20 + file.readUInt32LE(12)
    const json = JSON.parse(file.subarray(20, end))
    const face = json.meshes
      .flatMap((m) => m.primitives)
      .find((p) => json.materials[p.material].name === 'Face')
    const geo = new T.BufferGeometry()
    for (const [name, key, size] of [
      ['position', 'POSITION', 3],
      ['uv', 'TEXCOORD_0', 2],
    ]) {
      const a = json.accessors[face.attributes[key]]
      const view = json.bufferViews[a.bufferView]
      assert.equal(a.componentType, 5126)
      const offset = end + 8 + (view.byteOffset || 0) + (a.byteOffset || 0)
      const data = new Float32Array(file.buffer, file.byteOffset + offset, a.count * size)
      geo.setAttribute(name, new T.BufferAttribute(data, size))
    }
    const mesh = new T.Mesh(geo)
    const speak = jawMotion(mesh, unit)
    speak(0.8)
    assert.equal(mesh.morphTargetInfluences[0], 0.8)
    const jaw = geo.morphAttributes.position[0]
    let drop = 0
    for (let i = 0; i < jaw.count; i++) {
      if (geo.attributes.uv.getY(i) < 0.6) assert.equal(Math.abs(jaw.getY(i)), 0)
      drop = Math.max(drop, -jaw.getY(i))
    }
    assert.ok(drop > 0.009 && drop < 0.012)
    speak(0)
    assert.equal(mesh.morphTargetInfluences[0], 0)
  })
}
