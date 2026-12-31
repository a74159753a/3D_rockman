import * as T from 'three'

// Drift in metres per second, streak duration, colour and opacity.
// Keep the layer behind the playfield, out of the warning colour band.
const climates = [
  [4.3, -0.48, 0.044, '#ffedcd', 0.47],
  [0.42, 2.6, 0.048, '#ffad53', 0.91],
  [-1.3, -7, 0.04, '#b4e9fc', 0.49],
  [-2.25, -1.6, 0.022, '#f0fcff', 0.85],
  [0.57, 0.54, 0.07, '#daff96', 0.65],
  [-3.6, -13, 0.038, '#b9d9ff', 0.53],
  [3.7, 0.37, 0.025, '#ffdb9a', 0.54],
  [0.02, 1.45, 0.105, '#e6abff', 0.56],
  [-0.18, 0.25, 0.045, '#b2efff', 0.72],
  [0, 1.96, 0.12, '#ff8698', 0.74],
]
const wrap = (v, d) => v - d * Math.floor(v / d)
export function weather(level) {
  const [dx, dy, trail, color, opacity] = climates[level]
  const rain = level === 2 || level === 5
  const count = rain ? 275 : level === 3 ? 204 : 118
  function each(cx, t, draw) {
    for (let i = 0; i < count; i++) {
      const z = ((i * 17) % 37) / 37
      const speed = 0.58 + z * 0.83
      const sway = rain ? 0 : Math.sin(t * 1.7 + i) * 0.34
      const x = wrap(i * 18.233 + dx * speed * t - cx * (0.38 + 0.46 * z) + sway, 32) - 16 + cx
      const y = wrap(i * 5.854 + dy * speed * t + sway * 0.42, 17) - 5
      const width = (0.012 + 0.024 * z) * (rain ? 0.47 : 1)
      draw(x, y, -5 + z * 4, dx * trail * speed, dy * trail * speed, width)
    }
  }
  return { color, opacity, each, count }
}
export function atmosphere(scene, level) {
  const { color, opacity, each, count } = weather(level)
  const material = new T.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, count)
  mesh.frustumCulled = false
  scene.add(mesh)
  const o = new T.Object3D()
  function streak(x, y, z, vx, vy, width) {
    o.position.set(x, y, z)
    o.rotation.z = Math.atan2(vy, vx)
    o.scale.set(Math.max(width, Math.hypot(vx, vy)), width, 1)
    o.updateMatrix()
    mesh.setMatrixAt(mesh.count++, o.matrix)
  }
  return (cx, t, hidden, close) => {
    material.opacity = opacity * (close ? 0.34 : 1)
    mesh.visible = !hidden
    if (hidden) return
    mesh.count = 0
    each(cx, t, streak)
    mesh.instanceMatrix.needsUpdate = true
  }
}

// Two expanding pressure fronts. Their motion is time based in both renderers.
export function impact(type, detail) {
  switch (type) {
    case 'explode':
      return ['#ffac4e', 1.82, 0.38]
    case 'break':
      return ['#60ffeb', 2.26, 0.42]
    case 'cannon':
      return ['#42dbff', 0.95, 0.21]
    case 'slash':
      return detail === 5 ? ['#62ffcd', 1.16, 0.23] : null
    case 'special':
      return [['#46cdff', '#62ffcd', '#ff7135'][detail], 1.18, 0.25]
    default:
      return null
  }
}
export function front(age, duration) {
  const t = Math.min(1, age / duration)
  return { scale: 1 - (1 - t) ** 3, alpha: (1 - t) ** 2 }
}
