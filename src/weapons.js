import { hit } from './encounter.js'

export const chargeTime = 0.8
// Strike time also drives the animation's contact pose.
export const cuts = [
  { name: '落刃', duration: 0.29, contact: 0.45, damage: 4 },
  { name: '橫收', duration: 0.32, contact: 0.39, damage: 4 },
  { name: '挑空', duration: 0.29, contact: 0.48, damage: 5 },
  { name: '迴旋', duration: 0.33, contact: 0.52, damage: 5 },
  { name: '斷鋼', duration: 0.48, contact: 0.61, damage: 11 },
]

function slash(g, held, emit) {
  const p = g.hero
  if (!p.shot && (held || p.queued)) {
    p.linked = !!p.chain
    p.combo = p.chain ? (p.combo % 5) + 1 : 1
    p.shot = cuts[p.combo - 1].duration
    p.chain = p.shot + 0.26
    p.queued = 0
    p.struck = false
  }
  if (!p.chain) p.combo = 0
  if (!p.shot || p.struck) return
  const cut = cuts[p.combo - 1]
  if (p.shot > cut.duration * (1 - cut.contact)) return
  p.struck = true
  const y = p.y + 1
  emit('slash', p.x + p.dir * 1.2, y, p.dir, p.combo)
  for (const target of g.boss.active ? [g.boss] : g.enemies) {
    const dx = (target.x - p.x) * p.dir
    const reach = (target === g.boss ? 3.15 : 2.63) + (p.combo === 5 ? 0.4 : 0)
    if (target.hp && dx >= -0.65 && dx < reach && Math.abs(y - target.y) < 1.93)
      hit(g, target, cut.damage, emit)
  }
}

export function attack(g, keys, dt, emit) {
  const { hero: p, pilot } = g
  const pressed = keys.fire && !p.trigger
  p.trigger = !!keys.fire
  if (pressed) p.queued = pilot === 1 ? 0.2 : 0.14
  if (pilot === 1) return slash(g, keys.fire, emit)
  const pistol = pilot === 2
  let power = false
  if (pistol) {
    const dx = keys.aim?.x ?? Number(!!keys.right) - Number(!!keys.left)
    const dy = keys.aim?.y ?? Number(!!keys.up) - Number(!!keys.down)
    if (p.shot || keys.fire || p.queued) {
      if (dx && (!p.dash || keys.aim)) p.dir = Math.sign(dx)
      p.aim = Math.atan2(dy, Math.abs(dx))
    }
    if (p.shot || !(keys.fire || p.queued)) return
    p.hand *= -1
  } else {
    if (keys.fire) {
      const last = p.charge
      p.charge = last + dt >= chargeTime - 1e-9 ? chargeTime : last + dt
      if (last < chargeTime && p.charge === chargeTime)
        emit('charged', p.x + p.dir * 0.75, p.y + 1, p.dir)
    } else {
      power = p.charge >= chargeTime
      p.charge = 0
    }
    if (!power && (!p.queued || p.shot)) return
  }
  p.queued = 0
  p.shot = pistol ? 0.097 : power ? 0.26 : 0.15
  const dx = Math.cos(p.aim) * p.dir,
    dy = Math.sin(p.aim)
  const x = p.x + dx * (pistol ? 0.84 : 0.71),
    y = p.y + 1 + (pistol ? 0.84 * dy : 0)
  const speed = power ? 30 : pistol ? 26 : 22
  g.bullets.push({
    x,
    y,
    vx: dx * speed,
    vy: dy * speed,
    life: 0.78,
    damage: power ? 12 : pistol ? 1 : 2,
    power,
    pistol,
  })
  emit(power ? 'cannon' : pistol ? 'pistol' : 'fire', x, y, p.dir, pistol ? p.aim : 0)
}
