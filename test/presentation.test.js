import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { weather, impact, front } from '../src/atmosphere.js'
import { expression, portraitFrame } from '../src/expression.js'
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
  test(id + ' facial mesh has independent upper and lower lips and a stable brow', () => {
    const file = readFileSync(new URL('../art/characters/' + id + '.glb', import.meta.url))
    const end = 20 + file.readUInt32LE(12)
    const json = JSON.parse(file.subarray(20, end))
    const head = json.meshes.find((m) => m.name === 'Expression')
    assert.deepEqual(head.extras.targetNames, ['Open', 'Round', 'Spread', 'Blink'])
    const parts = new Map(head.primitives.map((p) => [json.materials[p.material].name, p]))
    const face = parts.get('Face')
    for (const label of ['Face', 'Incisors', 'Tongue', 'Oral cavity'])
      assert.equal(parts.get(label).targets.length, 4)
    const positions = (i) => {
      const a = json.accessors[i]
      assert.equal(a.componentType, 5126)
      const offset = (entry) =>
        file.byteOffset +
        end +
        8 +
        (json.bufferViews[entry.bufferView].byteOffset || 0) +
        (entry.byteOffset || 0)
      if (!a.sparse) return new Float32Array(file.buffer, offset(a), a.count * 3)
      const { indices, values, count } = a.sparse
      assert.equal(indices.componentType, 5123)
      const target = new Float32Array(a.count * 3)
      const keys = new Uint16Array(file.buffer, offset(indices), count)
      const deltas = new Float32Array(file.buffer, offset(values), count * 3)
      keys.forEach((key, i) => target.set(deltas.subarray(i * 3, i * 3 + 3), key * 3))
      return target
    }
    const rest = positions(face.attributes.POSITION)
    const [open, round, spread, blink] = face.targets.map((t) => positions(t.POSITION))
    let lift = 0,
      drop = 0,
      closed = 0
    const eyeHeight = [1.744, 1.634, 1.708][unit]
    for (let i = 0; i < rest.length; i += 3) {
      if (rest[i + 1] > eyeHeight - 0.022) {
        for (const a of [open, round, spread]) assert.equal(Math.abs(a[i + 1]), 0)
        closed = Math.max(closed, Math.abs(blink[i + 1]))
      }
      if (Math.abs(rest[i]) < 0.004 && rest[i + 2] > 0.09) {
        lift = Math.max(lift, open[i + 1])
        drop = Math.max(drop, -open[i + 1])
      }
    }
    assert.ok(lift > 0.002 && drop > 0.01 && drop < 0.014 && closed > 0.005)
  })
  test(id + ' uses multiple mouth shapes and returns to rest between lines', () => {
    for (const key of ['launch' + unit, 'end' + unit]) {
      const track = guides[key]
      const poses = Array.from(track, (_, i) => expression(key, i / 25))
      assert.ok(poses.some((p) => p.opening > 0.6))
      assert.ok(poses.some((p) => p.round > 0.4))
      assert.ok(poses.some((p) => p.spread > 0.45))
      assert.ok(new Set(poses.map(portraitFrame)).size >= 4)
      assert.equal(poses.at(-1).opening, 0)
    }
  })
}
test('lip closure overrides sound energy and seeking restores the same expression', () => {
  const shape = expression('launch2', 66 / 25)
  assert.equal(shape.opening, 0)
  assert.ok(expression('launch2', 69 / 25).opening > 0.5)
  assert.deepEqual(expression('launch2', 66 / 25), shape)
  assert.equal(expression('intro4', 1).opening, 0)
})
