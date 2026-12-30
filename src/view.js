import * as T from 'three'
import { pilot } from './pilot.js'
import { platforms, clamp, goal } from './game.js'
import { sky } from './sky.js'
import { box, platform, windFarm, drone, shard, projectile, gate } from './models.js'

export function makeView(canvas, game) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 100)
  scene.fog = new T.Fog(0xffb6ba, 21, 49)
  scene.add(new T.HemisphereLight(0xfff7fc, 0xb1a6ff, 1.72))
  const sun = new T.DirectionalLight(0xffecd3, 2.24)
  sun.position.set(6, 9, 5)
  scene.add(sun)
  const rim = new T.DirectionalLight(0xff9670, 2.9)
  rim.position.set(3, 6, -5)
  scene.add(rim)
  const rotors = windFarm(scene)
  platforms.forEach((data, i) => platform(scene, data, i))
  gate(scene, goal, platforms.at(-1)[2])
  const hero = pilot(scene)
  const gems = game.shards.map(() => shard(scene))
  const enemies = game.enemies.map(() => drone(scene))
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({
      color: 0x0c1433,
      transparent: true,
      opacity: 0.55,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.scale.set(0.57, 0.32, 1)
  scene.add(shadow)
  const shots = []
  const fragments = Array.from({ length: 80 }, () => {
    const part = box(scene, 0xffffff, 0, 0, 0, 1, 1, 1, true)
    part.material = part.material.clone()
    part.visible = false
    return part
  })
  let n = 0,
    shake = 0
  function effect(type, x, y) {
    const damage = type === 'hurt' || type === 'explode'
    if (damage) shake = 0.15
    const color = damage ? 0xff5723 : type === 'collect' ? 0xffcf34 : 0x27ffff
    for (let j = 0; j < (damage ? 22 : type === 'fire' ? 3 : 10); j++) {
      const part = fragments[n++ % fragments.length]
      part.position.set(x, y, Math.random() * 0.5)
      part.visible = true
      part.material.color.set(j % 3 ? color : 0xfffbe5)
      part.userData = {
        life: Math.random() * 0.25 + 0.13,
        vx: (Math.random() - 0.5) * 9,
        vy: Math.random() * 7 - 2,
      }
    }
  }
  const dust = new T.BufferGeometry()
  const points = []
  for (let i = 0; i < 420; i++)
    points.push(Math.random() * 110 - 6, Math.random() * 12 - 5, Math.random() * 7 - 5)
  dust.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const motes = new T.Points(
    dust,
    new T.PointsMaterial({
      color: 0xfff9b3,
      size: 0.045,
      transparent: true,
      opacity: 0.75,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(motes)
  let width, height, cx, cy
  function resize() {
    camera.aspect = innerWidth / innerHeight
    height = Math.max(9.6, Math.min(19, 20 / camera.aspect))
    width = height * camera.aspect
    camera.fov = (2 * Math.atan(height / 40) * 180) / Math.PI
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(1.75, devicePixelRatio))
    renderer.setSize(innerWidth, innerHeight, false)
    scene.background?.dispose()
    scene.background = sky(camera.aspect)
    cx = undefined
  }
  resize()
  window.addEventListener('resize', resize)
  function draw(g, t, dt, run) {
    const p = g.hero
    const tx = Math.max(Math.min(10, width * 0.5), p.x + width * 0.21)
    const ty = height * 0.225 + Math.max(0, p.y) * 0.57
    if (cx === undefined || g.mode === 'ready') {
      cx = tx
      cy = ty
    }
    cx += (tx - cx) * (1 - Math.exp(-dt * 8))
    cy += (ty - cy) * (1 - Math.exp(-dt * 5))
    shake = Math.max(0, shake - dt)
    camera.position.set(cx + shake * Math.sin(t * 145), cy + 3 + shake * Math.cos(t * 164), 19.77)
    camera.rotation.x = -0.151
    motes.position.set(Math.sin(t * 0.6) * 1.3, Math.sin(t) * 0.47, 0)
    hero(p, t, run)
    const floor = platforms.find(([a, b, h]) => a <= p.x && b >= p.x && p.y >= h)
    shadow.visible = !!floor
    if (floor) shadow.position.set(p.x, floor[2] + 0.012, 0)
    if (p.dash && dt) effect('fire', p.x - p.dir * 0.6, p.y + 0.66)
    rotors.forEach((r, i) => (r.rotation.z = i * 1.6 + t * (0.39 + (i % 3) * 0.07)))
    gems.forEach((obj, i) => {
      const s = g.shards[i]
      obj.visible = !s.taken
      obj.position.set(s.x, s.y + Math.sin(3 * t + i) * 0.08, 0)
      obj.rotation.y = Math.sin(2 * t + i) * 0.54
    })
    enemies.forEach((obj, i) => {
      const e = g.enemies[i]
      obj.visible = e.hp > 0
      obj.position.set(e.x, e.y + (g.mode === 'ready' ? 0.12 * Math.sin(t * 3) : 0), 0)
      obj.rotation.y = clamp((p.x - e.x) * 0.22, -0.72, 0.72)
      obj.rotation.z = Math.sin(t * 3 + i) * 0.09
      obj.userData.armor.material.emissive.set(e.flash ? 0xff9876 : 0)
      obj.userData.eye.visible = e.cooldown < 0.52 && Math.sin(t * 29) > 0
    })
    for (const pair of shots) pair.forEach((o) => (o.visible = false))
    g.bullets.forEach((b, i) => {
      shots[i] ??= [projectile(scene, false), projectile(scene, true)]
      const obj = shots[i][Number(!!b.hostile)]
      obj.position.set(b.x, b.y, 0.32)
      obj.visible = true
    })
    for (const obj of fragments) {
      if (!obj.visible) continue
      const a = obj.userData
      a.life -= dt
      a.vy -= 12 * dt
      obj.position.x += a.vx * dt
      obj.position.y += a.vy * dt
      obj.rotation.z += dt * 6
      obj.scale.setScalar(a.life * 0.43)
      obj.visible = a.life > 0
    }
    renderer.render(scene, camera)
  }
  return { draw, effect }
}
