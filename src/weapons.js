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
  let healed = false
  for (const target of g.boss.active ? [g.boss] : g.enemies) {
    const dx = (target.x - p.x) * p.dir
    const reach = (target === g.boss ? 3.15 : 2.63) + (p.combo === 5 ? 0.4 : 0)
    if (target.hp && dx >= -0.65 && dx < reach && Math.abs(y - target.y) < 1.93) {
      const finisher = p.combo === 5
      hit(g, target, finisher ? g.build.primaryDamage : cut.damage, emit)
      if (finisher && g.build.passive && !healed && p.hp < 8) {
        p.hp++
        healed = true
        emit('collect', p.x, y)
      }
    }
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
    if (p.shot || keys.fire || p.queued) aimPistols(p, keys)
    if (p.shot || !(keys.fire || p.queued)) return
    p.hand *= -1
  } else {
    if (keys.fire) {
      const last = p.charge
      const next = last + dt * (g.build.passive ? 4 / 3 : 1)
      p.charge = next >= chargeTime - 1e-9 ? chargeTime : next
      if (last < chargeTime && p.charge === chargeTime)
        emit('charged', p.x + p.dir * 0.75, p.y + 1, p.dir)
    } else {
      power = p.charge >= chargeTime
      p.charge = 0
    }
    if (!power && (!p.queued || p.shot)) return
  }
  p.queued = 0
  p.shot = pistol ? g.build.shotSteps * dt : power ? 0.26 : 0.15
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
    damage: power ? g.build.primaryDamage : pistol ? 1 : 2,
    power,
    pistol,
  })
  emit(power ? 'cannon' : pistol ? 'pistol' : 'fire', x, y, p.dir, pistol ? p.aim : 0)
}

function aimPistols(p, keys) {
  const dx = keys.aim?.x ?? Number(!!keys.right) - Number(!!keys.left)
  const dy = keys.aim?.y ?? Number(!!keys.up) - Number(!!keys.down)
  if (dx && (!p.dash || keys.aim)) p.dir = Math.sign(dx)
  p.aim = Math.atan2(dy, Math.abs(dx))
}

export function specialAttack(g, keys, emit) {
  const { hero: p, pilot, build } = g
  if (!build.unlocked || p.special > 0) return
  p.special = g.specialDelay
  const fan = pilot === 2
  if (fan) aimPistols(p, keys)
  for (const offset of fan ? [-2, -1, 0, 1, 2] : [0]) {
    const angle = fan ? p.aim + offset * 0.19 : 0
    const dx = Math.cos(angle) * p.dir,
      dy = Math.sin(angle)
    const speed = [32, 16, 24][pilot]
    g.bullets.push({
      x: p.x + dx * 0.55,
      y: p.y + 1 + dy * 0.55,
      vx: dx * speed,
      vy: dy * speed,
      life: pilot === 1 ? 1 : 0.72,
      damage: (offset ? 3 : build.damage) * (g.trial?.boost ? 2 : 1),
      special: true,
      power: pilot === 0,
      wave: pilot === 1,
      pierced: fan ? null : new Set(),
    })
  }
  emit('special', p.x + p.dir * 0.55, p.y + 1, p.dir, pilot)
}

// Overlay the release pose only while the primary weapon is idle, so casting
// never changes the combo timer, the charge level or the next firing time.
export function castingPose(g) {
  const p = g.hero
  if (!p.special || p.shot) return p
  const remaining = 0.27 - (g.specialDelay - p.special)
  if (remaining <= 0) return p
  if (g.pilot === 1) return { ...p, combo: 5, shot: remaining }
  return { ...p, shot: remaining }
}
