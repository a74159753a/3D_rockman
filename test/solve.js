import { nearby, operate, leaveStation } from '../src/locks.js'
import { tick } from '../src/game.js'
import assert from 'node:assert/strict'

// Search only reachable states, then press the same switches as the UI.
export function solve(lock) {
  const seen = new Set()
  const queue = [[lock, []]]
  for (const [l, path] of queue) {
    if (l.open) return path
    for (let i = 0; i < l.values.length; i++) {
      const next = { ...l, values: [...l.values] }
      operate(next, i)
      const key = next.values.join('')
      if (seen.has(key)) continue
      seen.add(key)
      queue.push([next, [...path, i]])
    }
  }
  throw new Error('Unsolvable ' + lock.title)
}
export function unlock(g) {
  if (!nearby(g)) return
  tick(g, { interact: true })
  assert.ok(g.activeLock)
  for (const i of solve(g.activeLock)) operate(g.activeLock, i)
  assert.ok(g.activeLock.open)
  leaveStation(g)
}
