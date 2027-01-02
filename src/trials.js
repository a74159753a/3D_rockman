import { pilots, stages, unlocked } from './campaign.js'
import { difficulties } from './tactics.js'
import { stats } from './training.js'
import { resumeArena, maxHP, step } from './game.js'

// A trial never imports equipment or time from a campaign checkpoint.
export const courses = [
  ...stages.map((s, i) => ({ id: 'solo-' + i, name: '單王練習', levels: [i] })),
  // One counter per pilot, in campaign order.
  { id: 'sprint', name: '三王連戰', levels: [0, 1, 7] },
  { id: 'marathon', name: '十王連戰', levels: stages.map((_, i) => i) },
]
export function available(course, cleared) {
  return course.id === 'marathon'
    ? cleared.includes(9)
    : course.levels.every((i) => unlocked(i, cleared))
}
export const recordKey = (course, unit, difficulty) => [course.id, unit, difficulty].join('/')
export function trialRecords(raw, cleared) {
  const records = {}
  if (!raw) return records
  for (const course of courses) {
    if (!available(course, cleared)) continue
    for (const unit of pilots.keys()) {
      for (const { id } of difficulties) {
        const key = recordKey(course, unit, id)
        const time = raw[key]
        if (Number.isFinite(time) && time >= step && time < 1e9) records[key] = time
      }
    }
  }
  return records
}

function round(course, unit, difficulty, splits, hp, boost) {
  const level = course.levels[splits.length]
  const build = stats(unit, [1, 1, 1], true)
  const g = resumeArena({ level, unit, core: null, chips: [], seconds: 0, difficulty }, build)
  g.shards = []
  g.hero.hp = hp
  g.trial = { course, splits, boost, key: recordKey(course, unit, difficulty) }
  return g
}
export function startTrial(id, unit, difficulty, cleared) {
  const course = courses.find((c) => c.id === id)
  if (
    !course ||
    !available(course, cleared) ||
    !Number.isInteger(unit) ||
    !pilots[unit] ||
    !difficulties.some((d) => d.id === difficulty)
  )
    throw new Error('無法開始此試煉')
  return round(course, unit, difficulty, [], maxHP, false)
}
export function nextLevel(g) {
  return g.trial.course.levels[g.trial.splits.length + 1]
}
export function advanceTrial(g, supply) {
  if (g.mode !== 'won' || nextLevel(g) === undefined || !['repair', 'boost'].includes(supply))
    throw new Error('無法進入下一戰')
  const { course, splits } = g.trial
  const hp = Math.min(maxHP, g.hero.hp + (supply === 'repair' ? 3 : 0))
  return round(course, g.pilot, g.rules.id, [...splits, g.time], hp, supply === 'boost')
}
export const trialTime = (g) => g.trial.splits.reduce((total, t) => total + t, 0) + g.time
export function recordTrial(data, g) {
  if (!g.trial || g.mode !== 'won' || nextLevel(g) !== undefined) return false
  const total = trialTime(g)
  const key = g.trial.key
  if (!Number.isFinite(total) || total < step || total >= (data.trials[key] ?? Infinity)) return false
  data.trials[key] = total
  return true
}
