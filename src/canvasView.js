import { plume } from './fire.js'
import { ordnance } from './ordnance.js'
import { portraitFrame } from './expression.js'
import { front, impact, weather } from './atmosphere.js'
import { traces } from './telegraph.js'
import { drawRoute } from './routeView.js'
import { stages } from './campaign.js'
import { skies } from './sky.js'
import { cuts, castingPose } from './weapons.js'
import { clamp } from './game.js'

const { cos, sin, PI } = Math
function pose(p, pilot, running) {
  const base = pilot * 18
  const stride = Math.floor((p.run * 6) / PI) % 12
  if (pilot === 1 && p.combo && p.shot) {
    const i = p.combo - 1
    return 60 + i * 12 + clamp(Math.floor((1 - p.shot / cuts[i].duration) * 12), 0, 11)
  }
  if (p.dash) return base + 14
  if (p.shot || p.charge) {
    if (pilot === 2 && Math.abs(p.aim) > PI / 8) return 56 + Math.round((p.aim * 4) / PI)
    if (!p.ground) return base + 17
    if (running) return 162 + pilot * 6 + stride
    return base + 15
  }
  if (!p.ground) return base + (pilot === 2 && p.vy === 0 ? 16 : 13)
  return base + (running ? 1 + stride : 0)
}

// Same world coordinates and simulation as the WebGL view. The atlas uses
// the production rig and enemy meshes, baked by tools/characters/atlas.js.
export async function canvasView(canvas, game) {
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Canvas 2D unavailable')
  const { level, pilot } = game
  const tint = stages[level].color
  const sheet = new Image(),
    sky = new Image()
  sheet.src = '/battle.webp'
  sky.src = skies[Number(level > 0)]
  await Promise.all([sheet.decode(), sky.decode()])
  const sparks = [],
    rings = []
  const climate = weather(level)
  function streak(x, y, z, vx, vy, width) {
    ctx.beginPath()
    ctx.moveTo(x, -y)
    ctx.lineTo(x + vx, -y - vy)
    ctx.lineWidth = width
    ctx.stroke()
  }
  let lastGame
  function effect(type, x, y, dir, detail) {
    const shock = impact(type, detail)
    if (shock) {
      const [color, r, duration] = shock
      rings.push({ x, y, color, r, duration, age: 0, aspect: type === 'cannon' ? 0.42 : 1 })
    }
    const large = type === 'special' || type === 'explode' || type === 'cannon'
    const color =
      type === 'special'
        ? ['#67deff', '#58ffd7', '#ffb03e'][pilot]
        : type === 'collect'
          ? '#ffe681'
          : type === 'slash'
            ? '#60ffdd'
            : type === 'hurt' || type === 'explode'
              ? '#ff6338'
              : '#9aeaff'
    const n = large ? 26 : type === 'jet' ? 2 : 8
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI * 2,
        v = (1 + Math.random() * 4) * (large ? 1.7 : 1)
      sparks.push({ x, y, vx: v * cos(a), vy: v * sin(a), life: large ? 0.38 : 0.2, color })
    }
  }
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function oval(x, y, w, h, color) {
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, 2 * PI)
    ctx.fillStyle = color
    ctx.fill()
  }
  function glow(x, y, r, color) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.22, color)
    g.addColorStop(1, color + '00')
    rect(x - r, y - r, r * 2, r * 2, g)
  }
  function sprite(index, x, y, size, dir = 1, flash = false) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(dir, 1)
    if (flash) ctx.filter = 'brightness(2.4)'
    const pixels = index >= 196 ? 512 : 256
    ctx.drawImage(
      sheet,
      (index % 14) * 256,
      Math.floor(index / 14) * 256,
      pixels,
      pixels,
      -size / 2,
      -size / 2,
      size,
      size,
    )
    ctx.restore()
  }
  function deck(left, width, y, index) {
    const panel = ctx.createLinearGradient(0, y, 0, y + 1.75)
    panel.addColorStop(0, '#aab6c0')
    panel.addColorStop(0.09, '#485766')
    panel.addColorStop(0.12, '#162436')
    panel.addColorStop(1, '#050d19')
    rect(left, y, width, 1.7, panel)
    for (let x = left + 0.1; x < left + width - 0.5; x += 0.55) {
      rect(x, y + 0.31, 0.47, 1.17, '#354557')
      rect(x + 0.045, y + 0.34, 0.4, 1.12, '#0a1320')
      rect(x + 0.09, y + 0.38, 0.08, 1, '#253244')
    }
    rect(left, y, width, 0.04, '#f7ffff')
    rect(left, y + 0.18, width, 0.055, tint)
    rect(left, y + 1.55, width, 0.05, '#43566c')
    for (const x of [left + 0.08, left + width - 0.4]) {
      rect(x, y + 0.28, 0.32, 1.22, '#bd6d0e')
      for (let j = 0; j < 4; j++) rect(x, y + 0.33 + j * 0.3, 0.32, 0.13, '#0e1b24')
    }
    if (index === 0) {
      const x = left + width - 1.35
      rect(x, y - 1, 0.08, 1, '#273342')
      rect(x - 0.37, y - 1.25, 0.85, 0.55, '#081327')
      ctx.fillStyle = '#ffd451'
      ctx.font = 'bold .52px sans-serif'
      ctx.fillText('››', x - 0.16, y - 0.84)
    }
  }
  function draw(g, t, dt, running, shot) {
    if (g !== lastGame) {
      sparks.length = rings.length = 0
      lastGame = g
    }
    const p = g.hero,
      b = g.boss
    const ratio = Math.min(devicePixelRatio, 1.5, 1920 / innerWidth)
    const w = Math.round(innerWidth * ratio),
      h = Math.round(innerHeight * ratio)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    const cells = level ? 3 : 1
    const cw = sky.width / cells,
      ch = sky.height / cells
    const fit = Math.max(w / cw, h / ch) * 1.08
    const col = level ? (level - 1) % 3 : 0,
      row = level ? Math.floor((level - 1) / 3) : 0
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(
      sky,
      cw * (col + 0.5 + 0.06 * (clamp(p.x / g.boss.left, 0, 1) - 0.5)) - w / fit / 2,
      ch * (row + 0.5) - h / fit / 2,
      w / fit,
      h / fit,
      0,
      0,
      w,
      h,
    )
    rect(0, 0, w, h, '#0b132721')
    let span = b.active ? Math.max(8.6, (16.8 * h) / w) : clamp((17.6 * h) / w, 8.6, 19)
    let cx = b.active
      ? b.left + 7.5
      : Math.max(Math.min(10, (w / h) * span * 0.5), p.x + (w / h) * span * 0.21)
    let cy = b.active ? b.h + 2.5 : span * 0.225 + Math.max(0, p.y) * 0.69
    if (shot) {
      const boss = shot.angle === 'boss',
        wide = shot.angle === 'wide'
      cx = boss ? b.x : p.x + (wide ? shot.progress * 3 : p.dir * 0.3)
      cy = boss ? b.y : p.y + 1
      span = Math.max((boss ? 7 : wide ? 6 : 3.8) + (wide ? 2 : -0.55) * shot.progress, (4 * h) / w)
    }
    const close = shot?.angle === 'close'
    if (close) {
      cy = p.y + [1.67, 1.55, 1.62][pilot]
      cx = p.x
      span = 0.91
    }
    const scale = h / span
    ctx.setTransform(scale, 0, 0, scale, w / 2 - cx * scale, h / 2 + cy * scale)
    if (!g.route.active) {
      ctx.save()
      ctx.lineCap = 'round'
      ctx.strokeStyle = climate.color
      ctx.globalAlpha = climate.opacity
      climate.each(cx, t, streak)
      ctx.restore()
    }
    const outside = (x, r = 2) => Math.abs(x - cx) > (w / scale) * 0.5 + r
    if (!level && !g.route.active) {
      for (let i = 0; i < 5 + g.boss.right / 24; i++) {
        const x = i * 6 + 1 + (cx - 10) * 0.75,
          y = -3.1 + 0.72 * sin(i * 3)
        rect(x - 0.07, y, 0.14, 8, '#2637479c')
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(t * 0.54 + i)
        ctx.fillStyle = '#2a394bab'
        for (let j = 0; j < 3; j++) {
          ctx.rotate((2 * PI) / 3)
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.lineTo(-0.09, -0.58)
          ctx.lineTo(0.05, -2.16)
          ctx.lineTo(0.07, -0.42)
          ctx.fill()
        }
        oval(0, 0, 0.16, 0.16, '#415365')
        ctx.restore()
      }
    }
    g.platforms.forEach(([a, end, y], i) => {
      if (outside((a + end) / 2, (end - a) / 2)) return
      deck(a, end - a, -y, i)
      if (p.x >= a && p.x <= end && p.y >= y) oval(p.x, -y, 0.48, 0.064, '#061322aa')
    })
    drawRoute(ctx, g, t, tint, rect, glow, deck)
    for (const s of g.shards) {
      if (s.taken || outside(s.x)) continue
      ctx.save()
      ctx.translate(s.x, -s.y - 0.08 * sin(3 * t + s.x))
      glow(0, 0, 0.48, '#ffba21')
      ctx.scale(0.65 + 0.22 * sin(3 * t + s.x), 1)
      ctx.rotate(PI / 4)
      rect(-0.2, -0.2, 0.4, 0.4, '#7c4513')
      rect(-0.17, -0.17, 0.34, 0.34, '#ffcc28')
      rect(-0.1, -0.1, 0.2, 0.2, '#fffce7')
      ctx.restore()
    }
    for (const a of g.hazards) {
      if (level === 1 && a.active) {
        ctx.drawImage(
          plume(Math.floor(24 * t) % 12),
          a.x - 1,
          -a.y - a.height * 1.15,
          2,
          a.height * 1.15,
        )
        continue
      }
      const height = a.active || a.timer < 0.84 ? a.height : 0.08
      ctx.globalAlpha = a.active ? 0.88 : 0.29 + 0.16 * sin(t * 20)
      rect(a.x - 0.56, -a.y - height, 1.12, height, tint)
      rect(a.x - 0.08, -a.y - height, 0.16, height, '#ffffff')
      ctx.globalAlpha = 1
    }
    ctx.save()
    ctx.strokeStyle = b.enraged ? '#ff6041' : '#ffbb59'
    ctx.globalAlpha = b.intent ? 0.6 + 0.35 * (1 - b.delay / g.rules.lead) : 0.8
    traces(g, (x, y, u, v, width) => {
      ctx.beginPath()
      ctx.moveTo(x, -y)
      ctx.lineTo(u, -v)
      ctx.lineWidth = width
      ctx.stroke()
    })
    ctx.restore()
    for (const e of g.enemies)
      if (e.hp && !outside(e.x)) {
        sprite(120 + level * 3 + e.kind, e.x, -e.y, 3.1, e.x > p.x ? 1 : -1, e.flash)
        glow(e.x, -e.y, e.aim ? 0.44 : 0.17, '#ff4921')
      }
    if (b.active && b.hp) {
      sprite(150 + level + b.phase, b.x, -b.y, 5.3, b.x > p.x ? 1 : -1, b.flash)
      glow(
        b.x,
        -b.y,
        b.intent ? 0.71 + 0.18 * cos(36 * t) : 0.29,
        b.stun ? '#58ffee' : b.enraged ? '#ff3824' : tint,
      )
    }
    if (close) sprite(224 + 28 * pilot + 2 * portraitFrame(shot), cx, -cy, 0.91, p.dir)
    else if (shot) sprite(196 + pilot * 2, p.x, -p.y - 1, 2.8, p.dir)
    else
      sprite(pose(castingPose(g), pilot, running), p.x, -p.y - 1, 4, p.dir, p.immune && sin(27 * t) > 0)
    if (!shot && p.charge > 0.12)
      glow(p.x + 0.55 * p.dir, -p.y - 1.18, 0.25 + p.charge * 0.55, '#3cddff')
    for (const o of g.bullets) {
      if (outside(o.x)) continue
      const r = o.power ? 0.42 : o.hostile ? 0.16 : 0.12
      ctx.save()
      ctx.translate(o.x, -o.y)
      ctx.rotate(-Math.atan2(o.vy, o.vx))
      if (o.special) {
        if (o.wave) {
          glow(0, 0, 1.6, '#14ffbe')
          for (const [x, width, color] of [
            [-0.36, 0.055, '#39ffc4'],
            [0, 0.16, '#29ffc4'],
            [0, 0.063, 'white'],
          ]) {
            ctx.beginPath()
            ctx.moveTo(x - 0.72, -1.48)
            ctx.quadraticCurveTo(x + 1.1, 0, x - 0.72, 1.48)
            ctx.strokeStyle = color
            ctx.lineWidth = width
            ctx.stroke()
          }
        } else if (pilot === 0) {
          ctx.scale(3, 1)
          glow(-0.26, 0, 1, '#22caff')
          oval(-0.34, 0, 0.74, 0.13, 'white')
          for (const y of [-0.29, 0.29]) oval(-0.48, y, 0.5, 0.032, '#7dffff')
        } else {
          ctx.scale(2.7, 1)
          glow(-0.12, 0, 0.5, '#ff6923')
          oval(-0.1, 0, 0.25, 0.08, '#fffaa6')
        }
        ctx.restore()
        continue
      }
      if (o.hostile) {
        ctx.drawImage(ordnance(level), -0.98, -0.48, 1.6, 0.96)
        ctx.restore()
        continue
      }
      ctx.scale(2.25, 1)
      glow(0, 0, 2 * r, o.pistol ? '#ff8620' : '#23daff')
      oval(0, 0, r * 0.76, r * 0.76, 'white')
      ctx.restore()
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const a = rings[i]
      a.age += dt
      if (a.age >= a.duration) {
        rings.splice(i, 1)
        continue
      }
      const { scale, alpha } = front(a.age, a.duration)
      ctx.save()
      ctx.strokeStyle = a.color
      ctx.globalAlpha = alpha
      ctx.lineWidth = 0.034
      for (const factor of [1, 0.7]) {
        const r = factor * a.r * scale
        ctx.beginPath()
        ctx.ellipse(a.x, -a.y, r * a.aspect, r, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]
      s.life -= dt
      if (s.life <= 0) {
        sparks.splice(i, 1)
        continue
      }
      s.vy -= 12 * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      rect(s.x, -s.y, 0.03 + s.life * 0.28, 0.045, s.color)
    }
  }
  return {
    draw,
    effect,
    dispose() {
      sparks.length = rings.length = 0
    },
  }
}
