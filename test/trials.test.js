import test from 'node:test'
import assert from 'node:assert/strict'
import { advanceTrial, courses, nextLevel, recordTrial, startTrial, trialTime } from '../src/trials.js'
import { backup, completeMission, normalize, restore, saveArena, saveRelay } from '../src/progress.js'
import { pilots, stages } from '../src/campaign.js'
import { difficulties } from '../src/tactics.js'
import { tick } from '../src/game.js'

const all = [...stages.keys()]
test('practice follows hidden mission gates and the marathon requires the ending', () => {
  assert.equal(courses.length, 12)
  for (const i of all) {
    const cleared = i < 8 ? [] : all.slice(0, i)
    const g = startTrial('solo-' + i, 1, 'hard', cleared)
    assert.equal(g.level, i)
    assert.equal(g.hero.hp, 8)
    assert.ok(g.boss.active && g.build.passive && g.build.unlocked)
    assert.equal(g.shards.length, 0)
    assert.equal(g.build.level, 4)
    assert.equal(g.core, null)
    assert.equal(g.time, 0)
    assert.equal(nextLevel(g), undefined)
  }
  for (const id of ['solo-8', 'solo-9', 'marathon', 'bogus'])
    assert.throws(() => startTrial(id, 0, 'normal', []))
  assert.throws(() => startTrial('marathon', 0, 'hard', all.slice(0, 9)))
  assert.throws(() => startTrial('sprint', 3, 'normal', []))
  assert.throws(() => startTrial('sprint', 0, 'unknown', []))
})
test('supplies carry HP, double the whole fan for one fight and never stack', () => {
  const g = startTrial('sprint', 2, 'normal', [])
  assert.throws(() => advanceTrial(g, 'repair'))
  Object.assign(g, { time: 4, mode: 'won' })
  g.hero.hp = 6
  assert.equal(advanceTrial(g, 'repair').hero.hp, 8)
  const second = advanceTrial(g, 'boost')
  assert.equal(second.hero.hp, 6)
  assert.equal(second.boss.age, 0)
  assert.equal(second.level, 1)
  assert.equal(trialTime(second), 4)
  second.mode = 'playing'
  tick(second, { special: true })
  assert.deepEqual(
    second.bullets.map((b) => b.damage),
    [6, 6, 10, 6, 6],
  )
  second.mode = 'won'
  second.hero.hp = 1
  const third = advanceTrial(second, 'repair')
  assert.equal(third.level, 7)
  assert.equal(third.hero.hp, 4)
  third.mode = 'playing'
  tick(third, { special: true })
  assert.deepEqual(
    third.bullets.map((b) => b.damage),
    [3, 3, 5, 3, 3],
  )
  third.mode = 'lost'
  assert.throws(() => advanceTrial(third, 'boost'))
  assert.equal(recordTrial(normalize(), third), false)
})
test('practice, defeat and partial runs cannot award story progress or replace checkpoints', () => {
  const checkpoint = { level: 0, unit: 1, seconds: 80, chips: [1, 3] }
  const data = normalize({ checkpoint, midpoint: checkpoint, cleared: [0], core: 'wind', unit: 1 })
  const before = backup(data)
  const g = startTrial('sprint', 0, 'hard', data.cleared)
  g.time = 18
  saveArena(data, g)
  saveRelay(data, g)
  g.mode = 'won'
  assert.equal(completeMission(data, g), '')
  assert.equal(recordTrial(data, g), false)
  assert.equal(backup(data), before)
  const solo = startTrial('solo-0', 0, 'hard', data.cleared)
  Object.assign(solo, { time: 10, mode: 'won' })
  assert.equal(completeMission(data, solo), '')
  assert.ok(recordTrial(data, solo))
  assert.equal(backup({ ...data, trials: {} }), before)
})
test('save imports retain faster trial results separately by course, pilot and difficulty', () => {
  const win = startTrial('solo-2', 1, 'easy', [])
  const data = normalize()
  Object.assign(win, { mode: 'won', time: 7 })
  assert.ok(recordTrial(data, win))
  win.time = 9
  assert.equal(recordTrial(data, win), false)
  const incoming = normalize({
    trials: {
      'solo-2/1/easy': 8,
      'solo-2/1/hard': 9,
      'solo-2/0/easy': 4,
      'sprint/1/easy': 11,
      'marathon/2/hard': 3,
      'solo-2/0/hard': -4,
      invalid: 2,
    },
  })
  const result = restore(data, backup(incoming))
  assert.deepEqual(result.trials, {
    'solo-2/1/easy': 7,
    'solo-2/1/hard': 9,
    'solo-2/0/easy': 4,
    'sprint/1/easy': 11,
  })
  assert.deepEqual(restore(incoming, backup(data)).trials, result.trials)
  assert.deepEqual(normalize({ cleared: [] }).trials, {})
})
for (const { id } of difficulties)
  for (const [unit, pilot] of pilots.entries()) {
    test(pilot.name + ' finishes all 10 arenas and 12 forms on ' + id + ' with player controls', () => {
      const data = normalize({ cleared: all })
      let g = startTrial('marathon', unit, id, all)
      let elapsed = 0
      for (const i of all) {
        assert.equal(g.level, i)
        const seen = new Set()
        g.mode = 'playing'
        for (let n = 0; n < 4800 && g.mode === 'playing'; n++) {
          const { hero: p, boss: b } = g
          seen.add(b.phase)
          const dx = b.x - p.x
          const move =
            Math.abs(dx) > (unit === 1 ? 1.85 : 5) || p.dir !== Math.sign(dx) ? Math.sign(dx) : 0
          tick(g, {
            right: move === 1,
            left: move === -1,
            jump: p.ground && (b.y - b.h > 2.3 || b.rush > 0),
            fire: unit !== 0 || n % 100 < 98,
            special: !p.special && Math.abs(dx) < 8,
          })
        }
        assert.equal(g.mode, 'won')
        assert.deepEqual([...seen], i === 9 ? [0, 1, 2] : [0])
        elapsed += g.time
        assert.equal(trialTime(g), elapsed)
        assert.equal(recordTrial(data, g), i === 9)
        if (i < 9) g = advanceTrial(g, g.hero.hp <= 5 ? 'repair' : 'boost')
      }
      assert.equal(data.trials[g.trial.key], elapsed)
      assert.deepEqual(data.endings, [])
      assert.throws(() => advanceTrial(g, 'boost'))
    })
  }
