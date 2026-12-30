import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { flare } from './effects.js'
import { alloy } from './lighting.js'

const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(0.5, 16, 12)
const materials = new Map()
const ink = 0x131a22,
  steel = 0x59626c,
  white = 0xfff8e6,
  amber = 0xab6120,
  joint = 0x3e4850,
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
export function bake(p, finish) {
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
    const material = lit
      ? new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
      : finish || new T.MeshLambertMaterial({ vertexColors: true })
    const mesh = new T.Mesh(mergeGeometries(parts), material)
    mesh.castShadow = mesh.receiveShadow = !!finish && !lit
    p.add(mesh)
  }
}

export function platform(scene, [a, b, y], index) {
  const w = b - a,
    p = group(scene, (a + b) / 2, y)
  const count = Math.round(w / 2)
  box(p, ink, 0, -0.78, 0, w, 1.26, 2.55)
  box(p, steel, 0, -0.13, 0, w + 0.04, 0.22, 2.85)
  box(p, 0x212732, 0, -0.31, 1.32, w, 0.23, 0.23)
  box(p, glow, 0, -0.29, 1.45, w - 0.08, 0.022, 0.06, true)
  for (let i = 0; i < count; i++) {
    const span = w / count,
      x = -w / 2 + span * (i + 0.5)
    box(p, 0x4c5d6a, x, -0.041, 0, span - 0.04, 0.083, 2.76)
    box(p, white, x, -0.002, 1.03, span - 0.16, 0.01, 0.035)
    box(p, 0x2c363f, x, 0, -0.91, span - 0.12, 0.012, 0.18)
    for (const sign of [-1, 1]) {
      const bolt = x + sign * (span / 2 - 0.125)
      box(p, 0x364e70, bolt, 0.002, 0.75, 0.09, 0.012, 0.09)
      box(p, 0x8b9ab4, bolt, -0.556, 1.352, 0.068, 0.065, 0.015)
    }
    box(p, 0xffb744, x, -1.32, 1.35, 0.48, 0.063, 0.07, true)
    for (const side of [-1, 1]) {
      const edge = x + side * (span / 2 - 0.054)
      box(p, steel, edge, -0.901, 1.44, 0.072, 0.89, 0.075)
      for (let j = 0; j < 3; j++) box(p, ink, edge, -0.58 - j * 0.313, 1.49, 0.044, 0.044, 0.024)
      box(p, ink, x + side * span * 0.29, -1.43, 1.445, 0.103, 0.345, 0.122)
    }
    for (let j = 0; j < 5; j++) {
      box(p, 0x343a42, x, -0.003, -0.79 + j * 0.049, span - 0.24, 0.015, 0.016)
    }
    box(p, 0x65717b, x, -0.89, 1.29, span - 0.08, 0.82, 0.1)
    box(p, ink, x, -0.89, 1.36, span - 0.29, 0.52, 0.1)
    for (let u = -3; u <= 3; u++)
      box(p, steel, x + u * 0.17, -0.88, 1.43, 0.07, 0.37, 0.08).rotation.z = -0.32
    box(p, ink, x, -1.48, 0, span - 0.16, 0.25, 2.8)
    box(p, 0x23272d, x, -1.67, 0, span - 0.35, 0.15, 2.45)
  }
  // Reinforced deck seam, conduit runs and rear maintenance railing.
  for (let j = 0; j < 3; j++) {
    const pipe = cyl(p, j === 1 ? 0xa26532 : steel, 0, -1.64 - j * 0.105, 1.31, 0.048, w - 0.14)
    pipe.rotation.z = Math.PI / 2
  }
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) * w) / count - w / 2
    box(p, steel, x, -1.708, 1.358, 0.084, 0.38, 0.132)
    box(p, ink, x, -2.81, 0.29, 0.14, 3.26, 0.15).rotation.z = 0.62
    box(p, steel, x, -2.81, 0.29, 0.088, 3.26, 0.114).rotation.z = -0.62
    box(p, ink, x, -3.3, 0.46, 0.173, 3.64, 0.19)
    if (i % 2 === 0 || i === count - 1) {
      box(p, steel, x, 0.248, -1.24, 0.052, 0.5, 0.054)
      box(p, 0xffb474, x, 0.495, -1.24, 0.057, 0.061, 0.062, true)
    }
  }
  box(p, steel, 0, 0.384, -1.24, w, 0.036, 0.043)
  box(p, steel, 0, 0.196, -1.24, w, 0.022, 0.028)
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 0.45)
    box(p, amber, x, -0.71, 1.4, 0.83, 1.26, 0.24)
    box(p, 0xd1892d, x, -0.12, 0, 0.83, 0.24, 2.94)
    box(p, ink, x, -0.78, 1.54, 0.58, 0.8, 0.09)
    for (let j = -1; j <= 1; j++)
      box(p, 0xe89f32, x, -0.78 + j * 0.23, 1.6, 0.55, 0.105, 0.04).rotation.z = 0.42
    box(p, white, x, -0.25, 1.54, 0.55, 0.089, 0.06, true)
    box(p, steel, x, -1.39, 1.37, 0.95, 0.16, 0.44)
    box(p, ink, x, -1.92, 0, 1, 0.85, 1.85)
    cyl(p, steel, x, -2.28, 0, 0.46, 0.33, 1.38)
    cyl(p, glow, x, -2.48, 0, 0.42, 0.026, 1, 10, true)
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
      0.027 + j * 0.011,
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
  bake(p, alloy(0.91, 0.55, 0.024))
  for (const side of [-1, 1]) {
    const light = flare(p, side * (w / 2 - 0.45), -0.25, 1.6, 1.41, 0xffdeac, 0.82)
    light.scale.y = 0.52
  }
}

export function windFarm(scene) {
  const rotors = []
  for (let i = -1; i < 11; i++) {
    const x = i * 13 - 5.3,
      z = i % 2 ? -39 : -23
    const h = i % 2 ? 2.25 : 4.9
    const tower = group(scene, x, h, z)
    cyl(tower, 0x566068, 0, -11, 0, 0.382, 22, 0.34, 20)
    cyl(tower, 0x953522, 0, -1.04, 0, 0.15, 0.245)
    box(tower, 0x6c7274, 0, 0.035, -0.34, 0.47, 0.42, 1.33)
    box(tower, 0xe35632, 0, 0.29, -0.74, 0.091, 0.105, 0.091, true)
    for (let j = 0; j < 6; j++) box(tower, ink, 0, 0.038, -0.48 + j * 0.074, 0.499, 0.22, 0.025)
    bake(tower)
    const head = group(scene, x, h, z + 0.42)
    head.rotation.y = i % 2 ? 0.33 : -0.55
    const rotor = group(head)
    rotors.push(rotor)
    for (let j = 0; j < 3; j++) {
      const arm = group(rotor)
      arm.rotation.z = (j * Math.PI * 2) / 3
      cyl(arm, 0x767878, 0, 0.49, 0, 0.084, 1, 1.3)
      cyl(arm, 0x68727c, -0.086, 3.02, 0, 0.23, 4.84, 0.08, 6).rotation.z = 0.043
      cyl(arm, 0xb55037, -0.169, 4.92, 0, 0.054, 0.33, 0.67, 6)
    }
    orb(rotor, 0x798187, 0, 0, 0.09, 0.6, 0.6, 0.83)
    bake(rotor)
  }
  return rotors
}

export function drone(scene, kind) {
  const root = group(scene)
  // A gimballed targeting lens between paired ducted fans.
  box(root, ink, 0, 0, 0, 0.94, 0.39, 0.62)
  box(root, steel, 0, 0.145, 0, 0.67, 0.21, 0.68)
  box(root, 0x97351e, 0, 0.258, -0.016, 0.51, 0.063, 0.49)
  box(root, 0x373d42, 0, -0.142, 0, 0.52, 0.23, 0.67)
  for (const [z, r, c] of [
    [0.32, 0.248, ink],
    [0.381, 0.212, steel],
    [0.417, 0.187, ink],
    [0.449, 0.155, 0x881904],
  ]) {
    cyl(root, c, 0, 0, z, r, 0.095, 1, 24).rotation.x = Math.PI / 2
  }
  orb(root, 0xff4913, 0, 0, 0.509, 0.205, 0.205, 0.075, true)
  orb(root, 0xffedba, 0, 0, 0.54, 0.104, 0.104, 0.031, true)
  for (const s of [-1, 1]) {
    if (kind === 1) {
      if (s === 1) box(root, steel, 0, -0.52, 0, 0.7, 0.63, 0.57)
      box(root, ink, s * 0.38, -0.692, 0, 0.33, 0.28, 0.83)
      box(root, amber, s * 0.38, -0.48, 0, 0.32, 0.18, 0.76)
      box(root, steel, s * 0.49, 0.02, 0.07, 0.22, 0.61, 0.46)
      box(root, ink, s * 0.49, 0.08, 0.39, 0.15, 0.151, 0.52)
      box(root, 0xff8651, s * 0.49, 0.08, 0.654, 0.078, 0.081, 0.025, true)
      continue
    }
    if (kind === 2) {
      box(root, 0x8cadd4, s * 0.57, 0.16, 0, 0.48, 0.107, 0.45).rotation.z = 0.52 * s
      box(root, steel, s * 0.68, 0.28, -0.16, 0.081, 0.44, 0.39).rotation.z = 0.4 * s
    }
    const duct = group(root, s * 0.65, 0.045, 0)
    duct.rotation.z = s * 0.14
    cyl(duct, ink, 0, 0, 0, 0.304, 0.21, 1, 20)
    cyl(duct, 0xb23b17, 0, 0.075, 0, 0.309, 0.062, 1, 20)
    cyl(duct, steel, 0, 0.078, 0, 0.251, 0.066, 1, 20)
    cyl(duct, ink, 0, 0.117, 0, 0.212, 0.05, 1, 20)
    cyl(duct, steel, 0, -0.138, 0, 0.199, 0.082, 1.25, 16)
    cyl(duct, 0xff8934, 0, -0.191, 0, 0.173, 0.024, 1, 16, true)
    for (let j = 0; j < 6; j++)
      box(duct, joint, 0, 0.15, 0, 0.424, 0.018, 0.024).rotation.y = (j * Math.PI) / 6
    box(root, steel, s * 0.391, -0.178, 0, 0.076, 0.37, 0.26).rotation.z = s * -0.31
    box(root, ink, s * 0.301, 0.377, -0.21, 0.022, 0.434, 0.026)
    box(root, 0xff4e18, s * 0.301, 0.593, -0.21, 0.026, 0.038, 0.029, true)
    box(root, 0xff5627, s * 0.357, 0.072, 0.322, 0.121, 0.028, 0.033, true)
  }
  bake(root, alloy(0.62, 0.69, 0.001))
  root.userData.kind = kind
  root.userData.eye = orb(root, 0xfffaca, 0, 0, 0.569, 0.28, 0.28, 0.06, true)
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
export function projectile(scene, hostile) {
  const obj = group(scene)
  const color = hostile ? 0xff4112 : 0x26dfff
  flare(obj, 0, 0, 0.02, 1.14, color)
  flare(obj, -0.28, 0, 0, 1.55, color).scale.y = 0.27
  orb(obj, color, 0, 0, 0, hostile ? 0.27 : 0.59, 0.179, 0.164, true)
  orb(obj, 0xfffbd3, 0, 0, 0.088, hostile ? 0.25 : 0.53, 0.1, 0.11, true)
  return obj
}

// Guardians have a shared optical core. The radial mounts change by mission and phase.
export function guardian(scene, level, color, phase = 0) {
  const root = group(scene)
  const core = group(root)
  const hull = level === 9 ? [0x8b1728, 0x6237b9, 0xff9a23][phase] : color
  orb(core, ink, 0, 0, 0, 1.97, 1.92, 1.38)
  for (const s of [-1, 1]) {
    box(core, steel, s * 0.69, 0.06, 0.15, 0.46, 1.3, 0.84).rotation.z = -s * 0.23
    box(core, hull, s * 0.72, 0.26, 0.54, 0.32, 0.74, 0.22).rotation.z = -s * 0.23
    for (let k = 0; k < 4; k++)
      box(core, ink, s * 0.76, 0.11 + 0.11 * k, 0.666, 0.22, 0.047, 0.06).rotation.z = s * 0.3
    box(core, hull, s * 0.42, 0.67, 0.31, 0.26, 0.94, 0.29).rotation.z = -s * 0.54
  }
  for (const [r, z, c] of [
    [0.688, 0.45, ink],
    [0.607, 0.62, steel],
    [0.535, 0.698, hull],
    [0.476, 0.76, ink],
    [0.32, 0.79, hull],
  ]) {
    cyl(core, c, 0, 0, z, r, 0.166, 1, 12).rotation.x = Math.PI / 2
  }
  orb(core, hull, 0, 0, 0.872, 0.56, 0.56, 0.23, true)
  orb(core, white, 0, 0, 0.97, 0.35, 0.36, 0.092, true)
  bake(core, alloy(0.44, 0.64, 0.002))
  const flash = flare(core, 0, 0, 1.1, 1.9, hull)
  const array = group(root, 0, 0, -0.28)
  const radial = [4, 2, 2, 4, 9, 6, 4, 5, 7, [4, 8, 12][phase]][level]
  for (let j = 0; j < radial; j++) {
    const wing = group(array)
    wing.rotation.z = (j * Math.PI * 2) / radial + Math.PI / 2
    const len = [1.28, 1.12, 1.7, 1.07, 1.01, 1.5, 0.95, 1.25, 1.2, 1.12][level]
    box(wing, steel, 0, 1, 0, 0.29, 0.9, 0.35)
    if (level === 1 || level === 6) {
      box(wing, hull, 0, 1.56, 0, 0.97, 0.82, 0.91)
      for (let i = -1; i <= 1; i++) cyl(wing, silverMetal, i * 0.265, 2.13, 0, 0.154, 0.54, 0.035, 7)
    } else if (level === 0 || level === 2) {
      for (let i = 0; i < 4; i++) {
        const vane = box(
          wing,
          i % 2 ? hull : steel,
          (j % 2 ? 1 : -1) * (0.09 + i * 0.18),
          1.35 - i * 0.06,
          0,
          0.205,
          len - i * 0.16,
          0.23,
        )
        vane.rotation.z = (j % 2 ? 1 : -1) * 0.36
      }
    } else {
      cyl(wing, hull, 0, 1.12, 0, 0.304, len, 0.035, 5)
      box(wing, white, 0, 1.18, 0.177, 0.074, 0.46, 0.06, true)
      if (level === 3 || level === 8)
        box(wing, steel, 0.17, 1.65, 0.08, 0.12, 0.68, 0.14).rotation.z = -0.48
    }
    box(wing, hull, 0, 1.002, 0.24, 0.26, 0.19, 0.13, true)
  }
  if (level >= 7) {
    for (const r of [1.39, 1.72]) {
      mesh(array, new T.TorusGeometry(r, 0.029, 5, 46), hull, 0, 0, 0.17, 1, 1, 1, true)
    }
  }
  bake(array, alloy(0.68, 0.58, 0.002))
  return (b, t, dir) => {
    root.visible = b.active && b.phase === phase && b.hp > 0
    if (!root.visible) return
    root.position.set(b.x, Math.max(b.h + 1.5, b.y), 0)
    root.rotation.y = dir * 0.32
    array.rotation.z =
      level === 0 || level === 2 || level === 3
        ? Math.sin(t * 3) * 0.24 + (level === 2 ? 0 : 0.76)
        : t * (0.4 + level * 0.061 + phase * 0.6)
    core.children[0].material.emissive.set(b.flash ? 0xffac6a : 0)
    flash.scale.setScalar(b.delay < 0.55 ? 3.4 + Math.sin(t * 38) : 1.8)
    root.scale.setScalar(level === 8 ? 0.78 : 1 + phase * 0.105)
  }
}
const silverMetal = 0xc3d3de

export function hazardView(scene, color) {
  const beams = []
  return (list, t) => {
    while (beams.length < list.length) {
      const beam = box(scene, color, 0, 0, 0, 1, 1, 1, true)
      beam.material = beam.material.clone()
      beam.material.transparent = true
      beam.material.depthWrite = false
      beam.material.toneMapped = false
      beams.push(beam)
    }
    beams.forEach((beam, i) => {
      const a = list[i]
      beam.visible = !!a
      if (!a) return
      const h = a.active || a.timer < 0.84 ? a.height : 0.084
      beam.position.set(a.x, a.y + h / 2, 0)
      beam.scale.set(1.11, h, 0.81)
      beam.material.opacity = a.active ? 0.86 : 0.32 + 0.2 * Math.sin(22 * t)
    })
  }
}
