import { front, impact } from './atmosphere.js'
import * as T from 'three'

function spriteMap(smoke) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  for (let i = 0; i < (smoke ? 52 : 1); i++) {
    const x = smoke ? 34 + Math.random() * 60 : 64
    const y = smoke ? 34 + Math.random() * 60 : 64
    const r = smoke ? 14 + Math.random() * 20 : 64
    const gradient = g.createRadialGradient(x, y, 0, x, y, r)
    gradient.addColorStop(0, smoke ? '#ffffff65' : '#ffffff')
    gradient.addColorStop(0.2, smoke ? '#ffffff33' : '#ffffff93')
    gradient.addColorStop(0.56, '#ffffff20')
    gradient.addColorStop(1, '#ffffff00')
    g.fillStyle = gradient
    g.fillRect(0, 0, 128, 128)
  }
  return new T.CanvasTexture(c)
}

let halo
export function flare(parent, x, y, z, size, color, opacity = 1, smoke = false) {
  halo ??= spriteMap(false)
  const obj = new T.Sprite(
    new T.SpriteMaterial({
      map: smoke || halo,
      color,
      transparent: true,
      depthWrite: false,
      opacity,
      blending: smoke ? T.NormalBlending : T.AdditiveBlending,
      toneMapped: false,
    }),
  )
  parent.add(obj)
  obj.position.set(x, y, z)
  obj.scale.setScalar(size)
  return obj
}

export function effects(scene) {
  const smoke = spriteMap(true)
  const pool = (size, map) =>
    Array.from({ length: size }, () => {
      const o = flare(scene, 0, 0, 0, 1, 0xffffff, 1, map)
      o.visible = false
      return o
    })
  const sparks = pool(100),
    clouds = pool(16, smoke),
    bursts = pool(12)
  let spark = 0,
    cloud = 0,
    burst = 0
  const ringGeometry = new T.RingGeometry(0.965, 1, 56)
  let cursor = 0
  const rings = Array.from({ length: 10 }, () => {
    const m = new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
      side: T.DoubleSide,
    })
    const ring = new T.Mesh(ringGeometry, m)
    ring.visible = false
    scene.add(ring)
    return ring
  })
  const lamp = new T.PointLight(0xffffff, 0, 3)
  scene.add(lamp)
  function emit(type, x, y, dir = 1, detail = 0) {
    const shock = impact(type, detail)
    if (shock) {
      const [tint, radius, duration] = shock
      for (const factor of [1, 0.7]) {
        const ring = rings[cursor++ % rings.length]
        ring.visible = true
        ring.position.set(x, y, 0.52)
        ring.rotation.y = type === 'cannon' ? 1.14 : 0.2
        ring.material.color.set(tint)
        ring.userData = { age: 0, duration, radius: radius * factor }
      }
    }
    const blast = type === 'explode',
      jet = type === 'jet',
      shot = type === 'fire' || type === 'cannon' || type === 'pistol'
    const hot = blast || type === 'hit' || type === 'hurt'
    const color =
      type === 'break'
        ? 0x50ffeb
        : type === 'rage'
          ? 0xff3010
          : type === 'land'
            ? 0xbdc5ca
            : type === 'special'
              ? [0x39dfff, 0x35ffcb, 0xff8532][detail]
              : type === 'slash'
                ? 0x10ffd5
                : type === 'pistol'
                  ? 0xff6231
                  : type === 'charged'
                    ? 0x58ffff
                    : hot
                      ? 0xff7221
                      : jet || shot || type === 'dash'
                        ? 0x36dfff
                        : 0xffc13c
    const size =
      type === 'special'
        ? 3
        : type === 'cannon'
          ? 2.5
          : type === 'pistol'
            ? 0.63
            : type === 'slash' && detail === 5
              ? 2.2
              : blast
                ? 3
                : jet
                  ? 0.72
                  : shot
                    ? 1.1
                    : 0.83
    const flash = bursts[burst++ % bursts.length]
    const angle = type === 'pistol' ? detail : 0
    flash.material.rotation = angle * dir
    flash.visible = true
    flash.position.set(x, y, 0.52)
    flash.material.color.set(color)
    flash.scale.set(size * (shot || jet ? 1.85 : 1), size, 1)
    flash.material.opacity = type === 'land' ? 0.2 : shot ? 0.66 : 1
    if (!jet && type !== 'jump' && (blast || lamp.intensity < 3)) {
      lamp.color.set(color)
      lamp.position.set(x, y, 0.61)
      lamp.intensity = blast ? 25 : shock ? 12 : shot ? 3.4 : 2.6
    }
    for (let i = 0; i < (blast ? 32 : jet ? 2 : shot ? 4 : 12); i++) {
      const o = sparks[spark++ % sparks.length]
      const a = Math.random() * Math.PI * (type === 'land' ? 1 : 2)
      const speed = 2 + Math.random() * (blast ? 10 : 4)
      o.position.set(x, y, 0.35 + Math.random() * 0.24)
      o.visible = true
      o.material.color.set(i % 3 ? color : 0xffefc6)
      o.userData = {
        life: 0.18 + Math.random() * (blast ? 0.46 : 0.15),
        vx: jet ? -dir * speed : shot ? dir * speed * Math.cos(angle) : speed * Math.cos(a),
        vy:
          speed * Math.sin(angle) +
          Math.sin(a) * (jet || shot ? 1.2 : speed) +
          (type === 'jump' ? 2 : 0),
      }
    }
    if (blast || shot || type === 'hit' || type === 'jump' || type === 'land') {
      for (let i = 0; i < (blast ? 7 : 1); i++) {
        const o = clouds[cloud++ % clouds.length]
        o.position.set(x, y, 0.26)
        o.visible = true
        o.material.rotation = Math.random() * 6
        o.material.color.set(blast ? 0x302e2a : 0xdde5ef)
        o.userData = {
          age: 0,
          life: blast ? 1.15 : 0.45,
          speed: Math.random() * 1.6 + 0.3,
          dx: Math.random() * 2 - 1,
        }
      }
    }
  }
  function update(dt) {
    for (const ring of rings) {
      if (!ring.visible) continue
      const a = ring.userData
      a.age += dt
      const { scale, alpha } = front(a.age, a.duration)
      ring.scale.setScalar(a.radius * scale)
      ring.material.opacity = alpha
      ring.visible = alpha > 0
    }
    const decay = Math.exp(-dt * 11)
    lamp.intensity *= decay
    for (const o of bursts) {
      if (!o.visible) continue
      o.material.opacity *= decay
      o.visible = o.material.opacity > 0.025
    }
    for (const o of sparks) {
      if (!o.visible) continue
      const a = o.userData
      a.life -= dt
      a.vy -= 14 * dt
      o.position.x += a.vx * dt
      o.position.y += a.vy * dt
      o.material.rotation = Math.atan2(a.vy, a.vx)
      o.scale.set(0.09 + Math.hypot(a.vx, a.vy) * 0.067, 0.054, 1)
      o.material.opacity = Math.min(1, a.life * 5)
      o.visible = a.life > 0
    }
    for (const o of clouds) {
      if (!o.visible) continue
      const a = o.userData
      a.age += dt
      o.position.x += a.dx * dt
      o.position.y += a.speed * dt
      o.material.rotation += dt * 0.75
      o.scale.setScalar(0.36 + a.age * 1.97)
      o.material.opacity = 0.56 * Math.max(0, 1 - a.age / a.life)
      o.visible = a.age < a.life
    }
  }
  function reset() {
    for (const o of [...sparks, ...clouds, ...bursts, ...rings]) o.visible = false
    lamp.intensity = 0
  }
  return { emit, update, reset }
}
