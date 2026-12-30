import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, tick, platforms, goal, maxHP } from '../src/game.js'

function start() {
  return { ...createGame(), mode: 'playing' }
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
  for (let frame = 0; frame < 2000 && g.mode === 'playing'; frame++) {
    const edge = platforms[g.checkpoint][1]
    tick(g, { right: true, fire: true, jump: g.hero.ground && g.hero.x > edge - 0.8 })
  }
  assert.equal(g.mode, 'won')
  assert.ok(g.hero.x >= goal)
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
