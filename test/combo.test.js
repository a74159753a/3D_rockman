import test from 'node:test'
import assert from 'node:assert/strict'
import { cuts } from '../src/weapons.js'
import { comboTime } from '../src/combo.js'
import { createGame, tick } from '../src/game.js'

test('the five blade contacts land on their authored frames without jumps between strikes', () => {
  const frames = [9, 26, 46, 65, 93]
  let last = 1 / 60
  for (const [i, cut] of cuts.entries()) {
    const at = (u) => comboTime(i + 1, cut.duration * (1 - u))
    assert.equal(at(0), last)
    assert.ok(Math.abs(at(cut.contact) * 60 - frames[i]) < 1e-6)
    for (let j = 1; j <= 100; j++) {
      assert.ok(at(j / 100) > last)
      last = at(j / 100)
    }
  }
})

test('stationary five-hit lunge cannot push the player off a ledge', () => {
  const game = createGame(0, 1)
  game.mode = 'playing'
  const edge = game.platforms[0][1] - 0.01
  game.hero.x = edge
  const hits = []
  for (let frame = 0; frame < 206; frame++) {
    tick(game, { fire: true }, (event, x, y, dir, combo) => {
      if (event === 'slash') hits.push(combo)
    })
  }
  assert.deepEqual(hits, [1, 2, 3, 4, 5])
  assert.equal(game.hero.x, edge)
  assert.ok(game.hero.ground)
})
