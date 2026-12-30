import { saber } from './saber.js'
import { flare } from './effects.js'
import { face } from './head.js'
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
const paint = alloy(0.68, 0.81, 0.00125)
function finish(p) {
  bake(p, paint)
}

function helmet(torso, kind) {
  const h = group(torso, 0.042, 0.786)
  const hair = [0x161a20, 0x522920, 0xadb5b9][kind]
  ball(h, kind ? hair : navy, -0.047, 0.006, 0, 0.182, 0.192, 0.164)
  ball(h, kind ? hair : blue, -0.006, 0.122, 0, 0.195, 0.103, 0.173)
  if (!kind) {
    panel(h, cobalt, 0.153, 0.146, 0, 0.07, 0.066, 0.215, -0.32)
    panel(h, sky, 0.031, 0.206, 0, 0.223, 0.04, 0.062, -0.16)
    panel(h, red, 0.187, 0.151, 0, 0.028, 0.057, 0.052, 0.48, true)
  } else {
    // Swept layered crops and lateral interface cables.
    for (let i = -10; i <= 10; i++) {
      const curl = ball(
        h,
        i % 3 ? hair : kind === 1 ? 0x783523 : 0xdfe5e8,
        0.008,
        0.169 - 0.00074 * i * i,
        i * 0.014,
        0.182 - 0.00064 * i * i,
        0.049 + Math.sin(i * 2) * 0.006,
        0.046,
      )
      curl.rotation.z = kind === 1 ? 0.23 - 0.018 * i : -0.14 + 0.018 * i
      curl.rotation.y = kind === 1 ? 0.16 : -0.1
    }
  }
  for (const s of [-1, 1]) {
    const ear = group(h, -0.048, -0.006, s * 0.154)
    ear.rotation.x = (s * Math.PI) / 2
    ring(ear, navy, 0, 0.085, 0.048)
    ring(ear, silver, 0.028, 0.071, 0.014)
    ring(ear, kind === 2 && s === 1 ? red : cobalt, 0.042, 0.059, 0.02)
    ring(ear, navy, 0.055, 0.041, 0.009)
    ring(ear, kind ? ice : red, 0.061, 0.025, 0.008)
    ball(ear, kind ? ice : 0xff5130, 0, 0.067, 0, 0.014, 0.005, 0.014, true)
    panel(h, navy, 0.012, -0.091, s * 0.119, 0.126, 0.046, 0.043, -0.85)
    panel(h, silver, 0.029, -0.086, s * 0.141, 0.099, 0.014, 0.009, -0.85)
    if (kind === 1) {
      for (let i = 0; i < 3; i++) {
        panel(
          h,
          i === 1 ? sky : blue,
          -0.136,
          0.074 - i * 0.041,
          s * 0.155,
          0.243 - i * 0.018,
          0.036,
          0.029,
          -0.63 + i * 0.19,
        )
      }
      panel(h, ice, -0.032, -0.116, s * 0.157, 0.013, 0.134, 0.018, 0.18, true)
    } else if (kind === 2) {
      panel(h, navy, -0.124, 0.07, s * 0.158, 0.037, 0.214, 0.03, 0.43)
      panel(h, red, -0.163, 0.148, s * 0.16, 0.041, 0.086, 0.031, 0.43)
      panel(h, red, 0.026, 0.03, s * 0.165, 0.107, 0.013, 0.013, 0.39, true)
    } else {
      panel(h, blue, -0.04, 0.083, s * 0.138, 0.215, 0.097, 0.056, 0.16)
      panel(h, sky, 0.058, 0.106, s * 0.132, 0.099, 0.025, 0.04, -0.39)
    }
  }
  finish(h)
  face(h, kind)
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
  for (const s of [-1, 1]) {
    const axle = group(shoulder, s * 0.153, 0, 0)
    axle.rotation.z = (-s * Math.PI) / 2
    ring(axle, joint, 0.006, 0.054, 0.022)
    ring(axle, navy, 0.018, 0.041, 0.01)
    ring(axle, silver, 0.024, 0.028, 0.006)
    ring(axle, joint, 0.028, 0.014, 0.006)
    for (let j = 0; j < 3; j++)
      panel(
        shoulder,
        navy,
        s * (0.091 - j * 0.011),
        0.048 + j * 0.019,
        side * 0.112,
        0.045,
        0.009,
        0.032,
        -s * 0.46,
      )
  }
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
    panel(elbow, 0x00ffb7, 0.225, -0.36, 0, 0.046, 0.13, 0.098, 0, true)
  }
  if (kind === 2) {
    panel(elbow, navy, 0.065, -0.425, 0, 0.192, 0.079, 0.067)
    panel(elbow, blue, 0.144, -0.494, 0, 0.124, 0.345, 0.104)
    panel(elbow, ice, 0.153, -0.525, side * 0.051, 0.023, 0.18, 0.01, 0, true)
    const barrel = group(elbow, 0.145, 0)
    ring(barrel, joint, -0.683, 0.052, 0.116)
    ring(barrel, silver, -0.675, 0.055, 0.012)
    ring(barrel, navy, -0.718, 0.06, 0.048)
    ring(barrel, silver, -0.744, 0.051, 0.01)
    ring(barrel, 0x08090a, -0.751, 0.04, 0.009)
    ball(barrel, 0xff561f, 0, -0.756, 0, 0.019, 0.004, 0.019, true)
    panel(elbow, joint, 0.21, -0.509, 0, 0.023, 0.316, 0.083)
    panel(elbow, navy, 0.234, -0.62, 0, 0.038, 0.048, 0.045)
    panel(elbow, ice, 0.234, -0.594, 0, 0.014, 0.006, 0.019, 0, true)
    for (const s of [-1, 1]) {
      panel(elbow, joint, 0.107, -0.551, s * 0.052, 0.022, 0.193, 0.009)
      for (let j = 0; j < 5; j++) {
        panel(elbow, navy, 0.159, -0.37 - j * 0.027, s * 0.055, 0.062, 0.014, 0.01, -0.25)
      }
      ball(elbow, silver, 0.123, -0.388, s * 0.055, 0.009, 0.009, 0.005)
    }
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
      kind === 1 ? [0xd7232c, 0x6d1823, 0xe4b485, 0x31ffce] : [0x1c222b, 0x9f1125, 0xe52331, 0xff4847]
    const swaps = new Map([blue, cobalt, sky, ice].map((c, i) => [c, new T.Color(palette[i])]))
    const source = new T.Color()
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.color) return
      const colors = o.geometry.attributes.color
      for (let i = 0; i < colors.count; i++) {
        const base = source.fromBufferAttribute(colors, i).getHex()
        let limb = o
        while (limb.parent !== root && limb.parent !== torso) limb = limb.parent
        const right = limb === torso ? o.geometry.attributes.position.getZ(i) < 0 : limb.position.z < 0
        const color = swaps.get(kind === 2 && base === blue && right ? sky : base)
        if (color) colors.setXYZ(i, color.r, color.g, color.b)
      }
    })
  }
  const swing = kind === 1 ? saber(gun) : null
  const charge = kind === 0 ? flare(gun.elbow, 0, -0.568, 0, 1, 0x00eaff) : null
  const loops = charge
    ? [0.22, 0.31].map((r) => {
        const loop = new T.Mesh(
          new T.TorusGeometry(r, 0.011, 5, 36, 4.9),
          new T.MeshBasicMaterial({ color: 0x88ffff, toneMapped: false }),
        )
        gun.elbow.add(loop)
        loop.position.y = -0.5
        return loop
      })
    : []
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
    if (kind === 1 && p.shot && p.combo === 5) torso.rotation.z += p.shot > 0.24 ? 0.31 : -0.42
    head.rotation.z = -torso.rotation.z * 0.78
    head.rotation.y = -0.49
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
    const raised = p.shot || p.charge
    gun.shoulder.rotation.y = raised ? 0 : -0.24
    // Match the horizontal shot path even as a dash lowers the shoulder.
    const shoulderY = torso.position.y + 0.466 * Math.cos(lean)
    const aim = Math.acos(T.MathUtils.clamp((shoulderY - 1) / 0.334, -1, 1))
    const gunAngle = raised ? aim : dash ? -0.82 : air ? 0.32 : run ? -0.15 - 0.64 * stride : -0.25
    gun.shoulder.rotation.z = gunAngle - lean
    gun.elbow.rotation.z = raised
      ? Math.PI / 2 - aim + Math.max(0, p.shot - 0.08) * 1.2
      : dash
        ? 0.34
        : run
          ? 1.09
          : 1.61 + breathe
    fist.shoulder.rotation.z = (dash ? -1.3 : run ? 0.95 * stride : air ? -0.92 : 0.32) - lean
    fist.elbow.rotation.z = dash ? 0.65 : run ? 1.19 : 1.45
    if (charge) {
      charge.visible = p.charge > 0.13
      charge.scale.setScalar(p.charge * 1.8 + 0.1 * Math.cos(39 * t))
      loops.forEach((o, i) => {
        o.visible = charge.visible
        o.scale.setScalar(0.44 + p.charge)
        o.rotation.set(1.3 + 0.35 * i, t * 3, t * (i ? 11 : -14))
      })
    }
    swing?.(p, lean)
    if (kind === 2 && p.shot) {
      for (const [i, arm] of [gun, fist].entries()) {
        const kick = p.hand === (i ? -1 : 1) ? p.shot * 1.5 : 0
        const upper = 0.68 + p.aim * 0.82 + i * 0.36
        arm.shoulder.rotation.z = upper - lean
        arm.elbow.rotation.z = Math.PI / 2 + p.aim - upper + kick
      }
    }
  }
}
