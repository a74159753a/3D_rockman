import { unlock } from './solve.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, tick, resumeArena, retryBoss } from '../src/game.js'
import { routeAction, relayIndex, origin, relicCores } from '../src/exploration.js'
import { normalize, saveRelay, saveArena, completeMission, backup, restore } from '../src/progress.js'
import { stats } from '../src/training.js'

function relay(level = 1) {
  const g = resumeArena({ mid: true, level, unit: 1, seconds: 12, core: 'wind', chips: [1, 3] })
  g.mode = 'playing'
  return g
}
function walk(g, n, keys = {}) {
  for (let i = 0; i < n; i++) tick(g, keys)
}
test('a real landing snapshots the relay once, independent of the boss slot', () => {
  const data = normalize({ cleared: [0] })
  const g = createGame(1, 1, 'wind')
  g.mode = 'playing'
  let count = 0
  for (let i = 0; i < 4400 && !g.route.saved; i++) {
    unlock(g)
    tick(
      g,
      { right: true, fire: true, jump: g.hero.ground && g.hero.x >= g.platforms[g.checkpoint][1] - 0.8 },
      (event) => {
        if (event === 'relay') {
          saveRelay(data, g)
          count++
        }
      },
    )
  }
  assert.equal(count, 1)
  saveArena(data, retryBoss(Object.assign(createGame(0, 2), { time: 35 })))
  const merged = restore(normalize(), backup(data))
  const continued = resumeArena(merged.midpoint)
  assert.equal(continued.checkpoint, relayIndex)
  assert.equal(continued.time, g.time)
  assert.equal(continued.core, 'wind')
  assert.equal(continued.pilot, 1)
  assert.deepEqual(continued.shards, g.shards)
  assert.equal(routeAction(continued), 'enter')
  assert.ok(!continued.boss.active)
  assert.equal(merged.checkpoint.level, 0)
  completeMission(merged, { ...continued, mode: 'won' })
  assert.equal(merged.midpoint, null)
  assert.equal(merged.checkpoint.level, 0)
})

test('moving lifts carry a stationary rider, freeze on pause and catch missed jumps without damage', () => {
  const g = relay(2)
  tick(g, { interact: true })
  const r = g.route
  Object.assign(g.hero, { x: r.platforms[1][0] + 1, y: r.platforms[1][2] })
  r.ride = 1
  const x = g.hero.x
  walk(g, 50)
  assert.notEqual(g.hero.x, x)
  assert.ok(Math.abs(g.hero.x - r.platforms[1][0] - 1) < 1e-7)
  assert.equal(g.hero.y, r.platforms[1][2])
  const time = r.clock
  g.mode = 'paused'
  walk(g, 120)
  assert.equal(time, r.clock)
  g.mode = 'playing'
  Object.assign(g.hero, { y: -5, ground: false })
  tick(g, {})
  assert.equal(routeAction(g), 'exit')
  assert.equal(g.hero.hp, 8)
  tick(g, { interact: true, jump: true })
  assert.equal(routeAction(g), 'enter')
  assert.equal(g.hero.vy, 0)
})
test('the locked gate blocks even a dash, then returning with the fragment disables the furnace', () => {
  const g = relay()
  const data = normalize({ cleared: [0] })
  tick(g, { interact: true })
  const r = g.route
  Object.assign(g.hero, { x: origin + 18, y: r.platforms[2][2] })
  r.ride = 2
  tick(g, { dash: true, right: true })
  walk(g, 30, { right: true })
  assert.ok(g.hero.x < origin + 19)
  assert.equal(routeAction(g), 'switch')
  tick(g, { interact: true })
  assert.ok(r.online)
  for (let i = 0; i < 1100 && r.active; i++) {
    const edge = r.platforms[r.ride]?.[1]
    tick(
      g,
      {
        right: true,
        jump: g.hero.ground && g.hero.x > edge - 0.4,
        interact: routeAction(g) === 'collect',
      },
      (event) => {
        if (event === 'relic') saveRelay(data, g)
      },
    )
  }
  assert.deepEqual(data.relics, [1])
  saveRelay(data, g)
  assert.deepEqual(data.relics, [1])
  const saved = restore(normalize(), backup(data))
  const continued = resumeArena(saved.midpoint)
  assert.equal(continued.hazards.length, 0)
  assert.equal(continued.route.cleared, true)
  assert.equal(routeAction(continued), '')
})
test('save validation deduplicates fragments, rejects locked locations and gates each reward', () => {
  const data = normalize({
    relics: [0, 0, 1, 8, 9, -1],
    core: 'stride',
    midpoint: { level: 8, unit: 0, chips: [], seconds: 10 },
  })
  assert.deepEqual(data.relics, [0, 1])
  assert.equal(data.midpoint, null)
  assert.equal(data.core, null)
  const cleared = Array.from({ length: 10 }, (_, i) => i)
  for (const c of relicCores) {
    const raw = { cleared, core: c.id, relics: cleared.slice(0, c.count) }
    assert.equal(normalize(raw).core, c.id)
    raw.relics.pop()
    assert.equal(normalize(raw).core, null)
  }
  assert.deepEqual(restore(data, backup(normalize({ relics: [1, 2] }))).relics, [0, 1, 2])
})
test('relic cores affect repair charges, dash, jumps and special cooldown independently', () => {
  const run = (core) =>
    Object.assign(createGame(0, 0, core, stats(0, [0, 0, 2], true)), { mode: 'playing' })
  const g = run('medic')
  g.hero.hp = 4
  g.hero.y = -6
  tick(g, {})
  assert.equal(g.hero.hp, 5)
  assert.ok(!g.hero.repair && retryBoss(g).hero.repair)
  const stride = run('stride')
  tick(stride, { dash: true })
  assert.equal(stride.hero.dash, 0.22)
  const wings = run('wings')
  tick(wings, { jump: true })
  walk(wings, 30)
  tick(wings, { jump: true })
  assert.ok(wings.hero.vy > 12)
  assert.equal(wings.hero.bonusJumps, 0)
  const flux = run('flux')
  tick(flux, { special: true })
  assert.equal(flux.hero.special, 2.5)
  assert.equal(retryBoss(flux).specialDelay, 2.5)
})
