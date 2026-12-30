import * as T from 'three'
import { alloy } from './lighting.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { group, bake } from './models.js'

const blue = 0x126edd,
  cobalt = 0x12447c,
  sky = 0x68afcd,
  ice = 0xc1fcff
const navy = 0x111922,
  joint = 0x455363,
  red = 0xf21732,
  silver = 0xa9b4c5
const sphere = new T.SphereGeometry(1, 32, 24)
const materials = new Map()
function part(parent, geo, color, x, y, z, lit = false) {
  const key = color + '-' + lit
  if (!materials.has(key)) {
    const Mat = lit ? T.MeshBasicMaterial : T.MeshLambertMaterial
    materials.set(key, new Mat({ color }))
  }
  const obj = new T.Mesh(geo, materials.get(key))
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
function ball(p, c, x, y, z, rx, ry, rz, lit = false) {
  const o = part(p, sphere, c, x, y, z, lit)
  o.scale.set(rx, ry, rz)
  return o
}
// Rounded armour profiles, listed from the bottom to the top of each piece.
function shell(p, c, profile) {
  const points = profile.map(([y, r]) => new T.Vector2(r, y))
  return part(p, new T.LatheGeometry(points, 32), c, 0, 0, 0)
}
function ring(p, c, y, r, h) {
  return part(p, new T.CylinderGeometry(r, r, h, 32), c, 0, y, 0)
}

const plate = new RoundedBoxGeometry(1, 1, 1, 1, 0.15)
function panel(p, c, x, y, z, w, h, d, angle = 0, light = false) {
  const m = part(p, plate, c, x, y, z, light)
  m.scale.set(w, h, d)
  m.rotation.z = angle
  return m
}
const paint = alloy(0.53, 0.62, 0.00048)
function finish(p) {
  bake(p, paint)
}

function helmet(torso, kind) {
  const h = group(torso, 0.042, 0.786)
  ball(h, navy, -0.018, 0, 0, 0.162, 0.182, 0.154)
  ball(h, blue, -0.027, 0.043, 0, 0.17, 0.168, 0.164)
  const crest = part(h, new T.TorusGeometry(0.165, 0.014, 8, 36, Math.PI), sky, -0.026, 0.045, 0)
  crest.scale.set(0.99, 1, 2.65)
  panel(h, cobalt, -0.112, -0.064, 0, 0.118, 0.127, 0.223, 0.18)
  // Overlapping cheek guards and an inset optical band under a reinforced brow.
  panel(h, navy, 0.097, -0.086, 0, 0.136, 0.153, 0.206, -0.29)
  panel(h, blue, 0.107, -0.123, 0, 0.12, 0.089, 0.163, -0.3)
  ball(h, 0x081724, 0.07, 0.002, 0, 0.136, 0.092, 0.152)
  for (const s of [-1, 1]) {
    const ear = group(h, -0.052, -0.018, s * 0.15)
    ear.rotation.x = (s * Math.PI) / 2
    ring(ear, navy, 0, 0.076, 0.05)
    ring(ear, silver, 0.03, 0.063, 0.017)
    ring(ear, navy, 0.043, 0.052, 0.015)
    ring(ear, red, 0.053, 0.036, 0.012)
    ball(ear, 0xff4931, 0, 0.06, 0, 0.019, 0.004, 0.019, true)
    panel(h, sky, 0.02, -0.067, s * 0.126, 0.12, 0.043, 0.042, -0.88)
    panel(h, blue, 0.085, -0.076, s * 0.104, 0.133, 0.063, 0.04, 0.39)
    panel(h, blue, 0.087, 0.084, s * 0.082, 0.157, 0.037, 0.102, -0.13).rotation.y = 0.29 * s
    panel(h, sky, 0.137, 0.057, s * 0.073, 0.052, 0.017, 0.137, -0.18).rotation.y = -0.65 * s
    for (let i = 0; i < 3; i++)
      panel(h, joint, 0.08 + i * 0.022, -0.087 + i * 0.011, s * 0.127, 0.011, 0.035, 0.006, -0.4)
    // The lateral strips follow the curve of the smoked visor.
    for (let j = 0; j < 10; j++) {
      const a = 0.09 + j * 0.105
      panel(
        h,
        ice,
        0.07 + 0.136 * Math.cos(a),
        0.001 + j * 0.002,
        s * 0.153 * Math.sin(a),
        0.007,
        0.016,
        0.018,
        0,
        true,
      ).rotation.y = -s * a
    }
    panel(h, cobalt, -0.126, 0.075, s * 0.084, 0.082, 0.064, 0.052, 0.84)
  }
  panel(h, navy, 0.156, 0.104, 0, 0.05, 0.099, 0.07, 0.43)
  panel(h, red, 0.179, 0.112, 0, 0.017, 0.075, 0.044, 0.43, true)
  for (let j = 0; j < 3; j++) panel(h, navy, 0.173, -0.102 - j * 0.013, 0, 0.014, 0.007, 0.077)
  if (kind === 1) {
    for (const s of [-1, 1]) {
      panel(h, sky, -0.103, 0.143, s * 0.134, 0.066, 0.294, 0.034, 0.76)
      panel(h, blue, -0.082, 0.104, s * 0.145, 0.099, 0.223, 0.041, 0.76)
    }
    panel(h, silver, 0.139, -0.079, 0, 0.061, 0.108, 0.181, -0.36)
  }
  if (kind === 2) {
    panel(h, blue, 0.091, 0.085, 0, 0.25, 0.057, 0.32, -0.06)
    panel(h, navy, 0.185, 0.002, 0, 0.065, 0.096, 0.271)
    for (const s of [-1, 1]) {
      panel(h, ice, 0.219, 0.011, s * 0.073, 0.009, 0.04, 0.085, 0, true)
      panel(h, sky, -0.145, 0.096, s * 0.11, 0.025, 0.32, 0.028, 0.16)
    }
  }
  finish(h)
  return h
}

function leg(root, side) {
  const hip = group(root, 0, 0, side * 0.117)
  ball(hip, navy, 0, -0.09, 0, 0.111, 0.192, 0.104)
  shell(hip, joint, [
    [-0.408, 0.078],
    [-0.31, 0.086],
    [-0.095, 0.114],
    [0, 0.092],
  ])
  panel(hip, blue, 0.035, -0.206, side * 0.058, 0.163, 0.229, 0.124, -0.11)
  panel(hip, sky, 0.046, -0.208, side * 0.121, 0.037, 0.181, 0.012, -0.15)
  ring(hip, navy, -0.342, 0.093, 0.048)
  finish(hip)
  const knee = group(hip, 0, -0.414)
  ball(knee, navy, 0, 0, 0, 0.097, 0.093, 0.103)
  ball(knee, silver, 0, 0, side * 0.097, 0.054, 0.054, 0.014)
  ball(knee, joint, 0, 0, side * 0.11, 0.037, 0.037, 0.01)
  shell(knee, cobalt, [
    [-0.432, 0.091],
    [-0.356, 0.127],
    [-0.155, 0.135],
    [-0.05, 0.103],
    [0, 0.08],
  ])
  panel(knee, blue, 0.046, -0.217, 0, 0.167, 0.303, 0.248, -0.078)
  panel(knee, blue, 0.092, -0.012, 0, 0.11, 0.16, 0.16, -0.15)
  panel(knee, sky, 0.142, 0.013, 0, 0.014, 0.033, 0.134, -0.15)
  for (const s of [-1, 1]) {
    panel(knee, joint, -0.031, -0.19, s * 0.126, 0.058, 0.192, 0.022, -0.08)
    panel(knee, ice, -0.023, -0.174, s * 0.139, 0.014, 0.102, 0.009, -0.08, true)
  }
  ring(knee, navy, -0.368, 0.131, 0.045)
  ring(knee, silver, -0.35, 0.132, 0.012)
  finish(knee)
  const foot = group(knee, 0, -0.414)
  panel(foot, navy, 0.06, -0.085, 0, 0.36, 0.06, 0.226)
  panel(foot, blue, 0.057, -0.029, 0, 0.345, 0.111, 0.22)
  panel(foot, cobalt, 0.165, 0.015, 0, 0.156, 0.067, 0.219, -0.24)
  panel(foot, silver, 0.228, -0.045, 0, 0.026, 0.044, 0.19)
  for (let j = 0; j < 5; j++) panel(foot, joint, -0.07 + j * 0.063, -0.11, 0, 0.037, 0.018, 0.197)
  finish(foot)
  return { hip, knee, foot, side }
}

function arm(torso, side, kind) {
  const shoulder = group(torso, 0, 0.466, side * 0.246)
  ball(shoulder, navy, 0, 0, 0, 0.118, 0.117, 0.116)
  shell(shoulder, blue, [
    [-0.062, 0.142],
    [-0.044, 0.167],
    [0.033, 0.161],
    [0.119, 0.118],
    [0.14, 0.076],
    [0.14, 0],
  ])
  ring(shoulder, cobalt, -0.053, 0.163, 0.024)
  panel(shoulder, sky, 0, 0.053, side * 0.149, 0.141, 0.029, 0.018)
  panel(shoulder, ice, 0.027, 0.011, side * 0.163, 0.075, 0.012, 0.009, 0, true)
  ring(shoulder, navy, -0.21, 0.075, 0.248)
  panel(shoulder, sky, 0.02, -0.177, side * 0.034, 0.145, 0.151, 0.116)
  ring(shoulder, silver, -0.276, 0.077, 0.021)
  ball(shoulder, joint, 0, -0.334, 0, 0.081, 0.084, 0.09)
  finish(shoulder)
  const elbow = group(shoulder, 0, -0.334)
  if (side === 1 && kind === 0) {
    shell(elbow, blue, [
      [-0.49, 0.115],
      [-0.425, 0.156],
      [-0.356, 0.166],
      [-0.142, 0.156],
      [-0.061, 0.124],
      [-0.019, 0.083],
    ])
    for (let i = 0; i < 8; i++) {
      const rail = group(elbow)
      rail.rotation.y = (i * Math.PI) / 4
      panel(rail, cobalt, 0, -0.246, 0.154, 0.057, 0.253, 0.025)
      panel(rail, ice, 0, -0.282, 0.169, 0.014, 0.13, 0.008, 0, true)
    }
    ring(elbow, navy, -0.096, 0.146, 0.03)
    ring(elbow, silver, -0.12, 0.157, 0.018)
    ring(elbow, blue, -0.409, 0.17, 0.065)
    ring(elbow, navy, -0.451, 0.162, 0.037)
    ring(elbow, silver, -0.477, 0.138, 0.025)
    ring(elbow, joint, -0.501, 0.114, 0.029)
    ring(elbow, navy, -0.519, 0.09, 0.016)
    ball(elbow, red, 0, -0.526, 0, 0.059, 0.016, 0.059, true)
    ball(elbow, 0xffd7b4, 0, -0.541, 0, 0.031, 0.006, 0.031, true)
  } else {
    shell(elbow, blue, [
      [-0.264, 0.079],
      [-0.173, 0.099],
      [-0.048, 0.108],
      [0, 0.075],
    ])
    panel(elbow, sky, 0.019, -0.126, side * 0.078, 0.088, 0.16, 0.052)
    ring(elbow, navy, -0.27, 0.079, 0.053)
    panel(elbow, silver, 0, -0.339, 0, 0.156, 0.169, 0.151)
    for (let i = -1; i <= 1; i++)
      panel(elbow, joint, 0.065, -0.349, i * 0.049, 0.075, 0.105, 0.042, 0.13)
    panel(elbow, sky, 0.068, -0.331, 0.06, 0.083, 0.058, 0.056)
  }
  if (kind === 1 && side === 1) {
    panel(elbow, joint, 0, -0.36, 0, 0.48, 0.052, 0.052)
    panel(elbow, silver, 0.197, -0.36, 0, 0.055, 0.29, 0.095)
    panel(elbow, 0xff481e, 0.805, -0.36, 0, 1.17, 0.101, 0.048, 0, true)
    panel(elbow, 0xfffbbc, 0.81, -0.379, 0.023, 1.19, 0.035, 0.028, 0, true)
  }
  if (kind === 2) {
    panel(elbow, navy, 0.065, -0.425, 0, 0.192, 0.079, 0.067)
    panel(elbow, blue, 0.144, -0.494, 0, 0.124, 0.345, 0.104)
    panel(elbow, ice, 0.153, -0.525, side * 0.051, 0.023, 0.18, 0.01, 0, true)
    panel(elbow, joint, 0.145, -0.668, 0, 0.084, 0.099, 0.085)
  }
  finish(elbow)
  return { shoulder, elbow }
}

export function pilot(scene, kind = 0) {
  const root = group(scene),
    torso = group(root)
  ball(torso, navy, 0, 0.055, 0, 0.132, 0.159, 0.19)
  shell(torso, joint, [
    [0, 0.143],
    [0.174, 0.133],
    [0.446, 0.183],
    [0.524, 0.145],
  ]).scale.z = 1.32
  ring(torso, navy, 0.068, 0.162, 0.069).scale.z = 1.22
  panel(torso, silver, 0.154, 0.072, 0, 0.044, 0.059, 0.097)
  for (let i = 0; i < 3; i++) {
    panel(
      torso,
      i === 2 ? blue : cobalt,
      0.09 + i * 0.015,
      0.159 + i * 0.072,
      0,
      0.131,
      0.065,
      0.28 + i * 0.029,
    )
  }
  for (const s of [-1, 1]) {
    panel(torso, blue, 0.083, 0.441, s * 0.103, 0.222, 0.202, 0.208, -0.13).rotation.y = s * 0.18
    panel(torso, sky, 0.176, 0.467, s * 0.104, 0.044, 0.062, 0.194, -0.13).rotation.x = s * 0.27
    panel(torso, cobalt, -0.155, 0.389, s * 0.108, 0.111, 0.325, 0.135, -0.14)
    panel(torso, joint, -0.214, 0.372, s * 0.108, 0.033, 0.236, 0.099, -0.14)
    panel(torso, ice, -0.235, 0.372, s * 0.108, 0.012, 0.147, 0.026, -0.14, true)
  }
  panel(torso, navy, 0.207, 0.444, 0, 0.026, 0.108, 0.088, -0.15)
  panel(torso, ice, 0.222, 0.448, 0, 0.012, 0.069, 0.037, -0.15, true)
  ring(torso, navy, 0.566, 0.109, 0.147)
  ring(torso, silver, 0.583, 0.12, 0.019)
  finish(torso)
  const head = helmet(torso, kind)
  const legs = [leg(root, -1), leg(root, 1)]
  const gun = arm(torso, 1, kind),
    fist = arm(torso, -1, kind)
  if (kind) {
    // Recolour the baked armour without changing the shared material.
    const palette =
      kind === 1 ? [0xf63127, 0x861e31, 0xffdfae, 0xffd979] : [0xf29127, 0x35414e, 0xd4eff1, 0x63ffe6]
    const swaps = new Map([blue, cobalt, sky, ice].map((c, i) => [c, new T.Color(palette[i])]))
    const source = new T.Color()
    root.traverse((o) => {
      if (!o.isMesh) return
      const colors = o.geometry.attributes.color
      for (let i = 0; i < colors.count; i++) {
        const color = swaps.get(source.fromBufferAttribute(colors, i).getHex())
        if (color) colors.setXYZ(i, color.r, color.g, color.b)
      }
    })
  }
  return (p, t, running) => {
    root.position.set(p.x, p.y, 0)
    root.scale.x = p.dir
    root.rotation.y = -0.29 * p.dir
    paint.emissive.setRGB(
      0,
      p.immune ? 0.12 + 0.09 * Math.cos(t * 25) : 0,
      p.immune ? 0.32 + 0.24 * Math.cos(t * 25) : 0,
    )
    const dash = !!p.dash,
      air = !p.ground,
      run = running && !air && !dash
    const stride = Math.sin(p.run),
      breathe = 0.014 * Math.sin(t * 4)
    const height = dash ? 0.57 : run ? 0.844 + 0.066 * Math.cos(2 * p.run) : 0.879
    torso.position.y = height + (run || dash ? 0 : breathe)
    torso.rotation.z = dash ? -0.96 : run ? -0.35 : air ? -0.21 : -0.148
    head.rotation.z = -torso.rotation.z * 0.78
    head.rotation.y = -0.24
    for (const { hip, knee, foot, side } of legs) {
      hip.position.y = height
      // Solve the thigh and shin angles from the ankle target so the soles stay level.
      const reach = side * stride
      const x = dash
        ? side > 0
          ? -0.57
          : 0.36
        : air
          ? side > 0
            ? -0.48
            : 0.32
          : run
            ? 0.46 * reach
            : -side * 0.274
      const lift = run ? Math.max(0, side * Math.cos(p.run)) * 0.3 : 0
      const y = air && !dash ? (side > 0 ? 0.48 : 0.24) : height - 0.116 - lift
      const bend = Math.acos(Math.min(1, Math.hypot(x, y) / 0.828))
      hip.rotation.z = Math.atan2(x, y) + bend
      knee.rotation.z = -2 * bend
      foot.rotation.z = bend - Math.atan2(x, y) + (air ? -0.38 : -lift * 1.9)
    }
    const lean = torso.rotation.z
    gun.shoulder.rotation.y = p.shot ? 0 : -0.24
    // Match the horizontal shot path even as a dash lowers the shoulder.
    const shoulderY = torso.position.y + 0.466 * Math.cos(lean)
    const aim = Math.acos(T.MathUtils.clamp((shoulderY - 1) / 0.334, -1, 1))
    const gunAngle = p.shot ? aim : dash ? -0.82 : air ? 0.32 : run ? -0.15 - 0.64 * stride : -0.25
    gun.shoulder.rotation.z = gunAngle - lean
    gun.elbow.rotation.z = p.shot
      ? Math.PI / 2 - aim + Math.max(0, p.shot - 0.08) * 1.2
      : dash
        ? 0.34
        : run
          ? 1.09
          : 1.61 + breathe
    fist.shoulder.rotation.z = (dash ? -1.3 : run ? 0.95 * stride : air ? -0.92 : 0.32) - lean
    fist.elbow.rotation.z = dash ? 0.65 : run ? 1.19 : 1.45
    if (kind === 1) {
      const arc = p.shot ? (p.shot / 0.26 - 0.5) * 2.55 * (p.combo % 2 ? 1 : -1) : 0.69
      gun.shoulder.rotation.z = (p.shot ? 1.11 : -0.37) - lean
      gun.elbow.rotation.z = arc - gun.shoulder.rotation.z - lean
    }
    if (kind === 2 && p.shot) {
      fist.shoulder.rotation.z = 0.65 - lean
      fist.elbow.rotation.z = 0.92 + p.aim
      gun.elbow.rotation.z += p.aim
    }
  }
}
