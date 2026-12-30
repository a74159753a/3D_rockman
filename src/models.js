import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { randomSequence } from './sky.js'

const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(0.5, 16, 12)
const materials = new Map()
const ink = 0x142038,
  steel = 0x415778,
  white = 0xfff8e6,
  amber = 0xff9227,
  red = 0xf32e42,
  glow = 0x5effff

export function group(parent, x = 0, y = 0, z = 0) {
  const obj = new T.Group()
  parent.add(obj)
  obj.position.set(x, y, z)
  return obj
}
function mesh(parent, geo, color, x, y, z, w, h, d, lit = false) {
  const key = color + '-' + lit
  if (!materials.has(key)) {
    const Mat = lit ? T.MeshBasicMaterial : T.MeshLambertMaterial
    materials.set(key, new Mat({ color }))
  }
  const obj = new T.Mesh(geo, materials.get(key))
  parent.add(obj)
  obj.position.set(x, y, z)
  obj.scale.set(w, h, d)
  return obj
}
export const box = (p, c, ...args) => mesh(p, cube, c, ...args)
const orb = (p, c, ...args) => mesh(p, ball, c, ...args)
function cyl(p, c, x, y, z, r, h, ratio = 1, n = 10, lit = false) {
  return mesh(p, new T.CylinderGeometry(ratio, 1, 1, n), c, x, y, z, r, h, r, lit)
}
function cable(p, c, pts, r) {
  const curve = new T.CatmullRomCurve3(pts.map((a) => new T.Vector3(...a)))
  mesh(p, new T.TubeGeometry(curve, 24, r, 6), c, 0, 0, 0, 1, 1, 1)
}

// Bake static decorations into two draw calls, keeping animated joints separate.
export function bake(p) {
  p.updateWorldMatrix(true, true)
  const inverse = p.matrixWorld.clone().invert()
  for (const lit of [false, true]) {
    const parts = []
    const nodes = []
    p.traverse((o) => {
      if (!o.isMesh || !!o.material.isMeshBasicMaterial !== lit) return
      nodes.push(o)
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
      const a = new Float32Array(geo.attributes.position.count * 3)
      for (let i = 0; i < a.length; i += 3) o.material.color.toArray(a, i)
      geo.setAttribute('color', new T.BufferAttribute(a, 3))
      parts.push(geo)
    })
    if (!parts.length) continue
    nodes.forEach((o) => o.removeFromParent())
    const Mat = lit ? T.MeshBasicMaterial : T.MeshLambertMaterial
    p.add(new T.Mesh(mergeGeometries(parts), new Mat({ vertexColors: true })))
  }
}

export function platform(scene, [a, b, y], index) {
  const w = b - a,
    p = group(scene, (a + b) / 2, y)
  const count = Math.round(w / 2)
  box(p, ink, 0, -0.78, 0, w, 1.26, 2.55)
  box(p, steel, 0, -0.13, 0, w + 0.04, 0.22, 2.85)
  box(p, 0x08142d, 0, -0.31, 1.32, w, 0.23, 0.23)
  box(p, glow, 0, -0.29, 1.45, w - 0.08, 0.063, 0.06, true)
  for (let i = 0; i < count; i++) {
    const span = w / count,
      x = -w / 2 + span * (i + 0.5)
    box(p, 0x7897b7, x, -0.041, 0, span - 0.04, 0.083, 2.76)
    box(p, white, x, -0.002, 1.03, span - 0.16, 0.01, 0.064)
    box(p, 0x455776, x, 0, -0.91, span - 0.12, 0.012, 0.18)
    for (const sign of [-1, 1]) {
      const bolt = x + sign * (span / 2 - 0.125)
      box(p, 0x364e70, bolt, 0.002, 0.75, 0.09, 0.012, 0.09)
      box(p, 0x8b9ab4, bolt, -0.556, 1.352, 0.068, 0.065, 0.015)
    }
    box(p, 0xffb744, x, -1.32, 1.35, 0.48, 0.063, 0.07, true)
    box(p, 0x324361, x, -0.89, 1.29, span - 0.08, 0.82, 0.1)
    box(p, ink, x, -0.89, 1.36, span - 0.29, 0.52, 0.1)
    for (let u = -3; u <= 3; u++)
      box(p, steel, x + u * 0.17, -0.88, 1.43, 0.07, 0.37, 0.08).rotation.z = -0.32
    box(p, ink, x, -1.48, 0, span - 0.16, 0.25, 2.8)
    box(p, 0x273352, x, -1.67, 0, span - 0.35, 0.15, 2.45)
  }
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 0.45)
    box(p, amber, x, -0.71, 1.4, 0.83, 1.26, 0.24)
    box(p, 0xffba38, x, -0.12, 0, 0.83, 0.24, 2.94)
    box(p, ink, x, -0.78, 1.54, 0.58, 0.8, 0.09)
    for (let j = -1; j <= 1; j++)
      box(p, 0xffb329, x, -0.78 + j * 0.23, 1.6, 0.55, 0.105, 0.04).rotation.z = 0.42
    box(p, white, x, -0.25, 1.54, 0.55, 0.089, 0.06, true)
    box(p, steel, x, -1.39, 1.37, 0.95, 0.16, 0.44)
    box(p, ink, x, -1.92, 0, 1, 0.85, 1.85)
    cyl(p, steel, x, -2.28, 0, 0.46, 0.33, 1.38)
    cyl(p, glow, x, -2.48, 0, 0.42, 0.12, 1, 10, true)
  }
  for (let j = 0; j < 2; j++)
    cable(
      p,
      ink,
      [
        [-w * 0.43, -1, 1],
        [0, -2.45 - j * 0.63, 1],
        [w * 0.4, -1, 0.9],
      ],
      0.044 + j * 0.022,
    )
  if (index % 2 === 0) {
    const x = w / 2 - 1.46
    box(p, steel, x, 0.68, -1.21, 0.09, 1.44, 0.14)
    box(p, ink, x, 1.28, -1.21, 1.04, 0.73, 0.17)
    for (const u of [-0.2, 0.15])
      for (const v of [-1, 1])
        box(p, 0xffdb48, x + u, 1.28 + v * 0.117, -1.1, 0.115, 0.36, 0.06, true).rotation.z = v * 0.73
    box(p, amber, x, 0.14, -1.21, 0.22, 0.32, 0.24)
  }
  bake(p)
}

export function windFarm(scene) {
  const rand = randomSequence(391),
    rotors = []
  for (let i = -1; i <= 8; i++) {
    const x = i * 16 - 2,
      z = -14 - rand() * 10,
      y = -0.5 - rand() * 4
    const island = group(scene, x, y, z)
    for (let j = 0; j < 19; j++) {
      const a = rand() * 11 - 5,
        h = rand() * 6 + 4
      const top = rand() * 0.95 - Math.abs(a) * 0.38
      cyl(island, j % 2 ? 0x53497a : 0x725585, a, top - h / 2, rand() * 3, 0.52, h, 2.35, 5)
      cyl(island, 0x645d85, a, top, 1, 1.25, 0.32, 0.84, 7)
    }
    for (let j = 0; j < 25; j++) {
      const a = rand() * 9 - 4.5,
        h = rand() * 2 + 1
      cyl(island, 0x3d456b, a, h / 2 - Math.abs(a) * 0.38, 2.4, 0.45, h, 0, 5)
    }
    for (const [offset, h] of [
      [0, 10],
      [-3.6, 6.9],
      [3.2, 5.6],
    ]) {
      const tower = group(island, offset, -1, 0)
      cyl(tower, 0xe7dcde, 0, h / 2, 0, 0.36, h, 0.38)
      cyl(tower, 0xba5865, 0, h - 0.8, 0, 0.17, 0.26)
      orb(tower, white, 0, h, 0, 0.7, 0.64, 1.6)
      const head = group(scene, x + offset, y + h - 1, z + 0.78)
      head.rotation.y = -0.38
      const rotor = group(head)
      rotors.push(rotor)
      rotor.rotation.z = rand() * 5
      for (let j = 0; j < 3; j++) {
        const arm = group(rotor)
        arm.rotation.z = (j * Math.PI * 2) / 3
        const blade = cyl(arm, 0xffecdf, 0, h * 0.226, 0, 0.195, h * 0.39, 0.055, 4)
        blade.rotation.z = 0.072
        cyl(arm, 0xe97378, -0.098, h * 0.362, 0, 0.073, 0.22, 0.86, 4)
        cyl(arm, white, 0, 0.22, 0, 0.077, 0.52)
      }
      orb(rotor, 0xd04a5a, 0, 0, 0.17, 0.51, 0.51, 0.51)
      bake(rotor)
    }
    bake(island)
  }
  const span = group(scene, 0, -2.75, -6)
  for (let x = -18; x < 130; x += 12) {
    box(span, 0x53497a, x, -3, -8, 0.78, 10, 1.04)
    for (const dir of [-1, 1]) {
      const z = -8 + dir * 0.75
      box(span, 0x46466b, x, -2, z, 0.2, 9, 0.2)
      box(span, 0xff5243, x, 2.54, z, 0.18, 0.16, 0.18, true)
      cable(
        span,
        0x393655,
        [
          [x, 2.5, z],
          [x + 6, 0.25, z],
          [x + 12, 2.5, z],
        ],
        0.042,
      )
      for (let k = 1; k < 12; k++) {
        const h = 0.25 + Math.pow((k - 6) / 6, 2) * 2.25 + 1.85
        box(span, 0x534369, x + k, h / 2 - 1.85, z, 0.037, h, 0.037)
      }
    }
    box(span, 0x403b69, x + 6, -2.1, -8, 12, 0.56, 1.95)
    for (let j = 0; j < 6; j++) box(span, 0xffbd7e, x + j * 2, -2.03, -7, 0.97, 0.065, 0.05, true)
  }
  bake(span)
  return rotors
}

export function drone(scene) {
  const root = group(scene)
  orb(root, ink, 0, 0, 0, 1.16, 0.97, 0.94)
  orb(root, red, 0, 0.177, 0, 1.21, 0.74, 1.03)
  orb(root, ink, 0, 0.014, 0.254, 1.05, 0.55, 0.8)
  orb(root, 0xff4929, 0, 0, 0.594, 0.485, 0.35, 0.21, true)
  orb(root, 0xfff9ab, 0, 0, 0.689, 0.26, 0.22, 0.05, true)
  for (const s of [-1, 1]) {
    const wing = group(root, s * 0.626, 0.015, 0)
    wing.rotation.z = -s * 0.29
    box(wing, ink, 0, 0, 0, 0.32, 0.61, 0.44)
    box(wing, red, 0, 0.136, 0, 0.35, 0.52, 0.48)
    box(wing, amber, 0, -0.222, 0.022, 0.329, 0.11, 0.48, true)
    box(wing, ink, 0, 0.437, 0, 0.066, 0.248, 0.125)
    orb(wing, 0xffbd49, 0, -0.396, 0, 0.16, 0.329, 0.16, true)
    box(wing, white, 0, 0.15, 0.245, 0.211, 0.052, 0.03)
  }
  bake(root)
  root.userData.eye = orb(root, 0xfff9ab, 0, 0, 0.705, 0.45, 0.39, 0.14, true)
  root.userData.armor = root.children.find((o) => o.material?.emissive)
  return root
}

export function shard(scene) {
  const obj = group(scene)
  const ring = mesh(obj, new T.TorusGeometry(0.205, 0.068, 5, 4), 0xffac08, 0, 0, 0, 1, 1.37, 1)
  ring.rotation.z = 0
  mesh(obj, new T.OctahedronGeometry(0.12), 0xfffee2, 0, 0, 0, 1, 1.5, 1, true)
  mesh(obj, new T.TorusGeometry(0.193, 0.019, 5, 4), 0xfff693, 0, 0, 0.062, 1, 1.37, 1, true)
  return obj
}
export function gate(scene, x, h) {
  const base = group(scene, x, h, -0.42)
  for (const s of [-1, 1]) {
    box(base, ink, s * 1.35, 1.76, 0, 0.38, 3.52, 0.55)
    box(base, glow, s * 1.34, 1.76, 0.29, 0.084, 3.36, 0.04, true)
    box(base, amber, s * 1.35, 0.32, 0, 0.56, 0.64, 0.64)
  }
  box(base, steel, 0, 3.59, 0, 3.12, 0.39, 0.73)
  for (let i = -1; i <= 1; i++) box(base, glow, i * 0.49, 3.59, 0.4, 0.24, 0.21, 0.06, true)
  const disk = mesh(base, new T.CircleGeometry(1.16, 32), glow, 0, 1.66, 0, 1, 1.4, 1, true)
  disk.material = new T.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.34 })
  mesh(base, new T.TorusGeometry(1.16, 0.051, 6, 32), glow, 0, 1.66, 0, 1, 1.4, 1, true)
}
export function projectile(scene, hostile) {
  const obj = group(scene)
  orb(obj, hostile ? 0xff1932 : 0x09ecec, 0, 0, 0, hostile ? 0.4 : 0.72, 0.32, 0.3, true)
  orb(obj, 0xfffbd3, 0, 0, 0.088, hostile ? 0.25 : 0.53, 0.178, 0.195, true)
  return obj
}
