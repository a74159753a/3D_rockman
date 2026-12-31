import { warningView } from './telegraph.js'
import { routeView } from './routeView.js'
import { castingPose } from './weapons.js'
import * as T from 'three'
import { riggedPilot } from './rig.js'
import { pilot } from './pilot.js'
import { stages } from './campaign.js'
import { clamp } from './game.js'
import { lighting } from './lighting.js'
import { sky } from './sky.js'
import { effects, flare } from './effects.js'
import {
  platform,
  windFarm,
  drone,
  shard,
  projectile,
  energyShot,
  guardian,
  hazardView,
  box,
} from './models.js'

export function makeView(canvas, game, rig, context) {
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false })
  renderer.debug.onShaderError = () => {
    throw new Error('3D 著色器無法啟動')
  }
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 100)
  const track = lighting(scene, renderer)
  const { level, platforms } = game
  const color = parseInt(stages[level].color.slice(1), 16)
  const fit = sky(scene, camera, level)
  const route = routeView(scene, game, color)
  const rotors = level ? [] : windFarm(scene)
  const bosses = Array.from({ length: level === 9 ? 3 : 1 }, (_, i) => guardian(scene, level, color, i))
  const warnings = warningView(scene)
  const hazards = hazardView(scene, color)
  if (level) {
    const tint = new T.Color(color)
    for (const obj of scene.children) if (obj.isDirectionalLight) obj.color.lerp(tint, 0.49)
    for (const [a, b, h] of platforms) {
      box(scene, color, (a + b) / 2, h - 0.29, 1.5, b - a - 0.63, 0.056, 0.03, true)
    }
  }
  platforms.forEach((data, i) => platform(scene, data, i))
  const hero = rig ? riggedPilot(scene, game.pilot, rig) : pilot(scene, game.pilot)
  const gems = game.shards.map(() => shard(scene))
  const enemies = game.enemies.map((e) => drone(scene, e.kind, level, color))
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
  function effect(type, x, y, dir, detail) {
    if (type === 'explode' || type === 'hurt') shake = 0.105
    if (type === 'special' || type === 'cannon' || (type === 'slash' && detail === 5)) shake = 0.15
    fx.emit(type, x, y, dir, detail)
  }
  for (const o of gems) flare(o, 0, 0, 0.02, 1.16, 0xffae16, 0.66)
  for (const o of enemies) {
    flare(o, 0, 0, 0.59, 0.85, 0xff3a09, 0.92)
    if (!level && o.userData.kind !== 1)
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
  function draw(g, t, dt, run, shot) {
    const p = g.hero
    const arena = g.boss.active
    const tx = arena ? g.boss.left + 7.5 : Math.max(Math.min(10, width * 0.5), p.x + width * 0.21)
    const depth = arena ? Math.max(19.77, (19.77 * 16.8) / width) : 19.77
    const ty = arena
      ? g.boss.h + Math.min(3.5, (2.25 * depth) / 19.77)
      : height * 0.225 + Math.max(0, p.y) * 0.69
    if (camera.position.z !== depth) {
      scene.fog.near = depth + 3
      scene.fog.far = depth + 63
    }
    route(g.route, t)
    if (cx === undefined || Math.abs(tx - cx) > 40 || g.mode === 'ready') {
      cx = tx
      cy = ty
    }
    cx += (tx - cx) * (1 - Math.exp(-dt * 8))
    cy += (ty - cy) * (1 - Math.exp(-dt * 5))
    shake = Math.max(0, shake - dt)
    camera.position.set(
      cx + shake * Math.sin(t * 145),
      cy + depth * 0.152 + shake * Math.cos(t * 164),
      depth,
    )
    camera.rotation.set(-0.151, 0, 0)
    if (shot) {
      const u = shot.progress,
        boss = shot.angle === 'boss'
      const wide = shot.angle === 'wide',
        close = shot.angle === 'close'
      const x = boss ? g.boss.x : p.x,
        y = boss ? g.boss.y : p.y + (close ? 1.38 : 1.04)
      const span = boss
        ? Math.max(8 - u * 2, 6.5 / camera.aspect)
        : wide
          ? 5 + u * 4
          : close
            ? Math.max(2.15 - u * 0.63, 1.18 / camera.aspect)
            : 4.8 - u * 2.4
      const d = (span / Math.tan((camera.fov * Math.PI) / 360)) * 0.5
      const angle = boss ? -0.5 + u * 0.52 : wide ? 0.28 - u * 0.29 : p.dir * (0.62 - u * 0.36)
      const focus = x + (wide ? u * width * 0.17 : 0)
      camera.position.set(
        focus + d * Math.sin(angle),
        y + d * (wide ? 0.18 : 0.014),
        d * Math.cos(angle),
      )
      camera.lookAt(focus, y - span * 0.045, 0)
    }
    motes.position.set(Math.sin(t * 0.6) * 1.3, Math.sin(t) * 0.47, 0)
    track(p.x)
    for (const drawBoss of bosses) drawBoss(g.boss, t, Math.sign(p.x - g.boss.x))
    hazards(g.hazards, t)
    warnings(g)
    hero(
      shot && shot.angle !== 'boss'
        ? { ...p, shot: 0, charge: 0, dash: 0, ground: true, immune: 0 }
        : castingPose(g),
      t,
      run && !shot,
    )
    const floor = (g.route.active ? g.route.platforms : platforms).find(
      ([a, b, h]) => a <= p.x && b >= p.x && p.y >= h,
    )
    shadow.visible = !!floor
    if (floor) shadow.position.set(p.x, floor[2] + 0.012, 0)
    if (p.dash && dt && !shot) effect('jet', p.x - p.dashDir * 0.55, p.y + 0.35, p.dashDir)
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
      obj.position.set(e.x, e.y + (g.mode === 'ready' && e.kind !== 1 ? 0.12 * Math.sin(t * 3) : 0), 0)
      obj.rotation.y = clamp((p.x - e.x) * 0.22, -0.72, 0.72)
      obj.rotation.z = e.kind === 1 ? 0 : Math.sin(t * 3 + i) * 0.09
      obj.userData.armor.material.emissive.set(e.flash ? 0xff9876 : 0)
      obj.userData.eye.visible = !!e.aim && Math.sin(t * 29) > 0
    })
    for (const pair of shots) pair.forEach((o) => (o.visible = false))
    g.bullets.forEach((b, i) => {
      shots[i] ??= [projectile(scene, false, g.pilot === 2), projectile(scene, true)]
      if (b.special) shots[i][2] ??= energyShot(scene, g.pilot)
      const obj = shots[i][b.special ? 2 : Number(!!b.hostile)]
      obj.scale.setScalar(b.power && !b.special ? 3 : 1)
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
  function dispose() {
    window.removeEventListener('resize', resize)
    const resources = new Set([scene.background, scene.environment])
    scene.traverse((node) => {
      if (node.isInstancedMesh) node.dispose()
      if (node.shadow) node.shadow.dispose()
      if (node.geometry) resources.add(node.geometry)
      if (node.skeleton) resources.add(node.skeleton)
      if (node.material) {
        resources.add(node.material)
        if (node.material.map) resources.add(node.material.map)
      }
    })
    resources.forEach((r) => r.dispose())
    renderer.dispose()
  }
  return { draw, effect, dispose }
}
