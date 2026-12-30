import { unlocked, stages, pilots } from '../src/campaign.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, tick, retryBoss, maxHP } from '../src/game.js'

function start(level = 0, pilot = 0) {
  return { ...createGame(level, pilot), mode: 'playing' }
}
function advance(game, n, input = {}) {
  for (let i = 0; i < n; i++) tick(game, input)
}

test('ready and pause freeze the simulation', () => {
  const game = createGame()
  for (const mode of ['ready', 'paused']) {
    game.mode = mode
    const before = structuredClone(game)
    advance(game, 120, { right: true, fire: true })
    assert.deepEqual(game, before)
  }
})

test('jump, collect all shards and reach the gate with normal inputs', () => {
  const g = start()
  for (let frame = 0; frame < 5000 && g.mode === 'playing'; frame++) {
    const edge = g.platforms[g.checkpoint][1]
    tick(g, {
      right: !g.boss.active,
      fire: true,
      jump: g.hero.ground && (g.boss.active ? g.boss.y - g.boss.h > 2.3 : g.hero.x > edge - 0.8),
    })
  }
  assert.equal(g.mode, 'won')
  assert.ok(g.boss.active && g.boss.hp === 0)
  assert.ok(g.shards.every((s) => s.taken))
  assert.ok(g.enemies.some((e) => e.hp === 0))
})

test('dash has a cooldown and cannot cross a higher wall', () => {
  const g = start()
  tick(g, { dash: true })
  advance(g, 24)
  assert.ok(g.hero.x > 6.5)
  const x = g.hero.x
  tick(g, { dash: true })
  assert.equal(g.hero.x, x)
  advance(g, 100)
  g.hero.x = 8.8
  tick(g, { dash: true })
  advance(g, 21)
  assert.ok(g.hero.x < 10.8 && g.hero.x > 10)
})

test('a missed jump costs health and returns to the last platform', () => {
  const g = start()
  advance(g, 110, { right: true })
  assert.ok(g.hero.x > 9 && !g.hero.ground)
  advance(g, 83)
  assert.equal(g.hero.hp, maxHP - 2)
  assert.equal(g.hero.x, 4)
  assert.equal(g.hero.y, 0)
})

test('enemy fire damages once per invulnerability window and can end the run', () => {
  const g = start()
  const hit = () => g.bullets.push({ x: 4, y: 1, vx: 0, vy: 0, hostile: true, life: 1 })
  hit()
  hit()
  tick(g, {})
  assert.equal(g.hero.hp, maxHP - 1)
  for (let n = 1; n < maxHP; n++) {
    advance(g, 160)
    hit()
    tick(g, {})
  }
  assert.equal(g.mode, 'lost')
})

test('eight distinct signals and then the guardian unlock the final mission', () => {
  const cleared = [4, 2, 7, 1, 0, 3, 5, 5]
  assert.ok(unlocked(6, cleared))
  assert.ok(!unlocked(8, cleared))
  assert.ok(!unlocked(9, [8, ...cleared]))
  cleared.push(6)
  assert.ok(unlocked(8, cleared))
  assert.ok(!unlocked(9, cleared))
  assert.ok(unlocked(9, [8, ...cleared]))
})

test('three different weapons, double jump, hover and parry', () => {
  const ray = start()
  advance(ray, 80, { fire: true })
  assert.ok(ray.bullets.some((b) => b.damage === 4))
  const edge = start(1, 1)
  edge.bullets.push({ x: 4.5, y: 1, vx: -3, vy: 0, life: 1, hostile: true })
  tick(edge, { jump: true, fire: true })
  assert.equal(edge.bullets.length, 0)
  assert.equal(edge.hero.hp, 8)
  advance(edge, 37)
  tick(edge, { jump: true })
  assert.ok(!edge.hero.extra && edge.hero.vy > 12)
  const kite = start(2, 2)
  tick(kite, { jump: true })
  advance(kite, 68, { holdJump: true, fire: true })
  assert.equal(kite.hero.vy, 0)
  assert.ok(kite.bullets.some((b) => !b.hostile && Math.abs(b.vy) > 0.01))
})

test('arena retry restores health but resets the final boss to phase one', () => {
  const g = start(9, 2)
  g.hero.hp = 0
  g.boss.phase = 2
  g.shards[0].taken = true
  const retry = retryBoss(g)
  assert.ok(retry.boss.active)
  assert.equal(retry.boss.phase, 0)
  assert.equal(retry.hero.hp, maxHP)
  assert.equal(retry.pilot, 2)
  assert.equal(retry.shards.filter((s) => s.taken).length, 1)
})

for (const [level, s] of stages.entries()) {
  for (const [unit, pilot] of pilots.entries()) {
    test(
      s.name + ' / ' + pilot.name + ' reaches the arena and defeats every form with player inputs',
      () => {
        const g = start(level, unit)
        const forms = new Set()
        for (let n = 0; g.mode === 'playing' && n < 6500; n++) {
          const { hero: p, boss: b } = g
          if (b.active) forms.add(b.phase)
          const dx = b.x - p.x
          const edge = g.platforms[g.checkpoint][1]
          const jump = p.ground && (b.active ? b.y - b.h > 2.3 || b.rush > 0 : p.x >= edge - 0.8)
          const distance = unit === 1 ? 1.87 : 5
          const move = !b.active
            ? 1
            : Math.abs(dx) > distance || p.dir !== Math.sign(dx)
              ? Math.sign(dx)
              : 0
          tick(g, { right: move === 1, left: move === -1, fire: true, jump })
        }
        assert.equal(g.mode, 'won')
        assert.ok(g.shards.every((s) => s.taken))
        assert.deepEqual([...forms], level === 9 ? [0, 1, 2] : [0])
        assert.equal(g.boss.hp, 0)
      },
    )
  }
}
