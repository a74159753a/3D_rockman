// Arena coordinates are relative to the last platform. Phase changes clear hazards.
export function createBoss(level, [left, right, h], phase = 0) {
  const max = level === 9 ? [48, 56, 72][phase] : level === 8 ? 48 : 64 + level * 2
  return {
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
    delay: 1.3,
    turn: 0,
    rush: 0,
  }
}
function shoot(g, x, y, vx, vy, gravity = 0) {
  g.bullets.push({ x, y, vx, vy, gravity, life: 4, hostile: true })
}
function attack(g) {
  const b = g.boss,
    p = g.hero
  const { x, y, left, right, h, turn } = b
  const angle = Math.atan2(p.y + 0.88 - y, p.x - x)
  const fan = (n, spread, v) => {
    for (let i = 0; i < n; i++) {
      const a = angle + (i - (n - 1) / 2) * spread
      shoot(g, x, y, Math.cos(a) * v, Math.sin(a) * v)
    }
  }
  const wave = () => {
    for (const dir of [-1, 1]) for (const dy of [0.27, 0.66]) shoot(g, x, h + dy, dir * 7.8, 0)
  }
  const rain = (n) => {
    for (let i = 0; i < n; i++)
      shoot(g, p.x + (i - (n - 1) / 2) * 1.55, h + 5.4 + Math.abs(i - (n - 1) / 2) * 0.37, 0, -6.8)
  }
  const cross = () => {
    for (const dir of [-1, 1])
      for (let j = 0; j < 2; j++) shoot(g, dir === 1 ? left : right, h + 0.48 + j * 1.8, dir * 5.9, 0)
  }
  const rush = () => {
    b.rush = 0.73
    b.from = x
    b.to = x > left + 7.5 ? left + 1.8 : right - 1.8
  }
  switch (g.level) {
    case 0:
      fan(5, 0.24, 6.6)
      break
    case 1:
      for (const speed of [5, 8, 11]) shoot(g, x, y, Math.sign(p.x - x) * speed, 5, 12)
      break
    case 2:
      wave()
      if (turn % 2) fan(2, 0.31, 5)
      break
    case 3:
      if (turn % 2) fan(3, 0.19, 7)
      else rush()
      break
    case 4:
      for (let j = 0; j < 12; j++)
        shoot(
          g,
          x,
          y,
          4.5 * Math.cos((j * Math.PI) / 6 + turn),
          4.5 * Math.sin((j * Math.PI) / 6 + turn),
        )
      break
    case 5:
      rain(5)
      break
    case 6:
      if (turn % 2) rush()
      else {
        wave()
        rain(1)
      }
      break
    case 7:
      if (turn % 2) cross()
      else fan(3, 0.34, 7)
      break
    case 8:
      if (turn % 2) rush()
      else rain(4)
      fan(2, 0.32, 5)
      break
    case 9:
      if (b.phase === 0) {
        fan(5, 0.26, 7)
        if (turn % 2) wave()
      }
      if (b.phase === 1) {
        if (turn % 2) rush()
        else cross()
        rain(3)
      }
      if (b.phase === 2) {
        fan(5, 0.32, 7.4)
        if (turn % 2) rain(5)
        else wave()
      }
  }
  b.turn++
  b.delay =
    g.level === 9
      ? [1.65, 1.55, 1.26][b.phase]
      : [1.64, 1.65, 1.65, 2.22, 1.25, 1.44, 1.95, 1.66, 1.94][g.level]
}

export function updateBoss(g, dt, hurt) {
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
  b.delay -= dt
  if (b.rush > 0) {
    b.rush = Math.max(0, b.rush - dt)
    b.x = b.to + ((b.from - b.to) * b.rush) / 0.73
    b.y = b.h + 1.36
  } else {
    const side = b.x < b.left + 7.5 ? -1 : 1
    b.x += (b.left + 7.5 + side * (4.6 + Math.sin(b.age * 1.52) * 1.2) - b.x) * dt * 3
    const high = (g.level === 0 || g.level === 4 || g.level === 5 || b.phase === 1) && b.turn % 2
    const target = b.h + (high ? 2.8 : 1.42) + 0.36 * Math.sin(3 * b.age)
    b.y += (target - b.y) * dt * 5
    if (b.delay <= 0) attack(g)
  }
  if (Math.abs(b.x - p.x) < 1.18 && Math.abs(b.y - p.y - 0.92) < 1.43) hurt()
}

export function hit(g, target, damage, emit) {
  if (!target.hp) return
  if (g.core === 'forge' && target === g.boss && target.hp <= target.max / 4) damage++
  target.hp = Math.max(0, target.hp - damage)
  target.flash = 0.09
  emit(target.hp ? 'hit' : 'explode', target.x, target.y)
  if (target !== g.boss || target.hp) return
  if (g.level === 9 && target.phase < 2) {
    g.boss = createBoss(9, g.platforms.at(-1), target.phase + 1)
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
