import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, tick, retryBoss, resumeArena, maxHP } from '../src/game.js'
import { hit } from '../src/encounter.js'
import { normalize, cores, completeMission, saveArena, backup, restore, clock } from '../src/progress.js'

function win(level, pilot = 0, time = 60, chips = 5) {
  const g = createGame(level, pilot)
  g.shards.slice(0, chips).forEach((s) => (s.taken = true))
  return Object.assign(g, { time, mode: 'won' })
}
const mains = cores.map((_, i) => i)

test('campaign requires eight distinct wins, then the guardian, and tracks each final pilot once', () => {
  const data = normalize()
  assert.equal(completeMission(data, win(8)), '')
  for (const i of mains.toReversed()) {
    const text = completeMission(data, win(i))
    assert.ok(text.includes(cores[i].name))
    assert.equal(text.includes('已解鎖'), i === 0)
    assert.equal(completeMission(data, win(i)), '')
  }
  assert.equal(completeMission(data, win(9)), '')
  assert.match(completeMission(data, win(8)), /已解鎖/)
  for (const i of [0, 0, 1, 2]) completeMission(data, win(9, i))
  assert.equal(data.cleared.length, 10)
  assert.deepEqual(data.endings, [0, 1, 2])
  assert.deepEqual(restore(normalize(), backup(data)).endings, [0, 1, 2])
})

test('import validates gates, equipment, records and checkpoints', () => {
  const data = normalize({
    cleared: [0, 0, 8, 9, 100],
    unit: -1,
    level: 9,
    core: 'forge',
    endings: [0],
    checkpoint: { level: 1, unit: 0, seconds: 3, chips: [18] },
    records: { 0: { chips: 19, seconds: 1 } },
  })
  assert.deepEqual(data, normalize({ cleared: [0] }))
  assert.throws(() => restore(data, '{}'))
  assert.throws(() => restore(data, '{'))
})

test('merge keeps best time and most chips independently, with local audio and equipment', () => {
  const data = normalize({ sound: false })
  completeMission(data, win(0, 0, 70, 10))
  data.core = 'wind'
  const second = normalize({ cleared: [1], core: 'forge' })
  completeMission(second, win(0, 2, 62.16, 2))
  const merged = restore(data, backup(second))
  assert.deepEqual(merged.records[0], { seconds: 62.16, chips: 10 })
  assert.equal(clock(merged.records[0].seconds), '1:02.1')
  assert.deepEqual(merged.cleared, [0, 1])
  assert.equal(merged.core, 'wind')
  assert.equal(merged.sound, false)
})

test('boss save retains equipment, pilot, time and chip identities across retries and imports', () => {
  const data = normalize({ cleared: [...mains, 8], core: 'wind' })
  const game = retryBoss(createGame(9, 2, 'tide'))
  game.shards[7].taken = true
  game.time = 30
  saveArena(data, game)
  game.boss.phase = 2
  game.time = 90
  saveArena(data, game)
  const restored = restore(normalize(), backup(data))
  const g = resumeArena(restored.checkpoint)
  assert.ok(g.boss.active && g.hero.shield && g.shards[7].taken)
  assert.equal(g.boss.phase, 0)
  assert.equal(g.pilot, 2)
  assert.equal(g.time, 30)
  assert.equal(g.core, 'tide')
  assert.equal(retryBoss(g).time, 30)
  completeMission(restored, win(0))
  assert.ok(restored.checkpoint)
  completeMission(restored, win(9, 2))
  assert.equal(restored.checkpoint, null)
})

function start(core) {
  return Object.assign(createGame(0, 0, core), { mode: 'playing' })
}
function shoot(g) {
  g.bullets.push({ x: g.hero.x, y: g.hero.y + 1, vx: 0, vy: 0, hostile: true, life: 1 })
  tick(g, {})
}
test('shield, invulnerability and fall protection have different triggers', () => {
  const g = start('tide')
  shoot(g)
  assert.equal(g.hero.hp, maxHP)
  assert.equal(g.hero.shield, false)
  g.hero.immune = 0
  shoot(g)
  assert.equal(g.hero.hp, maxHP - 1)
  assert.ok(retryBoss(g).hero.shield)
  const arc = start('arc')
  shoot(arc)
  assert.equal(arc.hero.immune, 1.8)
  for (const core of ['anchor', 'tide']) {
    const fall = start(core)
    fall.hero.y = -6
    tick(fall, {})
    assert.equal(fall.hero.hp, maxHP - (core === 'anchor' ? 1 : 2))
  }
})
test('pickup cores affect only healing interval or horizontal range', () => {
  for (const core of ['bloom', 'echo', null]) {
    const g = start(core)
    g.hero.hp--
    g.shards[0].taken = true
    Object.assign(g.shards[1], { x: g.hero.x + (core === 'bloom' ? 0 : 1), y: 1 })
    tick(g, {})
    assert.equal(g.hero.hp, core === 'bloom' ? maxHP : maxHP - 1)
    assert.equal(g.shards[1].taken, !!core)
  }
})
test('dash cooldown, slowed enemy projectiles and finishing damage apply in combat', () => {
  const wind = start('wind')
  tick(wind, { dash: true })
  assert.equal(wind.hero.cooldown, 0.5)
  const g = start('frost')
  g.bullets = [true, false].map((hostile) => ({ x: 5, y: 4, vx: 120, vy: 0, life: 1, hostile }))
  tick(g, {})
  assert.deepEqual(
    g.bullets.map((b) => b.x),
    [5.8, 6],
  )
  const f = start('forge')
  f.boss.hp = f.boss.max / 4 + 1
  hit(f, f.boss, 1, () => {})
  assert.equal(f.boss.hp, f.boss.max / 4)
  hit(f, f.boss, 1, () => {})
  assert.equal(f.boss.hp, f.boss.max / 4 - 2)
})
