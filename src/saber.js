import * as T from 'three'
import { cuts } from './weapons.js'
import { flare } from './effects.js'

// Elevation, horizontal sweep and shoulder extension at wind-up, impact and follow-through.
const paths = [
  [
    [1.81, -0.12, 2.18],
    [0.07, 0, 1.6],
    [-1.04, 0, 0.61],
  ],
  [
    [0.04, 1.23, 0.9],
    [0.03, 0, 1.64],
    [0.09, -2.96, -0.88],
  ],
  [
    [-1.26, -0.1, 0.41],
    [0.06, 0, 1.38],
    [1.55, 0.1, 2.34],
  ],
  [
    [-0.34, -2.67, -0.59],
    [0.11, -0.15, 1.64],
    [0.27, 1.29, 1.97],
  ],
  [
    [2.46, 0, 2.87],
    [0.05, 0, 1.82],
    [-0.81, -0.05, 0.85],
  ],
]
function pose(index, u, linked) {
  const [a, b, c] = paths[index],
    contact = cuts[index].contact
  if (linked && u < 0.22) {
    const last = paths[(index + 4) % 5][2]
    return last.map((v, i) => T.MathUtils.lerp(v, a[i], T.MathUtils.smoothstep(u, 0, 0.22)))
  }
  const v = T.MathUtils.clamp((u - contact) / (index === 4 ? 0.27 : 0.41), -1, 1)
  const f = Math.sin(Math.abs(v) * Math.PI * 0.5)
  return b.map((n, i) => T.MathUtils.lerp(n, (v < 0 ? a : c)[i], f))
}
function direction(pitch, yaw) {
  return new T.Vector3(
    Math.cos(pitch) * Math.cos(yaw),
    Math.sin(pitch),
    -Math.cos(pitch) * Math.sin(yaw),
  )
}
export function saber({ shoulder, elbow }) {
  const pivot = new T.Group()
  elbow.add(pivot)
  pivot.position.set(0, -0.36, 0)
  const blade = new T.Group()
  pivot.add(blade)
  const axis = new T.Vector3(1, 0, 0)
  for (const [r, color, opacity] of [
    [0.08, 0x00e9a2, 1],
    [0.046, 0xd7fff4, 1],
    [0.105, 0x09ffc9, 0.38],
    [0.155, 0x00ff99, 0.12],
  ]) {
    const geo = new T.LatheGeometry(
      [
        [0.22, r * 0.6],
        [0.31, r],
        [1.26, r * 0.71],
        [1.65, 0],
      ].map(([x, y]) => new T.Vector2(y, x)),
      8,
    )
    geo.rotateZ(-Math.PI / 2)
    // Lift the inner stripe onto the cutting edge.
    if (r < 0.07) {
      geo.scale(0.96, 1, 1)
      geo.translate(0, -0.028, 0.022)
    }
    blade.add(
      new T.Mesh(
        geo,
        new T.MeshBasicMaterial({
          color,
          transparent: opacity < 1,
          opacity,
          depthWrite: opacity === 1,
          toneMapped: false,
          blending: opacity < 1 ? T.AdditiveBlending : T.NormalBlending,
        }),
      ),
    )
  }
  for (let i = 0; i < 7; i++) flare(blade, 0.29 + i * 0.195, 0, 0, 0.7 - i * 0.04, 0x04ffaf, 0.44)
  const geo = new T.PlaneGeometry(1, 1, 1, 18)
  const colors = []
  for (let i = 0; i <= 18; i++)
    for (const intensity of [0.08, 1]) {
      const f = intensity * (1 - i / 18) ** 1.7
      colors.push(0.04 * f, f, 0.67 * f)
    }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const ribbon = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      vertexColors: true,
      side: T.DoubleSide,
      toneMapped: false,
      depthWrite: false,
    }),
  )
  ribbon.frustumCulled = false
  pivot.add(ribbon)
  return (p, lean) => {
    const active = p.shot && p.combo,
      index = active ? p.combo - 1 : 0
    const u = 1 - p.shot / cuts[index].duration
    const [pitch, yaw, arm] = active ? pose(index, u, p.linked) : [0.65, -0.14, -0.37]
    shoulder.rotation.set(0, 0, arm - lean)
    elbow.rotation.z = active ? 0.31 : 1
    pivot.rotation.z = -arm - elbow.rotation.z
    blade.quaternion.setFromUnitVectors(axis, direction(pitch, yaw))
    ribbon.visible = !!active && (!p.linked || u > 0.22)
    if (!active) return
    const attr = geo.attributes.position
    for (let i = 0; i <= 18; i++) {
      const vector = direction(...pose(index, Math.max(0, u - i * 0.016), p.linked))
      const end = index === 4 ? 1.98 : 1.63
      vector.multiplyScalar(0.33).toArray(attr.array, i * 6)
      vector.multiplyScalar(end / 0.33).toArray(attr.array, i * 6 + 3)
    }
    attr.needsUpdate = true
  }
}
