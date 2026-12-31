import {
  createRoute,
  origin,
  relayIndex,
  reachRelay,
  routeAction,
  interact,
  moveLifts,
  relocate,
} from './exploration.js'
import { stats } from './training.js'
import { attack, specialAttack } from './weapons.js'
import { layout } from './campaign.js'
import { createBoss, updateBoss, updateHazards, hit } from './encounter.js'
export const maxHP = 8
export const dashDelay = 0.72
export const step = 1 / 120
export const clamp = (x, a, b) => Math.max(a, Math.min(x, b))

export function createGame(level = 0, pilot = 0, core = null, build = stats(pilot)) {
  const platforms = layout(level)
  const hazards = [1, 4, 7].includes(level)
    ? [2, 4, 6, 8].map((i) => {
        const [a, b, y] = platforms[i]
        return { x: (a + b) / 2, y, height: level === 7 ? 3.9 : 1.65, timer: 0.3 * i, active: false }
      })
    : []
  const patrols = [
    [1, 2, 4, 6, 7, 9],
    [1, 3, 4, 5, 7, 8, 9],
    [1, 2, 3, 5, 6, 8, 9],
    [1, 3, 4, 6, 7, 9],
    [1, 2, 3, 5, 7, 8, 9],
    [1, 2, 4, 5, 6, 7, 9],
    [1, 2, 3, 5, 6, 7, 8, 9],
    [1, 2, 3, 4, 6, 8, 9],
    [1, 3, 4, 5, 7, 8, 9],
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
  ]
  const shards = []
  for (const i of [0, 2, 4, 5, 8, 9]) {
    const [, edge, y] = platforms[i]
    for (const u of [-1, 0, 1]) {
      shards.push({
        x: edge + (level === 8 ? 1.8 : 0.9) + u * 1.05,
        y: y + (level === 8 ? 3.52 : 2.35) + u * 0.5 - u * u * 0.44,
        taken: false,
      })
    }
  }
  return {
    mode: 'ready',
    core,
    route: createRoute(level),
    build,
    specialDelay: build.delay * (core === 'flux' ? 0.5 : 1),
    dashDelay: core === 'wind' ? 0.5 : dashDelay,
    level,
    pilot,
    platforms,
    hazards,
    storm: 2.5,
    boss: createBoss(level, platforms.at(-1)),
    time: 0,
    checkpoint: 0,
    shards,
    bullets: [],
    enemies: patrols[level].map((index, i) => {
      const [a, b, h] = platforms[index]
      const home = (a + b) / 2 + 0.45
      const kind = level === 0 ? 0 : (level + i) % 3
      return {
        kind,
        x: home,
        home,
        y: h + (kind === 1 ? 0.84 : 1.05),
        h,
        hp: kind === 1 ? 5 : 3,
        flash: 0,
        cooldown: kind === 0 ? 1.45 : 0.94,
      }
    }),
    hero: {
      x: 4,
      y: 0,
      dir: 1,
      vy: 0,
      ground: true,
      hp: maxHP,
      repair: core === 'medic',
      shield: core === 'tide',
      immune: 0,
      buffer: 0,
      grace: 0,
      dash: 0,
      cooldown: 0,
      special: 0,
      shot: 0,
      run: 0,
      vx: 0,
      combo: 0,
      chain: 0,
      queued: 0,
      trigger: false,
      charge: 0,
      hand: -1,
      aim: 0,
      hover: pilot === 2 && build.passive ? 1.25 : 0.75,
      extra: true,
    },
  }
}

export function tick(g, keys, emit = () => {}) {
  if (g.mode !== 'playing') return
  g.time += step
  const { hero: p, level, pilot, route: r } = g
  if (keys.interact) {
    const inside = r.active
    interact(g, emit)
    if (inside !== r.active) return
  }
  if (r.active) moveLifts(g, step)
  const platforms = r.active ? r.platforms : g.platforms
  const field = !g.boss.active && !r.active && !r.cleared
  const axis = Number(!!keys.right) - Number(!!keys.left)
  for (const key of [
    'immune',
    'cooldown',
    'special',
    'dash',
    'shot',
    'buffer',
    'grace',
    'chain',
    'queued',
  ])
    p[key] = p[key] <= step + 1e-9 ? 0 : p[key] - step
  if (p.ground) {
    p.grace = 0.095
    p.extra = true
    p.bonusJumps = Number(g.core === 'wings') + Number(level === 8 && r.cleared)
    p.hover = pilot === 2 && g.build.passive ? 1.25 : 0.75
  }
  if (keys.jump) p.buffer = 0.13
  if (axis && !p.dash) p.dir = axis
  if (keys.dash && !p.cooldown) {
    p.dashDir = p.dir
    p.dash = g.core === 'stride' ? 0.22 : 0.16
    p.cooldown = g.dashDelay
    p.vy = 0
    emit('dash', p.x, p.y + 0.55)
  }
  if (p.buffer && (p.grace || (pilot === 1 && p.extra) || p.bonusJumps)) {
    if (!p.grace) {
      if (pilot === 1 && p.extra) p.extra = false
      else p.bonusJumps--
    }
    p.vy = 12.8
    p.grace = p.buffer = p.dash = 0
    emit('jump', p.x, p.y)
  }

  if (keys.special) specialAttack(g, keys, emit)
  attack(g, keys, step, emit)
  if (g.mode !== 'playing') return
  // Let players read the relay prompt without drifting off the deck.
  const atRelay = !axis && routeAction(g) === 'enter'
  if (atRelay) p.vx = 0
  const ice = level === 3 && field
  p.vx = ice ? p.vx + clamp(axis * 6.3 - p.vx, -26 * step, 26 * step) : axis * 6.3
  let vx = p.dash ? p.dashDir * 17 : p.vx
  if (field && !p.dash && !atRelay) {
    if (level === 0 && !p.ground) vx += 0.55
    if (level === 2) vx -= Math.max(0, Math.sin(g.time * 2.4)) * 1.1
    if (level === 6 && p.ground) vx += g.checkpoint % 2 ? 1.08 : -1.08
  }
  const prevX = p.x
  p.x = r.active
    ? clamp(p.x + vx * step, origin + 0.4, origin + (r.online ? 33.6 : 18.6))
    : clamp(p.x + vx * step, g.boss.active ? g.boss.left + 0.42 : 0, g.boss.right - 0.42)
  p.run += Math.abs(vx) * step * 2.6
  const prevY = p.y
  if (!p.dash) {
    if (pilot === 2 && !p.ground && p.vy <= 0 && keys.holdJump && p.hover > 0) {
      p.vy = 0
      p.hover -= step
    } else p.vy -= (level === 8 ? 21 : 31) * step
  }
  p.y += p.vy * step
  p.ground = false
  for (const [i, [a, b, h]] of platforms.entries()) {
    // A low dash cannot tunnel through the edge of a taller platform.
    if (!r.active && prevY < h) {
      if (prevX <= a - 0.22 && p.x > a - 0.22) p.x = a - 0.22
      if (prevX >= b + 0.22 && p.x < b + 0.22) p.x = b + 0.22
    }
    if (p.x >= a - 0.18 && p.x <= b + 0.18 && prevY >= h && p.y <= h && p.vy <= 0) {
      p.ground = true
      p.y = h
      p.vy = 0
      if (r.active) r.ride = i
      else if (i > g.checkpoint) {
        g.checkpoint = i
        if (i === relayIndex) {
          reachRelay(g)
          emit('relay', p.x, p.y + 1)
        }
      }
      break
    }
  }

  function hurt(fall = false) {
    if (!fall && (p.immune || p.dash || atRelay)) return
    p.immune = g.core === 'arc' ? 1.8 : 1.25
    if (!fall && p.shield) {
      p.shield = false
      emit('charged', p.x, p.y + 1, p.dir)
      return
    }
    p.hp = Math.max(0, p.hp - (fall && g.core !== 'anchor' ? 2 : 1))
    if (p.hp > 0 && p.hp <= 2 && p.repair) {
      p.hp += 3
      p.repair = false
      emit('collect', p.x, p.y + 1)
    }
    if (fall) {
      const [a, , h] = platforms[g.checkpoint]
      p.x = g.checkpoint ? a + 1 : 4
      p.y = h
      p.vy = p.dash = p.vx = 0
      p.ground = true
    }
    emit('hurt', p.x, p.y + 1)
    if (!p.hp) g.mode = 'lost'
  }
  if (r.active) {
    if (p.y < -4) {
      const restore = r.online ? 2 : 0
      relocate(g, platforms[restore])
      r.ride = restore
      emit('dash', p.x, p.y)
    }
    for (const b of g.bullets) {
      b.x += b.vx * step
      b.y += b.vy * step
      b.life -= step
    }
    g.bullets = g.bullets.filter((b) => b.life > 0)
    return
  }
  if (p.y < -4) hurt(true)
  if (!p.hp) return
  updateBoss(g, step, hurt)
  if (field) updateHazards(g, step, hurt)
  if (!p.hp) return
  for (const s of g.shards) {
    if (
      !s.taken &&
      Math.abs(s.x - p.x) < (g.core === 'echo' ? 1.3 : 0.65) &&
      s.y > p.y - 0.42 &&
      s.y < p.y + 2
    ) {
      s.taken = true
      if (g.shards.filter((s) => s.taken).length % (g.core === 'bloom' ? 2 : 3) === 0)
        p.hp = Math.min(maxHP, p.hp + 1)
      emit('collect', s.x, s.y)
    }
  }
  for (const [i, e] of g.enemies.entries()) {
    if (!e.hp) continue
    e.flash = Math.max(0, e.flash - step)
    e.x = e.home + (e.kind === 1 ? 0 : e.kind === 2 ? 1.27 : 0.72) * Math.sin(g.time * 1.7 + i)
    e.y =
      e.h +
      (e.kind === 1
        ? 0.84
        : e.kind === 2
          ? 1.62 + Math.sin(g.time * 2) * 0.63
          : 1.15 + 0.23 * Math.sin(g.time * 3 + i))
    const dx = p.x - e.x,
      dy = p.y + 0.93 - e.y
    const distance = Math.hypot(dx, dy)
    if (distance < 1) hurt()
    if (!p.hp) return
    if (distance < 9.5) {
      e.cooldown -= step
      if (e.cooldown <= 0 && distance > 0.1) {
        e.cooldown = e.kind === 1 ? 1.9 : 2.45
        if (e.kind === 1) {
          for (const slope of [-1.45, 1.45])
            g.bullets.push({
              x: e.x,
              y: e.y,
              vx: (dx / distance) * 5,
              vy: (dy / distance) * 5 + slope,
              life: 2.5,
              hostile: true,
            })
        }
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
  const wave = pilot === 1 ? g.bullets.find((b) => b.wave) : null
  for (const b of g.bullets) {
    if (b.life <= 0) continue
    const flight = b.hostile && g.core === 'frost' ? step * 0.8 : step
    b.x += flight * b.vx
    b.vy -= (b.gravity || 0) * flight
    b.y += flight * b.vy
    b.life -= flight
    if (platforms.some(([a, end, h]) => b.x >= a && b.x <= end && b.y < h && b.y > h - 1.7)) {
      b.life = 0
      emit('hit', b.x, b.y)
      continue
    }
    if (b.hostile) {
      if (wave?.life > 0 && Math.abs(wave.x - b.x) < 0.65 && Math.abs(wave.y - b.y) < 1.5) {
        b.life = 0
        emit('hit', b.x, b.y)
        continue
      }
      if (
        pilot === 1 &&
        p.shot > 0.08 &&
        Math.abs(b.y - p.y - 1) < 1.5 &&
        (b.x - p.x) * p.dir > -0.25 &&
        (b.x - p.x) * p.dir < 2.2
      ) {
        b.life = 0
        emit('hit', b.x, b.y)
        continue
      }
      if (Math.abs(b.x - p.x) < 0.42 && Math.abs(b.y - p.y - 0.9) < 0.85) {
        hurt()
        b.life = 0
      }
    } else {
      const targets = g.boss.active ? [g.boss] : g.enemies
      for (const e of targets) {
        const boss = e === g.boss
        if (
          e.hp &&
          !b.pierced?.has(e) &&
          Math.abs(b.x - e.x) < (boss ? 1.32 : 0.82) &&
          Math.abs(b.y - e.y) < (boss ? 1.17 : 0.67) + (b.wave ? 0.85 : b.power ? 0.31 : 0)
        ) {
          hit(g, e, b.damage || 1, emit)
          if (b.pierced && !boss) {
            b.pierced.add(e)
            continue
          }
          b.life = 0
          break
        }
      }
    }
    if (g.mode !== 'playing') break
  }
  g.bullets = g.bullets.filter((b) => b.life > 0)
}

export function retryBoss(previous) {
  const g = createGame(previous.level, previous.pilot, previous.core, previous.build)
  g.time = previous.time
  g.route.cleared = previous.route.cleared
  g.shards = previous.shards.map((s) => ({ ...s }))
  g.checkpoint = g.platforms.length - 1
  g.hero.x = g.boss.left + 2
  g.hero.y = g.boss.h
  updateBoss(g, 0, () => {})
  return g
}

export function resumeArena(checkpoint, build) {
  const g = createGame(checkpoint.level, checkpoint.unit, checkpoint.core, build)
  g.time = checkpoint.seconds
  g.shards.forEach((s, i) => {
    s.taken = checkpoint.chips.includes(i)
  })
  g.route.cleared = !!checkpoint.cleared
  if (checkpoint.mid) {
    g.checkpoint = relayIndex
    reachRelay(g)
    relocate(g, g.platforms[relayIndex])
    return g
  }
  return retryBoss(g)
}
