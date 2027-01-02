import { volley } from './patrol.js'
// Speed, attack period and warning lead time use the same simulation clock.
export const difficulties = [
  {
    id: 'easy',
    name: '簡單',
    health: 0.75,
    speed: 0.78,
    period: 1.28,
    lead: 0.92,
    info: '首領生命 75%　／　彈速較慢，預警較長',
  },
  {
    id: 'normal',
    name: '普通',
    health: 1,
    speed: 1,
    period: 1,
    lead: 0.68,
    info: '標準生命與攻速　／　留意橙色攻擊預警',
  },
  {
    id: 'hard',
    name: '困難',
    health: 1.2,
    speed: 1.18,
    period: 0.83,
    lead: 0.5,
    info: '首領生命 120%　／　彈速較快，預警較短',
  },
]
export const difficultyOf = (id) => difficulties.find((d) => d.id === id) ?? difficulties[1]

// The last three entries belong to successive forms of the final encounter.
// Each move builds one immutable volley when the tell starts. The preview
// and the release share that volley, even if the player changes direction.
const patterns = [
  [2, 1.64, ['扇形風刃', '逆風剪', '颶風眼']],
  [0, 1.65, ['熔岩拋射', '熔渣雨', '爐心崩落']],
  [1, 1.65, ['雙層潮浪', '追浪', '深海逆流']],
  [2, 2.22, ['冰原突進', '碎冰反擊', '雪崩衝鋒']],
  [0, 1.25, ['寄生彈幕', '孢子散播', '棘冠綻放']],
  [1, 1.44, ['落雷追擊', '雷網', '連鎖電弧']],
  [2, 1.95, ['地裂震波', '鑽地突擊', '地層斷裂']],
  [1, 1.66, ['稜鏡散射', '鏡像交火', '光柵封鎖']],
  [0, 1.94, ['軌道封鎖', '低軌突襲', '衛星墜落']],
  [0, 1.65, ['外殼掃射', '秩序脈衝', '環形震盪']],
  [1, 1.55, ['鏡面夾擊', '同化突進', '鏡陣分裂']],
  [2, 1.26, ['歸零震波', '原點星雨', '終端收束']],
].map(([weakness, period, names]) => ({ weakness, period, names }))
export const tactics = (level, phase = 0) => patterns[level + phase]

export function planAttack(g) {
  const b = g.boss,
    p = g.hero
  const { x, y, h, left, right, turn, phase, enraged } = b
  const kit = tactics(g.level, phase)
  const move = enraged ? [2, 0, 2, 1][b.frenzyTurn % 4] : turn % 2
  const plan = { name: kit.names[move], shots: [], rushTo: null }
  const angle = Math.atan2(p.y + 0.9 - y, p.x - x)
  const speed = g.rules.speed
  function shoot(sx, sy, vx, vy, gravity = 0) {
    plan.shots.push({
      x: sx,
      y: sy,
      vx: vx * speed,
      vy: vy * speed,
      gravity: gravity * speed * speed,
      life: 4 / speed,
      hostile: true,
    })
  }
  function fan(n, spread, v, aim = angle) {
    for (let i = 0; i < n; i++) {
      const a = aim + (i - (n - 1) / 2) * spread
      shoot(x, y, Math.cos(a) * v, Math.sin(a) * v)
    }
  }
  function wave() {
    for (const dir of [-1, 1]) for (const dy of [0.27, 0.66]) shoot(x, h + dy, dir * 7.8, 0)
  }
  function rain(n, spacing = 1.55) {
    for (let i = 0; i < n; i++) {
      const d = i - (n - 1) / 2
      const sx = p.x + d * spacing
      if (sx >= left && sx <= right) shoot(sx, h + 5.4 + Math.abs(d) * 0.37, 0, -6.8)
    }
  }
  function cross(heights = [0.48, 2.28]) {
    for (const dir of [-1, 1])
      for (const dy of heights) shoot(dir === 1 ? left : right, h + dy, dir * 5.9, 0)
  }
  function rush() {
    plan.rushTo = x > left + 7.5 ? left + 1.8 : right - 1.8
  }
  function ring(n) {
    fan(n, (2 * Math.PI) / n, 4.5, turn * 0.41)
  }
  switch (g.level + phase) {
    case 0:
      if (move === 0) fan(5, 0.24, 6.6)
      else if (move === 1) {
        fan(3, 0.29, 7.2)
        cross([2.6])
      } else {
        fan(7, 0.21, 7)
        for (const d of [-1, 1]) shoot(p.x + 2 * d, h + 5.6, -d * 2.3, -6.1)
      }
      break
    case 1:
      if (move !== 1) for (const v of [5, 8, 11]) shoot(x, y, Math.sign(p.x - x) * v, 5, 12)
      if (move === 1) {
        // Furnace slag skips across the floor below the two outer drops.
        rain(2, 4.4)
        shoot(x, h + 0.31, Math.sign(p.x - x || 1) * 6.7, 0)
      } else if (move === 2) rain(5, 1.8)
      break
    case 2:
      wave()
      if (move === 1) for (const d of [-1, 1]) shoot(x, h + 0.5, d * 4.8, 3.9, 5.4)
      if (move === 2) cross([1.75, 3.4])
      break
    case 3:
      if (move === 1) {
        fan(2, 0.22, 7)
        shoot(p.x, h + 5.2, 0, -8)
      } else rush()
      if (move === 2) rain(3, 2.6)
      break
    case 4:
      if (move !== 1) ring(move === 2 ? 16 : 12)
      if (move === 1) for (const d of [-1, 1]) for (const v of [2.7, 5.4]) shoot(x, y, d * v, 3.2, 5)
      if (move === 2) fan(4, 0.27, 5.6)
      break
    case 5:
      if (move === 1) {
        for (const d of [-1, 1]) for (const dx of [1, 4]) shoot(p.x + d * dx, h + 5.8, -d * 2, -8.1)
      } else rain(move === 2 ? 7 : 5)
      if (move === 2) cross([0.65])
      break
    case 6:
      if (move === 1) {
        rush()
        for (const d of [-1, 1]) shoot(x, h + 0.38, d * 4.6, 5.2, 8.5)
      } else {
        wave()
        rain(move === 0 ? 1 : 4, 2.3)
      }
      break
    case 7:
      if (move !== 1) {
        fan(3, 0.34, 7)
        if (move === 0) shoot(left + right - x, h + 3.8, Math.sign(x - p.x) * 4.8, -2.9)
      }
      if (move !== 0) cross(move === 2 ? [0.48, 2.8] : undefined)
      break
    case 8:
      if (move === 1) {
        rush()
        cross([3.3])
      } else rain(move === 0 ? 4 : 6, 2.15)
      fan(move === 2 ? 5 : 2, 0.32, 5)
      break
    case 9:
      if (move === 2) ring(12)
      else fan(5, 0.26, 7)
      if (move) wave()
      break
    case 10:
      if (move === 1) rush()
      else cross()
      if (move === 2) fan(4, 0.38, 6)
      else rain(3)
      break
    case 11:
      if (move === 2) {
        cross([0.56, 3.2])
        rain(5, 2.4)
        fan(3, 0.25, 7.4)
      } else {
        fan(5, 0.32, 7.4)
        if (move) rain(5)
        else wave()
      }
      break
  }
  return plan
}

// All minions lock an aim before firing. A scout leads moving targets,
// a sentry holds its ground and a skimmer dives then retreats.
export function updatePatrol(g, e, i, dt, hurt) {
  const p = g.hero,
    rules = g.rules
  const dx = p.x - e.x
  const near = Math.hypot(dx, p.y + 0.93 - e.y) < 9.5
  const lead = rules.lead * 0.66
  e.flash = Math.max(0, e.flash - dt)
  if (near || e.aim) e.cooldown -= dt
  const patrol = Math.sin(g.time * 1.7 + i)
  if (e.kind === 0) {
    const shift = near ? Math.sign(dx) * (Math.abs(dx) < 3 ? -1 : 1) * 0.9 : patrol * 0.72
    e.x += (e.home + shift - e.x) * dt * 3.4
    e.y = e.h + 1.15 + 0.23 * Math.sin(g.time * 3 + i)
  } else if (e.kind === 1) {
    e.x = e.home
    e.y = e.h + 0.84
  } else if (e.kind === 2) {
    const diving = near && e.cooldown < lead + 0.42
    const target = diving ? Math.max(-1.65, Math.min(1.65, p.x - e.home)) : 1.27 * patrol
    e.x += (e.home + target - e.x) * dt * 5
    e.y += (e.h + (diving ? 0.9 : 1.78 + 0.63 * Math.sin(g.time * 2)) - e.y) * dt * 6
  }
  if (Math.hypot(p.x - e.x, p.y + 0.93 - e.y) < 1) hurt()
  if (!near && !e.aim) return
  if (e.cooldown <= lead && !e.aim) {
    const ahead = e.kind === 0 ? Math.max(-1.4, Math.min(1.4, p.vx * 0.22)) : 0
    e.aim = { x: p.x + ahead, y: p.y + 0.93 }
  }
  if (e.cooldown > 0) return
  g.bullets.push(...volley(g, e))
  e.aim = null
  e.cooldown = (e.kind === 1 ? 1.9 : 2.45) * rules.period
}
