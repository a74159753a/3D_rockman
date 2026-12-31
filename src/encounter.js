import { difficultyOf, planAttack, tactics } from './tactics.js'
// Arena coordinates are relative to the last platform. Phase changes clear hazards.
export function createBoss(level, [left, right, h], phase = 0, rules = difficultyOf()) {
  const base = level === 9 ? [48, 56, 72][phase] : level === 8 ? 48 : 64 + level * 2
  const max = Math.round(base * rules.health)
  return {
    intent: null,
    stun: 0,
    enraged: false,
    frenzyTurn: 0,
    left,
    right,
    h,
    phase,
    max,
    hp: max,
    x: right - 3,
    y: h + 1.5,
    active: false,
    age: 0,
    flash: 0,
    delay: 1.3 * rules.period,
    turn: 0,
    rush: 0,
  }
}
function release(g) {
  const b = g.boss
  const { shots, rushTo } = b.intent
  g.bullets.push(...shots)
  if (rushTo !== null) {
    b.rush = 0.73
    b.from = b.x
    b.to = rushTo
  }
  b.turn++
  if (b.enraged) b.frenzyTurn++
  b.intent = null
  b.delay = tactics(g.level, b.phase).period * g.rules.period * (b.enraged ? 0.8 : 1)
}

export function updateBoss(g, dt, hurt, emit = () => {}) {
  const b = g.boss,
    p = g.hero
  if (!b.active) {
    if (p.ground && p.x >= b.left + 0.5) {
      b.active = true
      p.hp = 8
      p.repair = g.core === 'medic'
      p.special = 0
      p.shield = g.core === 'tide'
      p.immune = 1
      g.bullets = []
      g.hazards = []
      for (const e of g.enemies) e.hp = 0
    }
    return
  }
  b.age += dt
  b.flash = Math.max(0, b.flash - dt)
  if (b.stun > 0) {
    b.stun = Math.max(0, b.stun - dt)
    return
  }
  b.delay -= dt
  if (b.rush > 0) {
    b.rush = Math.max(0, b.rush - dt)
    b.x = b.to + ((b.from - b.to) * b.rush) / 0.73
    b.y = b.h + 1.36
  } else if (b.intent) {
    if (b.delay <= 0) release(g)
  } else {
    const side = b.x < b.left + 7.5 ? -1 : 1
    b.x += (b.left + 7.5 + side * (4.6 + Math.sin(b.age * 1.52) * 1.2) - b.x) * dt * 3
    const high = (g.level === 0 || g.level === 4 || g.level === 5 || b.phase === 1) && b.turn % 2
    const target = b.h + (high ? 2.8 : 1.42) + 0.36 * Math.sin(3 * b.age)
    b.y += (target - b.y) * dt * 5
    if (b.delay <= g.rules.lead) {
      b.intent = planAttack(g)
      b.delay = g.rules.lead
      emit('warning', b.x, b.y)
    }
  }
  if (Math.abs(b.x - p.x) < 1.18 && Math.abs(b.y - p.y - 0.92) < 1.43) hurt()
}

export function hit(g, target, damage, emit, special = false) {
  if (!target.hp) return
  if (special && target === g.boss && tactics(g.level, target.phase).weakness === g.pilot) {
    damage = Math.ceil(damage * 1.5)
    if (!target.stun) {
      target.stun = 0.8
      target.intent = null
      target.rush = 0
      target.delay = g.rules.lead + 0.25
      emit('break', target.x, target.y)
    }
  }
  if (g.core === 'forge' && target === g.boss && target.hp <= target.max / 4) damage++
  target.hp = Math.max(0, target.hp - damage)
  target.flash = 0.09
  emit(target.hp ? 'hit' : 'explode', target.x, target.y)
  if (target !== g.boss) return
  if (target.hp) {
    if (!target.enraged && target.hp <= target.max * 0.35) {
      target.enraged = true
      target.intent = null
      target.delay = g.rules.lead + 0.08
      emit('rage', target.x, target.y)
    }
    return
  }
  if (g.level === 9 && target.phase < 2) {
    g.boss = createBoss(9, g.platforms.at(-1), target.phase + 1, g.rules)
    g.boss.active = true
    // Give both sides room for the new attack pattern.
    if (g.hero.x > g.boss.left + 7.5) g.boss.x = g.boss.left + 3
    g.hero.hp = Math.min(8, g.hero.hp + 2)
    g.hero.immune = 1.5
    for (const b of g.bullets) b.life = 0
  } else {
    g.mode = 'won'
    emit('won', g.hero.x, g.hero.y + 1)
  }
}

export function updateHazards(g, dt, hurt) {
  const { level, hero: p } = g
  if (g.boss.active) return
  if ((level === 5 || level === 9) && (g.storm -= dt) <= 0) {
    g.storm = level === 5 ? 2.3 : 1.84
    g.hazards.push({ x: p.x, y: -3, height: 13, timer: 0.86, active: false, once: true })
  }
  for (const a of g.hazards) {
    a.timer -= dt
    if (a.timer <= 0) {
      if (a.once && a.active) {
        a.done = true
        continue
      }
      a.active = !a.active
      a.timer = a.active ? (a.once ? 0.33 : 0.73) : 2.2
    }
    if (a.active && Math.abs(a.x - p.x) < 0.57 && p.y < a.y + a.height && p.y + 1.7 > a.y) hurt()
  }
  g.hazards = g.hazards.filter((a) => !a.done)
}
