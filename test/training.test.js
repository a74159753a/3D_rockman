import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize, backup, restore, completeMission } from '../src/progress.js'
import { budget, adjust, loadout, stats } from '../src/training.js'
import { createGame, tick, retryBoss, resumeArena } from '../src/game.js'
import { castingPose } from '../src/weapons.js'

function run(unit, ranks = [1, 1, 1]) {
  const game = createGame(0, unit, null, stats(unit, ranks, true))
  game.mode = 'playing'
  return game
}

function advance(g, steps, keys = {}) {
  for (let i = 0; i < steps; i++) tick(g, keys)
}

test('old saves get points from clears and personal bests, without duplicate rewards', () => {
  const data = restore(
    normalize(),
    JSON.stringify({
      format: 'skyrelay.echoes.2',
      data: {
        cleared: [1, 2],
        records: { 1: { seconds: 12, chips: 18 }, 2: { seconds: 30, chips: 17 } },
      },
    }),
  )
  assert.equal(budget(data), 2)
  assert.ok(loadout(data, 1).unlocked)
  const g = run(0)
  g.level = 2
  g.mode = 'won'
  g.time = 65
  g.shards.forEach((s) => (s.taken = true))
  assert.match(completeMission(data, g), /1 點強化點/)
  assert.equal(completeMission(data, g), '')
  assert.equal(budget(restore(data, backup(data))), 3)
})

test('independent pilot ranks, free refunds and local builds on save merge', () => {
  const data = normalize({ cleared: [0, 1, 2] })
  for (let i = 0; i < 3; i++) assert.ok(adjust(data, 0, 0, 1))
  assert.ok(loadout(data, 0).passive)
  assert.ok(!adjust(data, 0, 1, 1))
  assert.ok(adjust(data, 0, 0, -1))
  assert.ok(!loadout(data, 0).passive)
  assert.ok(adjust(data, 1, 2, 1))
  const other = normalize({
    cleared: [3],
    training: [
      [0, 1, 0],
      [0, 1, 0],
      [0, 1, 0],
    ],
  })
  const merged = restore(data, backup(other))
  assert.deepEqual(merged.training, [
    [2, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ])
  assert.equal(budget(merged), 4)
  assert.deepEqual(restore(normalize(), backup(merged)).training, merged.training)
})
test('reject invalid builds and respect the maximum of 15 points per pilot', () => {
  const cleared = Array.from({ length: 10 }, (_, i) => i)
  const records = cleared.map(() => ({ chips: 18, seconds: 10 }))
  const data = normalize({
    cleared,
    records,
    training: [
      [6, 0, 0],
      [-1, 2, 0],
      [1.5, 0, 0],
    ],
  })
  assert.equal(budget(data), 15)
  assert.deepEqual(data.training, [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ])
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 5; j++) assert.ok(adjust(data, 1, i, 1))
    assert.ok(!adjust(data, 1, i, 1))
  }
  assert.equal(loadout(data, 1).level, 16)
  assert.equal(loadout(data, 1).delay, 3.5)
  assert.deepEqual(normalize({ cleared: [0], training: data.training }).training[1], [0, 0, 0])
})
test('specials unlock on first win and respect exact cooldown, pause and arena refresh', () => {
  const locked = Object.assign(createGame(), { mode: 'playing' })
  tick(locked, { special: true })
  assert.equal(locked.bullets.length, 0)
  const g = run(0, [0, 0, 5])
  tick(g, { special: true })
  assert.equal(g.hero.special, 3.5)
  g.mode = 'paused'
  advance(g, 80)
  assert.equal(g.hero.special, 3.5)
  g.mode = 'playing'
  advance(g, 419, { special: true })
  assert.equal(g.bullets.filter((b) => b.special).length, 0)
  tick(g, { special: true })
  assert.equal(g.bullets.filter((b) => b.special).length, 1)
  for (const retry of [
    retryBoss(g),
    resumeArena({ level: 0, unit: 0, seconds: 10, chips: [] }, g.build),
  ]) {
    assert.equal(retry.build.delay, 3.5)
    assert.equal(retry.hero.special, 0)
    assert.equal(retry.boss.active, true)
  }
})
test('beam pierces two enemies once each without interrupting the faster charge', () => {
  const g = run(0)
  g.enemies = g.enemies.slice(0, 2)
  g.enemies.forEach((e, i) =>
    Object.assign(e, { x: 6 + i * 1.5, home: 6 + i * 1.5, h: 0, kind: 1, hp: 100, cooldown: 30 }),
  )
  tick(g, { special: true, fire: true })
  advance(g, 71, { fire: true })
  assert.deepEqual(
    g.enemies.map((e) => e.hp),
    [80, 82],
  )
  tick(g, {})
  assert.equal(g.bullets.find((b) => b.power).damage, 14)
})
test('sword wave removes hostile rounds in its arc, leaving other projectiles alone', () => {
  const g = run(1)
  g.bullets = [1, 3].map((y) => ({ x: 5, y, vx: 0, vy: 0, life: 2, hostile: true }))
  tick(g, { special: true })
  assert.equal(g.bullets.filter((b) => b.hostile).length, 1)
  assert.equal(g.bullets[0].y, 3)
  assert.equal(castingPose(g).combo, 5)
  assert.equal(g.hero.combo, 0)
})
test('a trained finisher hitting two targets heals only once', () => {
  const g = run(1)
  g.hero.hp = 5
  g.enemies = g.enemies.slice(0, 2)
  for (const e of g.enemies) Object.assign(e, { x: 6, home: 6, h: 0, kind: 1, hp: 100, cooldown: 30 })
  advance(g, 204, { fire: true })
  assert.deepEqual(
    g.enemies.map((e) => e.hp),
    [69, 69],
  )
  assert.equal(g.hero.hp, 6)
})
test('fan follows manual aim, travels straight, and upgraded guns fire at their rated interval', () => {
  const g = run(2, [5, 2, 1])
  tick(g, { special: true, aim: { x: -1, y: 1 }, fire: true })
  const rays = g.bullets.filter((b) => b.special)
  assert.equal(rays.length, 5)
  assert.deepEqual(
    rays.map((b) => b.damage),
    [3, 3, 7, 3, 3],
  )
  const { vx, vy } = rays[2]
  assert.ok(vx < 0 && Math.abs(vx + vy) < 1e-8)
  assert.equal(g.hero.hover, 1.25)
  advance(g, 6, { right: true, fire: true })
  assert.equal(g.bullets.filter((b) => b.pistol).length, 1)
  tick(g, { right: true, fire: true })
  assert.equal(g.bullets.filter((b) => b.pistol).length, 2)
  assert.equal(rays[2].vx, vx)
  assert.equal(rays[2].vy, vy)
})
