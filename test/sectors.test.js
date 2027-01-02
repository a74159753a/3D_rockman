import assert from 'node:assert/strict'
import test from 'node:test'
import { stages } from '../src/campaign.js'
import { createGame, tick, resumeArena } from '../src/game.js'
import { origin, relayIndex, routePrompt } from '../src/exploration.js'
import { operate, leaveStation } from '../src/locks.js'
import { solve } from './solve.js'
import { patrols, volley } from '../src/patrol.js'
import { traces } from '../src/telegraph.js'

test('ten sectors have distinct squads and three different warned attacks each', () => {
  const names = new Set()
  for (const level of stages.keys()) {
    const g = createGame(level)
    const { platforms, enemies } = g
    assert.equal(platforms.length, 31)
    assert.ok(g.boss.left > 250 && g.boss.right < origin - 40)
    assert.equal(enemies.length, 18)
    assert.equal(new Set(patrols[level].map((row) => row[2])).size, 3)
    for (const [kind, [name]] of patrols[level].entries()) {
      names.add(name)
      const enemy = enemies.find((e) => e.kind === kind)
      enemy.aim = { x: enemy.x - 4, y: enemy.h + 0.91 }
      const shots = volley(g, enemy)
      assert.ok(shots.length && shots.every((s) => s.hostile && s.life > 0))
      const lines = []
      traces(g, (...line) => lines.push(line))
      assert.ok(lines.length >= shots.length && lines.flat().every(Number.isFinite))
      enemy.aim = null
    }
  }
  assert.equal(names.size, 30)
})
test('both gates block air dashes, stop the clock during input and can be solved after leaving', () => {
  for (const level of stages.keys()) {
    const g = createGame(level, 2)
    g.mode = 'playing'
    for (const l of g.locks) {
      g.checkpoint = l.index
      Object.assign(g.hero, { x: l.x - 1, y: l.y + 3, ground: false })
      for (let i = 0; i < 130; i++) tick(g, { right: true, dash: i === 0 })
      assert.ok(g.hero.x < l.x)
      assert.equal(routePrompt(g), l.title)
      tick(g, { interact: true })
      assert.equal(g.activeLock, l)
      const paused = structuredClone(g)
      tick(g, { right: true, jump: true, fire: true })
      assert.deepEqual(g, paused)
      const path = solve(l)
      assert.ok(path.length >= 2)
      operate(l, path.shift())
      leaveStation(g)
      assert.ok(!l.open)
      tick(g, { interact: true })
      for (const i of path) operate(g.activeLock, i)
      assert.ok(l.open)
      leaveStation(g)
      for (let i = 0; i < 28; i++) tick(g, { right: true })
      assert.ok(g.hero.x > l.x)
    }
  }
})
test('the relay restores only the first gate, boss retries skip both', () => {
  const checkpoint = { level: 9, unit: 2, seconds: 74, mid: true, cleared: true, chips: [] }
  const g = resumeArena(checkpoint)
  assert.equal(g.checkpoint, relayIndex)
  assert.deepEqual(
    g.locks.map((l) => l.open),
    [true, false],
  )
  assert.ok(resumeArena({ ...checkpoint, mid: false }).locks.every((l) => l.open))
})
