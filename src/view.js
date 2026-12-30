import * as T from 'three'
import { pilot } from './pilot.js'
import { platforms, clamp, goal } from './game.js'
import { lighting } from './lighting.js'
import { sky } from './sky.js'
import { effects, flare } from './effects.js'
import { platform, windFarm, drone, shard, projectile, gate } from './models.js'

export function makeView(canvas, game) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 100)
  const track = lighting(scene, renderer)
  const fit = sky(scene, camera)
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
      opacity: 0.26,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.scale.set(0.54, 0.27, 1)
  scene.add(shadow)
  const shots = []
  const fx = effects(scene)
  let previousGame
  let shake = 0
  function effect(type, x, y, dir) {
    if (type === 'explode' || type === 'hurt') shake = 0.105
    fx.emit(type, x, y, dir)
  }
  for (const o of gems) flare(o, 0, 0, 0.02, 1.16, 0xffae16, 0.66)
  for (const o of enemies) {
    flare(o, 0, 0, 0.59, 0.85, 0xff3a09, 0.92)
    for (const s of [-1, 1]) flare(o, s * 0.65, -0.176, 0.03, 0.36, 0xff7024, 0.9)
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
    height = Math.max(8.6, Math.min(19, 17.6 / camera.aspect))
    width = height * camera.aspect
    camera.fov = (2 * Math.atan(height / 40) * 180) / Math.PI
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio, 1920 / innerWidth))
    renderer.setSize(innerWidth, innerHeight, false)
    fit()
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
    track(p.x)
    hero(p, t, run)
    const floor = platforms.find(([a, b, h]) => a <= p.x && b >= p.x && p.y >= h)
    shadow.visible = !!floor
    if (floor) shadow.position.set(p.x, floor[2] + 0.012, 0)
    if (p.dash && dt) effect('jet', p.x - p.dir * 0.55, p.y + 0.35, p.dir)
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
      obj.rotation.z = Math.atan2(b.vy, b.vx)
      obj.position.set(b.x, b.y, 0.32)
      obj.visible = true
    })
    if (previousGame !== g) {
      previousGame = g
      fx.reset()
      shake = 0
    }
    fx.update(dt)
    renderer.render(scene, camera)
  }
  return { draw, effect }
}
