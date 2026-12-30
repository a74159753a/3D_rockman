// Surface coordinates are [left edge, right edge, height]. Actors move only in XY.
export const platforms = [
  [-5, 9, 0],
  [10.8, 16.4, 1.2],
  [18, 25, 0.2],
  [27, 31, 1.6],
  [33, 41, 0],
  [43, 47, 1.3],
  [49, 53, 2.6],
  [55, 62, 1],
  [64, 69, 0],
  [71, 76, 1.4],
  [78, 88, 2.5],
]
export const goal = 84
export const maxHP = 8
export const dashDelay = 0.72
export const step = 1 / 120
export const clamp = (x, a, b) => Math.max(a, Math.min(x, b))

export function createGame() {
  const shards = []
  for (const i of [0, 2, 4, 5, 8, 9]) {
    const [, edge, y] = platforms[i]
    for (const u of [-1, 0, 1]) {
      shards.push({ x: edge + 0.9 + u * 1.05, y: y + 2.35 + u * 0.5 - u * u * 0.44, taken: false })
    }
  }
  return {
    mode: 'ready',
    time: 0,
    checkpoint: 0,
    shards,
    bullets: [],
    enemies: [1, 2, 4, 6, 7, 9, 10].map((index, i) => {
      const [a, b, h] = platforms[index]
      const home = (a + b) / 2 + 0.45
      return { x: home, home, y: h + 1.05, h, hp: 3, flash: 0, cooldown: 1.5 + i * 0.12 }
    }),
    hero: {
      x: 4,
      y: 0,
      dir: 1,
      vy: 0,
      ground: true,
      hp: maxHP,
      immune: 0,
      buffer: 0,
      grace: 0,
      dash: 0,
      cooldown: 0,
      shot: 0,
      run: 0,
    },
  }
}

export function tick(g, keys, emit = () => {}) {
  if (g.mode !== 'playing') return
  g.time += step
  const p = g.hero
  const axis = Number(!!keys.right) - Number(!!keys.left)
  for (const key of ['immune', 'cooldown', 'dash', 'shot', 'buffer', 'grace'])
    p[key] = Math.max(0, p[key] - step)
  if (p.ground) p.grace = 0.095
  if (keys.jump) p.buffer = 0.13
  if (axis && !p.dash) p.dir = axis
  if (keys.dash && !p.cooldown) {
    p.dash = 0.16
    p.cooldown = dashDelay
    p.vy = 0
    emit('dash', p.x, p.y + 0.55)
  }
  if (p.buffer && p.grace) {
    p.vy = 12.8
    p.grace = p.buffer = p.dash = 0
    emit('jump', p.x, p.y)
  }
  if (keys.fire && !p.shot) {
    p.shot = 0.155
    g.bullets.push({ x: p.x + p.dir * 0.8, y: p.y + 1, vx: p.dir * 22, vy: 0, life: 0.72 })
    emit('fire', p.x + p.dir * 0.88, p.y + 1, p.dir)
  }
  const vx = p.dash ? p.dir * 17 : axis * 6.3
  const prevX = p.x
  p.x = clamp(p.x + vx * step, 0, 87)
  p.run += Math.abs(vx) * step * 2.6
  const prevY = p.y
  if (!p.dash) p.vy -= 31 * step
  p.y += p.vy * step
  p.ground = false
  for (const [i, [a, b, h]] of platforms.entries()) {
    // A low dash cannot tunnel through the edge of a taller platform.
    if (prevY < h) {
      if (prevX <= a - 0.22 && p.x > a - 0.22) p.x = a - 0.22
      if (prevX >= b + 0.22 && p.x < b + 0.22) p.x = b + 0.22
    }
    if (p.x >= a - 0.18 && p.x <= b + 0.18 && prevY >= h && p.y <= h && p.vy <= 0) {
      p.ground = true
      p.y = h
      p.vy = 0
      if (i > g.checkpoint) g.checkpoint = i
      break
    }
  }

  function hurt(fall = false) {
    if (!fall && (p.immune || p.dash)) return
    p.hp = Math.max(0, p.hp - (fall ? 2 : 1))
    p.immune = 1.25
    if (fall) {
      const [a, , h] = platforms[g.checkpoint]
      p.x = g.checkpoint ? a + 1 : 4
      p.y = h
      p.vy = p.dash = 0
      p.ground = true
    }
    emit('hurt', p.x, p.y + 1)
    if (!p.hp) g.mode = 'lost'
  }
  if (p.y < -4) hurt(true)
  for (const s of g.shards) {
    if (!s.taken && Math.abs(s.x - p.x) < 0.65 && s.y > p.y - 0.42 && s.y < p.y + 2) {
      s.taken = true
      emit('collect', s.x, s.y)
    }
  }
  for (const [i, e] of g.enemies.entries()) {
    if (!e.hp) continue
    e.flash = Math.max(0, e.flash - step)
    e.x = e.home + 0.72 * Math.sin(g.time * 1.7 + i)
    e.y = e.h + 1.15 + 0.23 * Math.sin(g.time * 3 + i)
    const dx = p.x - e.x,
      dy = p.y + 0.93 - e.y
    const distance = Math.hypot(dx, dy)
    if (distance < 1) hurt()
    if (distance < 9.5) {
      e.cooldown -= step
      if (e.cooldown <= 0 && distance > 0.1) {
        e.cooldown = 2.45
        g.bullets.push({
          x: e.x,
          y: e.y,
          vx: (dx / distance) * 5.4,
          vy: (dy / distance) * 5.4,
          life: 2.5,
          hostile: true,
        })
      }
    }
  }
  for (const b of g.bullets) {
    b.x += step * b.vx
    b.y += step * b.vy
    b.life -= step
    if (platforms.some(([a, end, h]) => b.x >= a && b.x <= end && b.y < h && b.y > h - 1.7)) {
      b.life = 0
      emit('hit', b.x, b.y)
      continue
    }
    if (b.hostile) {
      if (Math.abs(b.x - p.x) < 0.42 && Math.abs(b.y - p.y - 0.9) < 0.85) {
        hurt()
        b.life = 0
      }
    } else {
      for (const e of g.enemies) {
        if (e.hp && Math.abs(b.x - e.x) < 0.82 && Math.abs(b.y - e.y) < 0.67) {
          e.hp--
          e.flash = 0.09
          emit(e.hp ? 'hit' : 'explode', e.x, e.y)
          b.life = 0
          break
        }
      }
    }
  }
  g.bullets = g.bullets.filter((b) => b.life > 0)
  if (p.hp && p.x >= goal && p.ground) {
    g.mode = 'won'
    emit('won', p.x, p.y + 1)
  }
}
