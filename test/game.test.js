import { unlock } from './solve.js'
import { stats } from '../src/training.js'
import { routeAction } from '../src/exploration.js'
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
  for (let frame = 0; frame < 10500 && g.mode === 'playing'; frame++) {
    unlock(g)
    const edge = g.platforms[g.checkpoint][1]
    tick(g, {
      right: !g.boss.active,
      fire: frame % 100 < 98,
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
  advance(ray, 115, { fire: true })
  assert.equal(ray.bullets.length, 0)
  tick(ray, {})
  assert.ok(ray.bullets.some((b) => b.power && b.damage === 12))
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
  assert.ok(kite.bullets.some((b) => !b.hostile && b.vy === 0))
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
    for (const [explore, difficulty] of [
      [false, 'normal'],
      [true, 'normal'],
      [true, 'easy'],
      [true, 'hard'],
    ])
      test(
        s.name +
          ' / ' +
          pilot.name +
          ' / ' +
          difficulty +
          (explore ? ' via the hidden wing' : ' via the main path') +
          ' defeats every form with player inputs',
        () => {
          const trained = difficulty !== 'normal'
          const g = trained
            ? createGame(level, unit, 'tide', stats(unit, [2, 2, 1], true), difficulty)
            : createGame(level, unit)
          g.mode = 'playing'
          const forms = new Set()
          for (let n = 0; g.mode === 'playing' && n < 12500; n++) {
            const { hero: p, boss: b } = g
            if (explore && (g.route.active || routeAction(g) === 'enter')) {
              const action = routeAction(g)
              const end = g.route.platforms[g.route.ride]?.[1]
              // Low gravity needs an earlier takeoff to avoid overshooting.
              tick(g, {
                right: g.route.active,
                jump: g.route.active && p.ground && p.x > end - (level === 8 ? 2 : 0.4),
                interact: !!action && action !== 'exit',
              })
              continue
            }
            if (b.active) forms.add(b.phase)
            const dx = b.x - p.x
            unlock(g)
            const edge = g.platforms[g.checkpoint][1]
            const jump = p.ground && (b.active ? b.y - b.h > 2.3 || b.rush > 0 : p.x >= edge - 0.8)
            const distance = unit === 1 ? 1.87 : 5
            const move = !b.active
              ? 1
              : Math.abs(dx) > distance || p.dir !== Math.sign(dx)
                ? Math.sign(dx)
                : 0
            tick(g, {
              right: move === 1,
              left: move === -1,
              fire: unit !== 0 || n % 100 < 98,
              jump,
              special: trained && b.active && !p.special && Math.abs(dx) < 8,
            })
          }
          assert.equal(
            g.mode,
            'won',
            JSON.stringify([g.mode, g.checkpoint, g.hero.hp, g.hero.x, g.time]),
          )
          assert.ok(g.locks.every((l) => l.open))
          assert.ok(g.route.saved)
          assert.equal(g.route.cleared, explore)
          assert.ok(g.shards.every((s) => s.taken))
          assert.deepEqual([...forms], level === 9 ? [0, 1, 2] : [0])
          assert.equal(g.boss.hp, 0)
        },
      )
  }
}

test('tapping never auto-charges and a held cannon fires one heavy shot on release', () => {
  const g = start()
  const fired = []
  const log = (type) => {
    if (['fire', 'charged', 'cannon'].includes(type)) fired.push(type)
  }
  for (let i = 0; i < 6; i++) {
    tick(g, { fire: true }, log)
    advance(g, 24)
  }
  assert.deepEqual(fired, Array(6).fill('fire'))
  for (let i = 0; i < 220; i++) tick(g, { fire: true }, log)
  assert.deepEqual(fired.slice(6), ['fire', 'charged'])
  tick(g, {}, log)
  tick(g, {}, log)
  assert.deepEqual(fired.slice(8), ['cannon'])
  assert.equal(g.hero.charge, 0)
})
test('saber contacts once per swing, ends with a heavy fifth cut and resets after a rest', () => {
  const g = start(0, 1)
  const hits = []
  const enemy = g.enemies[0]
  Object.assign(enemy, { hp: 100, kind: 1, x: 6, home: 6, h: 0, cooldown: 60 })
  for (let i = 0; i < 204; i++) {
    tick(g, { fire: true }, (type, x, y, dir, combo) => {
      if (type === 'slash') hits.push(combo)
    })
  }
  assert.deepEqual(hits, [1, 2, 3, 4, 5])
  assert.equal(enemy.hp, 71)
  advance(g, 42)
  tick(g, { fire: true })
  assert.equal(g.hero.combo, 1)
})
test('dual guns obey eight keyboard directions independently of targets', () => {
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1]) {
      if (!x && !y) continue
      const g = start(0, 2)
      g.hero.y = 2
      g.hero.ground = false
      tick(g, { fire: true, up: y > 0, down: y < 0, left: x < 0, right: x > 0 })
      const b = g.bullets[0]
      const speed = 26 / Math.hypot(x, y)
      assert.ok(Math.abs(b.vx - speed * x) < 0.001 && Math.abs(b.vy - speed * y) < 0.001)
    }
})
test('drag aiming is continuous and a fired round never steers', () => {
  const g = start(0, 2)
  g.hero.y = 2
  g.hero.ground = false
  tick(g, { fire: true, aim: { x: -3, y: 2 } })
  const b = g.bullets[0]
  const { vx, vy } = b
  assert.ok(vx < 0 && Math.abs(vy / vx + 2 / 3) < 0.001)
  advance(g, 13, { fire: true, aim: { x: 0, y: 1 } })
  assert.equal(b.vx, vx)
  assert.equal(b.vy, vy)
  assert.equal(g.hero.hand, -1)
})
