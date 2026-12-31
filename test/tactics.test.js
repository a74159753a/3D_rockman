import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, retryBoss, resumeArena, tick, step } from '../src/game.js'
import { stats } from '../src/training.js'
import { hit, updateBoss } from '../src/encounter.js'
import { difficultyOf, planAttack, tactics, updatePatrol } from '../src/tactics.js'
import { traces } from '../src/telegraph.js'
import { backup, restore, normalize, completeMission, saveRelay, saveArena } from '../src/progress.js'

const noop = () => {}
function arena(level = 0, pilot = 0, mode = 'normal') {
  const g = retryBoss(createGame(level, pilot, null, stats(pilot, undefined, true), mode))
  g.mode = 'playing'
  return g
}

test('difficulty scales health, speed, cooldown and reaction time', () => {
  assert.equal(difficultyOf('invalid').id, 'normal')
  const [easy, normal, hard] = ['easy', 'normal', 'hard'].map((id) => arena(0, 0, id))
  const speed = (g) => Math.abs(planAttack(g).shots[2].vx)
  for (const [a, b] of [
    [easy, normal],
    [normal, hard],
  ]) {
    assert.ok(a.boss.hp < b.boss.hp && speed(a) < speed(b))
    assert.ok(a.boss.delay > b.boss.delay && a.rules.lead > b.rules.lead)
  }
})

test('all 36 moves have a visible preview and release exactly the warned attack', () => {
  const names = new Set()
  for (let level = 0; level < 10; level++) {
    const g = arena(level)
    for (let phase = 0; phase < (level === 9 ? 3 : 1); phase++) {
      const b = g.boss
      assert.equal(b.phase, phase)
      for (let i = 0; i < 3; i++) {
        g.bullets = []
        b.rush = 0
        b.delay = 0
        g.hero.x = b.left + 6
        if (i === 2) {
          hit(g, b, Math.ceil(b.max * 0.65), noop)
          assert.ok(b.enraged)
          b.delay = 0
        }
        updateBoss(g, step, noop)
        const plan = structuredClone(b.intent)
        assert.equal(plan.name, tactics(level, phase).names[i])
        names.add(plan.name)
        const segments = []
        traces(g, (...line) => segments.push(line))
        assert.ok(
          segments.length > 0 && segments.length <= 640 && segments.flat().every(Number.isFinite),
        )
        g.hero.x = b.left + 1
        updateBoss(g, g.rules.lead - 0.01, noop)
        assert.equal(g.bullets.length, 0)
        assert.deepEqual(b.intent, plan)
        updateBoss(g, 0.02, noop)
        assert.equal(b.intent, null)
        assert.deepEqual(g.bullets, plan.shots)
        if (plan.rushTo !== null) assert.equal(b.to, plan.rushTo)
        assert.equal(b.delay, tactics(level, phase).period * (i === 2 ? 0.8 : 1))
      }
      hit(g, b, b.hp, noop)
    }
    assert.equal(g.mode, 'won')
  }
  assert.equal(names.size, 36)
})

test('only the matching special breaks a telegraph or rush and protects against contact', () => {
  const g = arena(3, 2)
  const b = g.boss
  b.intent = planAttack(g)
  hit(g, b, 4, noop)
  assert.ok(b.intent && !b.stun)
  g.pilot = 0
  hit(g, b, 4, noop, true)
  assert.ok(b.intent && !b.stun)
  g.pilot = 2
  hit(g, b, 4, noop, true)
  assert.equal(b.hp, b.max - 14)
  assert.equal(b.intent, null)
  assert.equal(b.stun, 0.8)
  g.hero.x = b.x
  updateBoss(g, 0.81, () => assert.fail('contact while stunned'))
  b.rush = 0.5
  hit(g, b, 4, noop, true)
  assert.equal(b.rush, 0)
})

test('firing the actual special interrupts a windup and leaves a fresh warning window', () => {
  const g = arena(1)
  g.boss.delay = 0
  tick(g, { special: true })
  for (let i = 0; i < 75 && !g.boss.stun; i++) tick(g, {})
  assert.equal(g.boss.stun, 0.8)
  assert.equal(g.boss.hp, g.boss.max - 24)
  assert.equal(g.boss.intent, null)
  assert.ok(g.boss.delay > g.rules.lead)
})

test('final forms change weaknesses, reset rage and clear bullets without losing difficulty', () => {
  const g = arena(9, 0, 'hard')
  for (let phase = 0; phase < 3; phase++) {
    const b = g.boss
    assert.equal(tactics(g.level, b.phase).weakness, phase)
    assert.equal(b.max, Math.round([48, 56, 72][phase] * 1.2))
    assert.ok(!b.enraged && !b.stun && !b.intent)
    g.bullets = [{ life: 3 }]
    hit(g, b, b.hp - 1, noop)
    assert.ok(b.enraged)
    hit(g, b, 1, noop, true)
    if (phase < 2) assert.equal(g.bullets[0].life, 0)
  }
  assert.equal(g.mode, 'won')
})

test('scouts anticipate, sentries spread three rounds, skimmers dive and retreat', () => {
  for (const kind of [0, 1, 2]) {
    const g = createGame()
    g.hero.vx = 8
    const e = { kind, home: 8, x: 8, y: 2, h: 0, flash: 0, hp: 3, cooldown: 0.4 }
    updatePatrol(g, e, 0, 0.1, noop)
    assert.equal(e.aim.x, g.hero.x + (kind === 0 ? 1.4 : 0))
    const y = e.y
    g.hero.x = 12
    for (let i = 0; i < 35; i++) updatePatrol(g, e, 0, 0.01, noop)
    assert.ok(g.bullets.every((b) => b.vx < 0))
    assert.equal(g.bullets.length, kind === 1 ? 3 : 1)
    if (kind === 2) {
      assert.ok(e.y < y)
      updatePatrol(g, e, 0, 0.16, noop)
      assert.ok(e.y > y)
    }
  }
})

test('old scores migrate to normal, imports merge best times separately and share rewards', () => {
  const data = normalize({ cleared: [1], records: { 1: { seconds: 84, chips: 6 } } })
  assert.deepEqual(data.times[1], { normal: 84 })
  for (const [id, time] of [
    ['easy', 52],
    ['hard', 93],
    ['hard', 110],
  ]) {
    const g = arena(1, 0, id)
    g.mode = 'won'
    g.time = time
    completeMission(data, g)
  }
  const local = normalize({
    difficulty: 'hard',
    cleared: [1],
    records: { 1: { seconds: 78, chips: 5 } },
    times: { 1: { normal: 78, hard: 97 } },
  })
  const result = restore(local, backup(data))
  assert.deepEqual(result.times[1], { normal: 78, easy: 52, hard: 93 })
  assert.deepEqual(result.records[1], { seconds: 52, chips: 6 })
  assert.deepEqual(result.cleared, [1])
  assert.equal(result.difficulty, 'hard')
})

test('both checkpoint types retain mission difficulty across reloads and retries', () => {
  const data = normalize()
  const g = createGame(0, 0, null, undefined, 'easy')
  g.route.saved = true
  g.time = 8
  saveRelay(data, g)
  const b = arena(1, 0, 'hard')
  b.time = 12
  saveArena(data, b)
  const loaded = normalize(data)
  assert.equal(resumeArena(loaded.midpoint).rules.id, 'easy')
  assert.equal(retryBoss(resumeArena(loaded.checkpoint)).rules.id, 'hard')
  delete loaded.checkpoint.difficulty
  assert.equal(normalize(loaded).checkpoint.difficulty, 'normal')
})
