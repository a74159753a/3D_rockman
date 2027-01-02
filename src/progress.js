// Campaign data survives changes to meshes, renderers and scene objects.
// IDs follow campaign.js. Equipment can come from missions or exploration.
import { difficulties, difficultyOf } from './tactics.js'
import { trialRecords } from './trials.js'
import { relicCores } from './exploration.js'
import { budget, validateTraining, spent } from './training.js'
import { pilots, stages, unlocked } from './campaign.js'

export const cores = [
  { id: 'wind', name: '疾風推進', effect: '衝刺冷卻從 0.72 秒縮短為 0.50 秒。' },
  { id: 'forge', name: '熔火破甲', effect: '首領生命剩四分之一時，每次命中額外造成 1 點傷害。' },
  { id: 'tide', name: '潮汐護盾', effect: '出擊與進入首領戰時各獲得一次防護，無法抵擋墜落。' },
  { id: 'frost', name: '極寒力場', effect: '敵方彈體的飛行速度降低 20%。' },
  { id: 'bloom', name: '再生纖維', effect: '每收集 2 枚晶片回復一格生命。' },
  { id: 'arc', name: '雷弧絕緣', effect: '受傷後的無敵時間從 1.25 秒延長至 1.8 秒。' },
  { id: 'anchor', name: '地錨緩衝', effect: '墜落時只失去一格生命。' },
  { id: 'echo', name: '回聲感應', effect: '晶片的水平拾取範圍加倍。' },
]
const key = 'skyrelay.echoes.2'
const legacy = 'skyrelay.echoes.1'
const positive = (n) => Number.isFinite(n) && n > 0 && n < 1e9
const validLevel = (i, cleared) => Number.isInteger(i) && unlocked(i, cleared)
const validUnit = (i) => Number.isInteger(i) && !!pilots[i]
export const equipment = [...cores, ...relicCores]
const owns = (id, cleared, relics) =>
  equipment.some((c, i) => c.id === id && (c.count ? relics.length >= c.count : cleared.includes(i)))

export function normalize(raw = {}) {
  const cleared = []
  for (let i = 0; i < stages.length; i++) {
    if (Array.isArray(raw.cleared) && raw.cleared.includes(i) && unlocked(i, cleared)) cleared.push(i)
  }
  const records = {}
  const times = {}
  for (const i of cleared) {
    const r = raw.records?.[i]
    if (r && positive(r.seconds) && Number.isInteger(r.chips) && r.chips >= 0 && r.chips <= 18) {
      records[i] = { seconds: r.seconds, chips: r.chips }
      const byMode = {}
      for (const { id } of difficulties) {
        const t = raw.times?.[i]?.[id]
        if (positive(t)) byMode[id] = t
      }
      // Saves before difficulty selection only stored an overall best.
      times[i] = Object.keys(byMode).length ? byMode : { normal: r.seconds }
    }
  }
  const relics = stages.flatMap((_, i) =>
    Array.isArray(raw.relics) && raw.relics.includes(i) && validLevel(i, cleared) ? [i] : [],
  )
  function readSave(c, mid = false) {
    let checkpoint = null
    if (
      c &&
      validLevel(c.level, cleared) &&
      validUnit(c.unit) &&
      positive(c.seconds) &&
      Array.isArray(c.chips) &&
      c.chips.every((i) => Number.isInteger(i) && i >= 0 && i < 18)
    ) {
      checkpoint = {
        level: c.level,
        difficulty: difficultyOf(c.difficulty).id,
        unit: c.unit,
        seconds: c.seconds,
        chips: [...new Set(c.chips)],
        core: owns(c.core, cleared, relics) ? c.core : null,
      }
    }
    if (checkpoint && mid) checkpoint.mid = true
    if (checkpoint && c.cleared === true && relics.includes(c.level)) checkpoint.cleared = true
    return checkpoint
  }
  return {
    cleared,
    records,
    times,
    trials: trialRecords(raw.trials, cleared),
    difficulty: difficultyOf(raw.difficulty).id,
    relics,
    midpoint: readSave(raw.midpoint, true),
    training: validateTraining(raw.training, { cleared, records }),
    checkpoint: readSave(raw.checkpoint),
    level: validLevel(raw.level, cleared) ? raw.level : 0,
    unit: validUnit(raw.unit) ? raw.unit : 0,
    core: owns(raw.core, cleared, relics) ? raw.core : null,
    endings: cleared.includes(9)
      ? pilots.flatMap((_, i) => (Array.isArray(raw.endings) && raw.endings.includes(i) ? [i] : []))
      : [],
    effectsVolume:
      Number.isFinite(raw.effectsVolume) && raw.effectsVolume >= 0 && raw.effectsVolume <= 1
        ? raw.effectsVolume
        : 0.8,
    delivery: [0.9, 0.95, 1, 1.05, 1.1].includes(raw.delivery) ? raw.delivery : 0.95,
    sound: raw.sound !== false,
    voice: raw.voice !== false,
    compatible: raw.compatible === true,
  }
}

export function loadProgress() {
  for (const name of [key, legacy]) {
    try {
      const raw = JSON.parse(localStorage.getItem(name))
      if (Array.isArray(raw?.cleared)) return normalize(raw)
    } catch {
      // A broken current save may still have a readable legacy copy.
    }
  }
  return normalize()
}
export function persist(data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
export function backup(data) {
  return JSON.stringify({ format: key, data }, null, 2)
}
export function restore(current, text) {
  const file = JSON.parse(text)
  if (file?.format !== key || !Array.isArray(file.data?.cleared)) throw new Error('不支援的存檔')
  const incoming = normalize(file.data)
  // Merge achievements and keep the better result for each category.
  const result = normalize({
    ...incoming,
    cleared: [...current.cleared, ...incoming.cleared],
    endings: [...current.endings, ...incoming.endings],
    relics: [...current.relics, ...incoming.relics],
    midpoint: current.midpoint ?? incoming.midpoint,
    checkpoint: current.checkpoint ?? incoming.checkpoint,
    core: current.core ?? incoming.core,
    effectsVolume: current.effectsVolume,
    delivery: current.delivery,
    sound: current.sound,
    voice: current.voice,
    compatible: current.compatible,
    difficulty: current.difficulty,
  })
  for (const [i, r] of Object.entries(current.records)) record(result, i, r.seconds, r.chips)
  for (const [i, row] of Object.entries(current.times)) {
    for (const [id, seconds] of Object.entries(row)) recordTime(result, i, id, seconds)
  }
  for (const [key, seconds] of Object.entries(current.trials)) {
    result.trials[key] = Math.min(seconds, result.trials[key] ?? Infinity)
  }
  // Allocations are alternatives, not cumulative purchases. Keep each
  // local build unless it is empty, then use that pilot's imported one.
  result.training = current.training.map((row, i) =>
    spent(row) ? row.slice() : incoming.training[i].slice(),
  )
  return result
}
function record(data, i, seconds, chips) {
  const prev = data.records[i]
  data.records[i] = {
    seconds: Math.min(seconds, prev?.seconds ?? Infinity),
    chips: Math.max(chips, prev?.chips ?? 0),
  }
}
function recordTime(data, i, id, seconds) {
  const times = (data.times[i] ??= {})
  times[id] = Math.min(times[id] ?? Infinity, seconds)
}
function snapshot(g) {
  return {
    level: g.level,
    difficulty: g.rules.id,
    cleared: g.route.cleared,
    unit: g.pilot,
    seconds: g.time,
    core: g.core,
    chips: g.shards.flatMap((s, i) => (s.taken ? [i] : [])),
  }
}
export function saveArena(data, g) {
  if (!g.trial && g.boss.active && g.boss.phase === 0) data.checkpoint = snapshot(g)
}
export function saveRelay(data, g) {
  if (g.trial || !g.route.saved || g.boss.active) return ''
  data.midpoint = { ...snapshot(g), mid: true }
  if (!g.route.cleared) return '中途進度已記錄'
  if (data.relics.includes(g.level)) return '密室已完成'
  data.relics.push(g.level)
  const reward = relicCores.find((c) => c.count === data.relics.length)
  return '記憶片 ' + data.relics.length + ' / 10' + (reward ? '　獲得核心・' + reward.name : '')
}
export function completeMission(data, g) {
  if (g.trial || g.mode !== 'won' || !validLevel(g.level, data.cleared)) return ''
  const i = g.level
  const before = budget(data)
  const fresh = !data.cleared.includes(i)
  if (fresh) data.cleared.push(i)
  if (data.midpoint?.level === i) data.midpoint = null
  if (data.checkpoint?.level === i) data.checkpoint = null
  if (i === 9 && !data.endings.includes(g.pilot)) data.endings.push(g.pilot)
  record(data, i, g.time, g.shards.filter((s) => s.taken).length)
  recordTime(data, i, g.rules.id, g.time)
  const messages = []
  if (fresh && cores[i]) messages.push('獲得核心　' + cores[i].name)
  if (fresh && i < 8 && unlocked(8, data.cleared)) messages.push('已解鎖　雅各外環')
  if (fresh && i === 8) messages.push('已解鎖　方舟最深處')
  if (i === 9 && fresh) messages.push('已解鎖　首領試煉・十王連戰')
  if (i === 9) messages.push('戰役完成　結局紀錄 ' + data.endings.length + ' / 3')
  const earned = budget(data) - before
  if (earned) messages.push('每位角色獲得 ' + earned + ' 點強化點，返回選關可配點。')
  if (!before && earned) messages.push('全員開放特殊武器　按 K 或點「特武」施放')
  return messages.join('\n')
}
export function clock(seconds) {
  const ticks = Math.floor(seconds * 10)
  return (
    Math.floor(ticks / 600) +
    ':' +
    String(Math.floor(ticks / 10) % 60).padStart(2, '0') +
    '.' +
    (ticks % 10)
  )
}
