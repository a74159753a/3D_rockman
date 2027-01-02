import { volley } from './patrol.js'
import * as T from 'three'

// Project the actual locked volley in world space. Traces are shared by
// Canvas and WebGL. Short dashes distinguish predictions from live shots.
export function traces(g, line) {
  if (g.route.active) return
  const b = g.boss
  if (!b.active) {
    for (const e of g.enemies) {
      if (!e.hp || !e.aim) continue
      for (const s of volley(g, e)) {
        const step = 0.48 / Math.max(3, Math.hypot(s.vx, s.vy))
        const y = (t) => s.y + s.vy * t - 0.5 * s.gravity * t * t
        for (let i = 0; i < 12 && i * step < s.life; i++) {
          const t = i * step,
            end = t + 0.44 * step
          line(s.x + s.vx * t, y(t), s.x + s.vx * end, y(end), 0.04)
        }
      }
    }
    return
  }
  if (!b.intent || !b.hp) return
  const { shots, rushTo } = b.intent
  if (rushTo !== null) {
    const sign = Math.sign(rushTo - b.x)
    for (let x = b.x; sign * (rushTo - x) > 0.45; x += sign * 0.84) {
      for (const side of [-1, 1]) line(x, b.h + 1.36 + side * 0.28, x + sign * 0.34, b.h + 1.36, 0.095)
    }
  }
  for (const s of shots) {
    const dt = 0.52 / Math.hypot(s.vx, s.vy)
    const at = (t) => s.y + s.vy * t - 0.5 * s.gravity * t * t
    for (let i = 0; i < 28; i++) {
      const t = i * dt,
        x = s.x + s.vx * t,
        y = at(t)
      if (y < b.h || x < b.left || x > b.right) break
      const end = t + dt * 0.56
      line(x, y, s.x + s.vx * end, at(end), 0.045)
    }
    if (s.vx === 0) line(s.x - 0.4, b.h + 0.06, s.x + 0.4, b.h + 0.06, 0.11)
  }
}
export function warningView(scene) {
  const material = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, 640)
  mesh.frustumCulled = false
  const transform = new T.Object3D()
  scene.add(mesh)
  const segment = (x, y, u, v, width) => {
    transform.position.set((x + u) / 2, (y + v) / 2, 0.47)
    transform.rotation.z = Math.atan2(v - y, u - x)
    transform.scale.set(Math.hypot(u - x, v - y), width, 1)
    transform.updateMatrix()
    mesh.setMatrixAt(mesh.count++, transform.matrix)
  }
  return (g) => {
    mesh.count = 0
    traces(g, segment)
    mesh.visible = mesh.count > 0
    if (!mesh.visible) return
    material.color.set(g.boss.enraged ? 0xff6041 : 0xffbb59)
    material.opacity = g.boss.active ? 0.6 + 0.35 * (1 - g.boss.delay / g.rules.lead) : 0.8
    mesh.instanceMatrix.needsUpdate = true
  }
}
