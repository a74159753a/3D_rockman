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
      const local = new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld)
      geo.applyMatrix4(local)
      if (local.determinant() < 0) {
        for (const attr of Object.values(geo.attributes)) {
          const n = attr.itemSize,
            data = attr.array
          for (let i = 0; i < data.length; i += 3 * n)
            for (let j = i; j < i + n; j++) {
              const tmp = data[j]
              data[j] = data[j + n]
              data[j + n] = tmp
            }
        }
      }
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

// Mission-specific equipment. Patrols use the compact version of the guardian's rig.
function equipment(root, level, accent, boss = false, phase = 0) {
  const rig = group(root, 0, 0, boss ? 0.14 : 0.04)
  if (!boss) rig.scale.setScalar(0.45)
  const metal = [
    0x7592a3, 0x9c4021, 0x196471, 0xa0b7cf, 0x527741, 0x675587, 0xa66d30, 0x654e7b, 0xb6bfcf, 0x651529,
  ][level]
  for (const side of [-1, 1]) {
    const arm = group(rig)
    arm.scale.x = side
    const pin = (x, y, z, r) => {
      cyl(arm, silverMetal, x, y, z, r, 0.08, 1, 8).rotation.x = Math.PI / 2
    }
    const rim = (x, y, z, r, w, c, lit = false) =>
      mesh(arm, new T.TorusGeometry(r, w, 6, 28), c, x, y, z, 1, 1, 1, lit)
    const spike = (x, y, z, angle, len, r, c) => {
      const blade = cyl(arm, c, x, y, z, r, len, 0.018, 5)
      blade.rotation.z = angle
      blade.scale.z *= 0.52
    }
    const count = boss ? 5 : 3
    switch (level) {
      case 0: // Compressor with swept stator blades
        rim(1.37, 0.25, 0.03, 0.63, 0.092, metal)
        rim(1.37, 0.25, 0.13, 0.53, 0.021, accent, true)
        for (let j = 0; j < 10; j++) {
          const vane = group(arm, 1.37, 0.25, 0.04)
          vane.rotation.z = (j * Math.PI) / 5
          box(vane, steel, 0.06, 0.34, 0, 0.12, 0.52, 0.14).rotation.z = 0.27
        }
        pin(1.37, 0.25, 0.15, 0.18)
        for (let i = 0; i < count; i++)
          spike(
            1.45 - 0.12 * i,
            0.95 + 0.14 * i,
            -0.28,
            -1.04,
            2.37 - i * 0.18,
            0.21,
            i % 2 ? metal : silverMetal,
          )
        break
      case 1: // Twin crucibles and impact pistons
        for (let i = 0; i < 2; i++) {
          const x = 0.72 + i * 0.48,
            h = 1.14 - 0.32 * i
          cyl(arm, ink, x, h, 0, 0.22, 1.4)
          for (let j = 0; j < 5; j++)
            cyl(arm, j === 3 ? accent : steel, x, h + j * 0.21 - 0.25, 0, 0.25, 0.084, 1, 12, j === 3)
          cyl(arm, 0xffb635, x, h + 0.72, 0, 0.18, 0.05, 1, 12, true)
        }
        box(arm, metal, 1.42, -0.21, 0, 1.1, 1.18, 1.03)
        for (let i = 0; i < 4; i++)
          box(arm, accent, 1.42, 0.15 - i * 0.19, 0.53, 0.76, 0.067, 0.05, true)
        for (const i of [-1, 1]) {
          box(arm, steel, 1.42 + i * 0.46, -0.22, 0.52, 0.17, 1.23, 0.17)
          pin(1.42 + i * 0.46, 0.25, 0.63, 0.068)
        }
        box(arm, ink, 1.42, -0.87, 0, 1.21, 0.24, 1.12)
        break
      case 2: // Hydrofoils, gills and flexible trailing edge
        for (let i = 0; i < count; i++) {
          spike(
            1.71 - 0.16 * i,
            0.21 - 0.16 * i,
            0.06 * i,
            -1.27 - 0.12 * i,
            2.43 - i * 0.26,
            0.32,
            i % 2 ? steel : metal,
          )
          box(arm, accent, 1.24 - i * 0.09, 0.25 - i * 0.17, 0.45, 0.54, 0.037, 0.04, true).rotation.z =
            0.25
        }
        cable(
          arm,
          silverMetal,
          [
            [0.4, 0.68, 0],
            [1.6, 0.74, 0],
            [2.79, 0.56, -0.19],
            [2.94, 1.15, -0.54],
          ],
          0.059,
        )
        break
      case 3: // Icebreaker ears, articulated runners and hooked talons
        spike(0.88, 1.05, 0.08, -0.37, 1.67, 0.43, metal)
        spike(0.85, 1.04, 0.27, -0.37, 1.27, 0.18, ink)
        box(arm, steel, 1, -0.18, 0.17, 0.41, 1.46, 0.58).rotation.z = 0.51
        pin(1.25, -0.64, 0.51, 0.17)
        for (let j = 0; j < 3; j++) spike(1.03 + j * 0.19, -1, 0.55, -2.83, 0.78, 0.13, silverMetal)
        for (let j = 0; j < count; j++)
          spike(
            1.24 + j * 0.13,
            0.92 - j * 0.23,
            0,
            -0.69 - j * 0.11,
            1.1,
            0.21,
            j % 2 ? metal : 0x678fb7,
          )
        break
      case 4: // Seed pods suspended from barbed tendrils
        for (let j = 0; j < count; j++) {
          const a = (j * 2.63) / (count - 1) - 1.22
          const x = Math.cos(a),
            y = Math.sin(a)
          cable(
            arm,
            metal,
            [
              [0.49, 0, 0.22],
              [x * 1.44, y, 0.48],
              [2 * x, 1.6 * y, 0.13],
              [2.32 * x, 1.38 * y, -0.12],
            ],
            0.075,
          )
          orb(arm, metal, x * 1.73, y * 1.4, 0.38, 0.44, 0.49, 0.38)
          orb(arm, accent, x * 1.73, y * 1.4, 0.55, 0.23, 0.25, 0.15, true)
          spike(1.86 * x, 1.4 * y + 0.3, 0.39, -0.48, 0.57, 0.125, silverMetal)
        }
        break
      case 5: // Copper insulators and high voltage forks
        cable(
          arm,
          0xb78648,
          [
            [0.5, -0.45, 0.49],
            [1.1, -0.9, 0.4],
            [1.57, -0.4, 0.32],
            [1.57, 0.4, 0.12],
          ],
          0.093,
        )
        for (let j = 0; j < 2; j++) {
          const mast = group(arm, 1.04 + j * 0.57, 0.04 - j * 0.37, 0)
          mast.rotation.z = -0.18
          cyl(mast, metal, 0, 0.77, 0, 0.134, 1.9)
          for (let i = 0; i < 6; i++)
            cyl(mast, i % 2 ? 0xb97131 : steel, 0, 0.25 + i * 0.21, 0, 0.27, 0.12, 0.83, 12)
          orb(mast, silverMetal, 0, 1.65, 0, 0.42, 0.42, 0.42)
          cyl(mast, accent, 0, 1.65, 0, 0.224, 0.068, 1, 12, true)
        }
        break
      case 6: // Counter-rotating excavation heads
        rim(1.34, -0.15, 0.2, 0.66, 0.13, metal)
        for (let j = 0; j < 12; j++) {
          const tooth = group(arm, 1.34, -0.15, 0.2)
          tooth.rotation.z = (j * Math.PI) / 6
          box(tooth, steel, 0, 0.78, 0, 0.24, 0.34, 0.28).rotation.z = 0.34
        }
        for (let j = 0; j < 6; j++)
          cyl(
            arm,
            j % 2 ? metal : silverMetal,
            1.34,
            -0.15,
            0.28 + j * 0.15,
            0.63 - j * 0.09,
            0.22,
            0.54,
            9,
          ).rotation.x = Math.PI / 2
        spike(0.82, 1, 0.08, -0.21, 1.21, 0.36, metal)
        break
      case 7: // Staggered neon mirror vanes
        for (let j = 0; j < count; j++) {
          const vane = group(arm, 0.83 + j * 0.36, Math.sin(j * 1.27) * 0.54, 0)
          vane.rotation.z = -0.23
          vane.rotation.y = -0.42
          mesh(vane, new T.OctahedronGeometry(), j % 2 ? metal : silverMetal, 0, 0, 0, 0.27, 1.46, 0.21)
          box(vane, accent, 0, 0, 0.22, 0.034, 1.94, 0.04, true)
        }
        break
      case 8: // Orbital photovoltaic wings
        box(arm, steel, 1.54, 0.03, 0, 2, 0.17, 0.19)
        for (let j = 0; j < 3; j++) {
          box(arm, silverMetal, 1.15 + j * 0.43, 0.03, 0, 0.42, 1.61, 0.14)
          for (let k = 0; k < 6; k++)
            box(arm, 0x183566, 1.15 + j * 0.43, -0.61 + k * 0.255, 0.075, 0.365, 0.23, 0.056)
        }
        cyl(arm, metal, 0.71, 1.03, 0, 0.041, 1.7)
        orb(arm, accent, 0.71, 1.88, 0, 0.16, 0.16, 0.16, true)
        break
      case 9: // Armoured mandibles open as the safeguards fail
        for (let j = 0; j < phase + 2; j++) {
          const x = 1.15 + 0.38 * j
          const angle = 0.36 + j * 0.29
          spike(x, 0.82, 0.23, -angle, 1.95, 0.29, metal)
          spike(x, -0.55, 0.32, Math.PI - angle, 1.57, 0.26, silverMetal)
          box(arm, steel, x, 0.13, 0.22, 0.43, 0.34, 0.32)
          pin(x, 0.11, 0.43, 0.128)
          rim(x, 0.11, 0.48, 0.154, 0.032, accent, true)
        }
    }
    // Attachment collar with recessed bolts.
    for (let j = 0; j < 4; j++) pin(0.71, 0.38 - j * 0.22, 0.59, 0.052)
  }
}

export function drone(scene, kind, level, color) {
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
    if (level !== 0) {
      box(root, steel, s * 0.4, 0.24, 0.28, 0.13, 0.13, 0.13)
      if (kind === 2) box(root, color, s * 0.34, -0.27, 0, 0.1, 0.41, 0.14, true).rotation.z = s * 0.71
      continue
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
  equipment(root, level, color)
  bake(root, alloy(0.72, 0.78, 0.002))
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
// White-hot core, tapered wake and two off-axis filaments. One textured
// plane per friendly round keeps rapid dual fire cheap on integrated GPUs.
const trails = new Map()
function plasma(pistol) {
  if (trails.has(pistol)) return trails.get(pistol)
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const tint = pistol ? '#ff5a17' : '#0cbbff'
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 64)
  glow.addColorStop(0, '#ffffff')
  glow.addColorStop(0.18, pistol ? '#fff181' : '#ccffff')
  glow.addColorStop(0.39, tint + 'dd')
  glow.addColorStop(0.7, tint + '40')
  glow.addColorStop(1, tint + '00')
  ctx.save()
  ctx.translate(278, 64)
  ctx.scale(1.6, 1)
  ctx.fillStyle = glow
  ctx.fillRect(-64, -64, 128, 128)
  ctx.restore()
  const beam = ctx.createLinearGradient(0, 0, 316, 0)
  beam.addColorStop(0, tint + '00')
  beam.addColorStop(0.62, tint + 'a0')
  beam.addColorStop(0.84, '#eeffff')
  beam.addColorStop(1, '#ffffff')
  ctx.fillStyle = beam
  ctx.beginPath()
  ctx.moveTo(0, 64)
  ctx.quadraticCurveTo(148, 60, 267, 49)
  ctx.bezierCurveTo(327, 43, 329, 85, 267, 79)
  ctx.quadraticCurveTo(148, 68, 0, 64)
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = beam
  for (const sign of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(16, 64 + sign * 28)
    ctx.bezierCurveTo(135, 64 + sign * 5, 250, 64 + sign * 48, 296, 64 + sign * 18)
    ctx.stroke()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: T.NormalBlending,
  })
  trails.set(pistol, material)
  return material
}
export function projectile(scene, hostile, pistol = false) {
  const obj = group(scene)
  if (!hostile) {
    const trail = new T.Mesh(new T.PlaneGeometry(1.72, pistol ? 0.31 : 0.66), plasma(pistol))
    trail.position.x = -0.39
    obj.add(trail)
    return obj
  }
  flare(obj, 0, 0, 0.02, 1.14, 0xff4112)
  flare(obj, -0.28, 0, 0, 1.55, 0xff4112).scale.y = 0.27
  orb(obj, 0xff4112, 0, 0, 0, 0.27, 0.179, 0.164, true)
  orb(obj, 0xfffbd3, 0, 0, 0.088, 0.25, 0.1, 0.11, true)
  return obj
}

function housing(core, level, hull, phase) {
  const bolt = (x, y, z) =>
    (cyl(core, silverMetal, x, y, z, 0.036, 0.033, 1, 6).rotation.x = Math.PI / 2)
  const lens = (x, y, z, r) => {
    for (const [i, c] of [ink, steel, ink, hull, ink].entries()) {
      cyl(core, c, x, y, z + i * r * 0.14, r * (1 - i * 0.155), 0.12, 1, 24).rotation.x = Math.PI / 2
    }
    orb(core, white, x, y, z + r * 0.56 + 0.056, r * 0.46, r * 0.46, 0.09, true)
    for (let j = 0; j < 8; j++)
      bolt(x + r * 0.89 * Math.cos(j * 0.7854), y + r * 0.89 * Math.sin(j * 0.7854), z + 0.067)
  }
  if ([1, 6].includes(level)) {
    // A furnace door and a toothed bore use different exposed weak points.
    box(core, ink, 0, 0, 0.67, 1.43, 1.57, 0.41)
    if (level === 1) {
      box(core, 0xff6928, 0, -0.08, 0.89, 1.11, 1.03, 0.12, true)
      for (let i = -2; i <= 2; i++) box(core, steel, i * 0.234, -0.08, 0.99, 0.093, 1.29, 0.14)
      for (const s of [-1, 1]) {
        box(core, 0x9c4725, 0, 0.64 * s, 0.99, 1.4, 0.18, 0.26)
        for (let i = -2; i <= 2; i++) bolt(i * 0.28, 0.64 * s, 1.13)
      }
    } else {
      lens(0, 0.28, 0.9, 0.45)
      for (let j = -3; j <= 3; j++) {
        cyl(core, j % 2 ? amber : silverMetal, j * 0.18, -0.46, 1, 0.13, 0.55, 0.09, 6).rotation.z =
          Math.PI
      }
    }
  } else if ([0, 2, 3, 9].includes(level)) {
    for (const s of [-1, 1]) {
      const a = level === 2 ? -0.13 : 0.32
      box(core, ink, s * 0.33, 0.19, 0.79, 0.79, 0.38, 0.31).rotation.z = s * a
      box(core, hull, s * 0.34, 0.2, 0.96, 0.54, 0.087, 0.05, true).rotation.z = s * a
      box(core, level === 9 ? 0x692433 : steel, s * 0.42, 0.46, 0.92, 0.92, 0.23, 0.28).rotation.z =
        s * a
      for (let i = 0; i < 3; i++) bolt(s * (0.27 + i * 0.16), 0.46 + a * (i - 1) * 0.16, 1.07)
      if (level === 3 || level === 9) {
        box(core, steel, s * 0.38, -0.41, 0.75, 0.27, 0.78, 0.35).rotation.z = -s * 0.49
        for (let j = 0; j < 3; j++)
          cyl(
            core,
            silverMetal,
            s * (0.32 + j * 0.135),
            -0.41 + j * 0.11,
            0.98,
            0.093,
            0.51,
            0.04,
            6,
          ).rotation.z = Math.PI + s * 0.15
      }
      if (level === 2)
        for (let j = 0; j < 3; j++)
          box(core, silverMetal, s * 0.3, -0.21 - j * 0.135, 0.74, 0.61, 0.055, 0.15).rotation.z =
            -s * 0.23
    }
    if (level === 0 || level === 3) {
      const beak = cyl(
        core,
        level === 0 ? 0xb98941 : steel,
        0,
        -0.21,
        0.96,
        0.34,
        level === 0 ? 1.01 : 0.65,
        0.06,
        5,
      )
      beak.rotation.x = 2.54
      if (level === 3) orb(core, ink, 0, -0.35, 1.19, 0.49, 0.32, 0.35)
    }
    if (level === 9) {
      lens(0, 0.64, 0.86, 0.25 + phase * 0.057)
      for (let j = -2; j <= 2; j++)
        box(core, j % 2 ? hull : steel, j * 0.09, -0.22, 0.89, 0.046, 0.36, 0.1, j % 2 !== 0)
    }
  } else if (level === 4) {
    for (let j = 0; j < 6; j++)
      lens(0.44 * Math.cos((j * Math.PI) / 3), 0.44 * Math.sin((j * Math.PI) / 3), 0.73, 0.214)
    lens(0, 0, 0.84, 0.31)
  } else if (level === 7) {
    for (let j = 0; j < 3; j++) {
      const d = box(
        core,
        [steel, ink, hull][j],
        0,
        0,
        0.72 + j * 0.15,
        1.19 - 0.35 * j,
        1.19 - 0.35 * j,
        0.18,
        j === 2,
      )
      d.rotation.z = Math.PI / 4
    }
    box(core, white, 0, 0, 1.12, 0.09, 0.46, 0.04, true)
  } else {
    lens(0, 0, 0.66, 0.705)
    if (level === 5)
      for (let j = -2; j <= 2; j++)
        cyl(core, silverMetal, j * 0.19, 0.91, 0.53, 0.055, 0.34 + 0.062 * (2 - Math.abs(j)))
  }
}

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
  housing(core, level, hull, phase)
  equipment(core, level, hull, true, phase)
  bake(core, alloy(0.67, 0.79, 0.003))
  const plating = core.children.find((o) => o.material?.emissive)
  const flash = flare(core, 0, 0.12, 1.35, 1.9, hull, 0.62)
  const array = group(root, 0, 0, -0.28)
  const radial = level === 9 ? [4, 8, 12][phase] : level === 4 ? 9 : level === 5 ? 6 : 0
  for (let j = 0; j < radial; j++) {
    const wing = group(array)
    wing.rotation.z = (j * Math.PI * 2) / radial
    cyl(wing, steel, 0, 1.07, 0, 0.28, 1.42, 0.045, 5)
    box(wing, hull, 0, 1.24, 0.14, 0.06, 0.66, 0.044, true)
  }
  if (!radial && level < 7) {
    for (let j = 0; j < 12; j++) {
      const v = group(array)
      v.rotation.z = (j * Math.PI) / 6
      box(v, steel, 0, 0.88, 0, 0.29, 0.38, 0.47)
      box(v, hull, 0, 0.99, 0.25, 0.09, 0.12, 0.03, true)
    }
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
    plating.material.emissive.set(b.flash ? 0xffac6a : b.stun ? 0x077481 : b.enraged ? 0x861006 : 0)
    flash.material.color.set(b.stun ? 0x5cffff : b.enraged ? 0xff431e : hull)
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

export function energyShot(scene, pilot) {
  const obj = group(scene)
  if (pilot === 1) {
    const curve = new T.QuadraticBezierCurve3(
      new T.Vector3(-0.72, 1.48, 0),
      new T.Vector3(1.1, 0, 0),
      new T.Vector3(-0.72, -1.48, 0),
    )
    for (const [offset, radius, color] of [
      [-0.36, 0.03, 0x32ffb0],
      [0, 0.085, 0x23ffbf],
      [0, 0.038, 0xffffff],
    ]) {
      mesh(
        obj,
        new T.TubeGeometry(curve, 28, radius, 6, false),
        color,
        offset,
        0,
        color === 0xffffff ? 0.07 : 0,
        1,
        1,
        1,
        true,
      )
    }
    for (let i = 1; i <= 9; i++) {
      const pt = curve.getPoint(i / 10)
      flare(obj, pt.x, pt.y, 0, 1.25, 0x10ffac, 0.48)
    }
  } else if (pilot === 0) {
    flare(obj, -0.9, 0, 0, 4, 0x099aff).scale.y = 1.8
    orb(obj, 0x83fcff, -0.92, 0, 0, 4.3, 0.33, 0.33, true)
    orb(obj, 0xffffff, -0.75, 0, 0.12, 4, 0.19, 0.2, true)
    for (const y of [-0.29, 0.29]) orb(obj, 0x52eeff, -1.4, y, 0, 3, 0.06, 0.06, true)
  } else {
    flare(obj, -0.3, 0, 0, 2.3, 0xff5a16).scale.y = 0.65
    orb(obj, 0xff973b, -0.34, 0, 0, 1.5, 0.18, 0.16, true)
    orb(obj, 0xffffaf, -0.22, 0, 0.06, 1.28, 0.12, 0.11, true)
  }
  return obj
}
