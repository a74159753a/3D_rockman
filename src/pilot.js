import * as T from 'three'
import { group, bake } from './models.js'

const blue = 0x0264c4,
  cobalt = 0x043682,
  sky = 0x68dafa,
  ice = 0xc1fcff
const navy = 0x081737,
  joint = 0x283962,
  red = 0xf21732,
  silver = 0x90aacc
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

// Wrap the drawn facial features around the front of the helmet.
function faceMap() {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  const skin = ctx.createLinearGradient(0, 0, 0, 512)
  skin.addColorStop(0, '#e78768')
  skin.addColorStop(0.36, '#ffcf9d')
  skin.addColorStop(0.82, '#ffba8c')
  skin.addColorStop(1, '#de775b')
  ctx.fillStyle = skin
  ctx.fillRect(0, 0, 768, 512)
  function draw(color, d) {
    ctx.fillStyle = color
    ctx.fill(new Path2D(d))
  }
  function oval(color, x, y, w, h) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const s of [-1, 1]) {
    ctx.save()
    ctx.translate(384, 0)
    ctx.scale(s, 1)
    draw('#152040', 'M34 255 Q85 134 214 96 Q255 197 198 269 Q112 295 34 255')
    draw('#fffef6', 'M44 251 Q104 154 206 121 Q242 215 194 267 Q109 285 44 251')
    oval('#092446', 120, 224, 46, 65)
    oval('#00c6b2', 120, 228, 36, 55)
    oval('#092344', 113, 214, 24, 44)
    oval('white', 104, 192, 13, 16)
    draw('#152040', 'M15 202 Q158 27 251 65 Q176 67 41 208Z')
    ctx.restore()
  }
  draw('#ad553a', 'M380 275L364 317L395 328L378 312Z')
  draw('#6f2530', 'M285 398Q374 341 490 385 Q387 367 285 398')
  draw('#ffdfc1', 'M350 406L425 398L401 411Z')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

function helmet(torso) {
  const head = group(torso, 0.045, 0.795)
  ball(head, blue, -0.026, 0.025, 0, 0.339, 0.358, 0.344)
  ball(head, cobalt, -0.065, -0.106, 0, 0.265, 0.232, 0.29)
  const crest = part(head, new T.TorusGeometry(0.35, 0.018, 8, 64, Math.PI * 0.98), sky, -0.02, 0.026, 0)
  crest.scale.set(0.968, 1, 4.4)
  for (const s of [-1, 1]) {
    const ear = group(head, -0.064, -0.026, s * 0.322)
    ear.rotation.x = (s * Math.PI) / 2
    ring(ear, navy, 0, 0.132, 0.075)
    ring(ear, silver, 0.042, 0.104, 0.026)
    ring(ear, joint, 0.063, 0.086, 0.019)
    ring(ear, red, 0.075, 0.058, 0.012)
    ball(ear, 0xff9f99, 0.018, 0.083, -0.012, 0.018, 0.008, 0.018, true)
  }
  // The helmet dips into a V at the brow and wraps down around each cheek.
  const pos = [],
    uv = [],
    index = [],
    cols = 48,
    rows = 24
  const edges = [[], []]
  for (let i = 0; i <= cols; i++) {
    const u = i / cols,
      a = (u - 0.5) * 2.27
    const f = Math.abs(a)
    const top = 0.168 - 0.125 * Math.exp(-f * 4) - 0.14 * Math.pow(f / 1.14, 5)
    const bottom = -0.338 + 0.17 * Math.pow(f / 1.14, 2)
    for (let j = 0; j <= rows; j++) {
      const v = j / rows,
        y = bottom + (top - bottom) * v
      const radius = Math.sqrt(0.356 ** 2 - (y + 0.009) ** 2)
      const x = 0.02 + Math.cos(a) * radius,
        z = Math.sin(a) * radius
      pos.push(x, y, z)
      uv.push(1 - u, v)
      if (j === rows || !j) edges[j ? 0 : 1].push(new T.Vector3(x, y, z))
      if (i && j) {
        const k = i * (rows + 1) + j,
          m = k - rows - 1
        index.push(m - 1, m, k, k, k - 1, m - 1)
      }
    }
  }
  for (const [i, pts] of edges.entries()) {
    const curve = new T.CatmullRomCurve3(pts)
    part(head, new T.TubeGeometry(curve, 48, i ? 0.014 : 0.032, 10), i ? cobalt : sky, 0, 0, 0)
  }
  for (const s of [-1, 1]) {
    ball(head, sky, 0.142, -0.079, s * 0.302, 0.057, 0.143, 0.041).rotation.z = 0.24
  }
  const jewel = group(head, 0.333, 0.146)
  jewel.rotation.z = 0.3
  ball(jewel, navy, 0, 0, 0, 0.039, 0.103, 0.077)
  ball(jewel, red, 0.021, 0, 0, 0.032, 0.08, 0.055)
  ball(jewel, 0xffbdb1, 0.049, 0.032, 0.015, 0.009, 0.026, 0.012, true)
  bake(head)
  const face = new T.BufferGeometry()
  face.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  face.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  face.setIndex(index)
  head.add(new T.Mesh(face, new T.MeshBasicMaterial({ map: faceMap(), side: T.DoubleSide })))
  return head
}

function leg(root, side) {
  const hip = group(root, 0, 0, side * 0.147)
  ball(hip, navy, 0, 0, 0, 0.117, 0.119, 0.12)
  shell(hip, sky, [
    [-0.388, 0.094],
    [-0.272, 0.112],
    [-0.08, 0.094],
    [0, 0.088],
  ])
  bake(hip)
  const knee = group(hip, 0, -0.36)
  ball(knee, joint, 0, 0, 0, 0.109, 0.106, 0.11)
  shell(knee, blue, [
    [-0.401, 0.14],
    [-0.343, 0.184],
    [-0.26, 0.196],
    [-0.14, 0.177],
    [-0.023, 0.14],
    [0.006, 0.121],
    [0.006, 0],
  ])
  ball(knee, blue, 0.095, -0.038, 0, 0.077, 0.116, 0.113).rotation.z = -0.38
  ring(knee, cobalt, -0.328, 0.189, 0.023)
  bake(knee)
  const foot = group(knee, 0, -0.349)
  ball(foot, navy, 0.054, -0.088, 0, 0.274, 0.055, 0.19)
  ball(foot, blue, 0.059, -0.035, 0, 0.277, 0.112, 0.195)
  ball(foot, blue, 0.005, 0.005, 0, 0.202, 0.114, 0.189)
  bake(foot)
  return { hip, knee, foot, side }
}

function arm(torso, side) {
  const shoulder = group(torso, 0, 0.37, side * 0.26)
  ball(shoulder, cobalt, 0, 0, 0, 0.16, 0.17, 0.16)
  ball(shoulder, blue, 0.012, 0.04, 0, 0.165, 0.148, 0.169)
  ring(shoulder, sky, -0.195, 0.086, 0.235)
  ball(shoulder, joint, 0, -0.303, 0, 0.09, 0.094, 0.09)
  bake(shoulder)
  const elbow = group(shoulder, 0, -0.3)
  if (side === 1) {
    shell(elbow, blue, [
      [-0.55, 0.18],
      [-0.49, 0.214],
      [-0.36, 0.239],
      [-0.15, 0.227],
      [-0.06, 0.184],
      [0, 0.123],
      [0, 0],
    ])
    ring(elbow, cobalt, -0.105, 0.219, 0.023)
    ring(elbow, navy, -0.544, 0.194, 0.061)
    ring(elbow, silver, -0.58, 0.16, 0.026)
    ring(elbow, joint, -0.596, 0.135, 0.022)
    ring(elbow, navy, -0.61, 0.112, 0.014)
    ball(elbow, 0xcf082b, 0, -0.617, 0, 0.087, 0.025, 0.087, true)
    ball(elbow, 0xff8882, 0.021, -0.638, 0.026, 0.025, 0.006, 0.025, true)
  } else {
    shell(elbow, sky, [
      [-0.257, 0.127],
      [-0.202, 0.14],
      [-0.051, 0.107],
      [0, 0.091],
    ])
    ring(elbow, ice, -0.245, 0.141, 0.068)
    ball(elbow, ice, 0, -0.34, 0, 0.128, 0.123, 0.115)
    for (let i = -1; i <= 1; i++) ball(elbow, ice, 0.097, -0.352, i * 0.066, 0.062, 0.081, 0.05)
    ball(elbow, ice, 0.085, -0.305, 0.092, 0.073, 0.054, 0.059)
  }
  bake(elbow)
  return { shoulder, elbow }
}

export function pilot(scene) {
  const root = group(scene),
    torso = group(root)
  ball(torso, cobalt, 0, 0.015, 0, 0.179, 0.143, 0.224)
  shell(torso, sky, [
    [0.042, 0.165],
    [0.114, 0.147],
    [0.276, 0.177],
  ]).scale.z = 1.17
  ball(torso, cobalt, 0, 0.329, 0, 0.207, 0.197, 0.292)
  ball(torso, blue, 0.057, 0.373, 0, 0.199, 0.142, 0.267)
  ring(torso, navy, 0.506, 0.139, 0.079)
  bake(torso)
  const head = helmet(torso)
  const legs = [leg(root, -1), leg(root, 1)]
  const gun = arm(torso, 1),
    fist = arm(torso, -1)
  return (p, t, running) => {
    root.position.set(p.x, p.y, 0)
    root.scale.x = p.dir
    root.rotation.y = -0.34 * p.dir
    root.visible = !(p.immune && Math.floor(t * 14) % 2)
    const dash = !!p.dash,
      air = !p.ground,
      run = running && !air && !dash
    const stride = Math.sin(p.run),
      breathe = 0.014 * Math.sin(t * 4)
    const height = dash ? 0.57 : run ? 0.746 + 0.061 * Math.cos(2 * p.run) : 0.79
    torso.position.y = height + (run || dash ? 0 : breathe)
    torso.rotation.z = dash ? -0.96 : run ? -0.35 : air ? -0.21 : -0.103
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
            ? 0.434 * reach
            : -side * 0.274
      const lift = run ? Math.max(0, side * Math.cos(p.run)) * 0.3 : 0
      const y = air && !dash ? (side > 0 ? 0.48 : 0.24) : height - 0.14 - lift
      const bend = Math.acos(Math.min(1, Math.hypot(x, y) / 0.709))
      hip.rotation.z = Math.atan2(x, y) + bend
      knee.rotation.z = -2 * bend
      foot.rotation.z = bend - Math.atan2(x, y) + (air ? -0.38 : -lift * 1.9)
    }
    const lean = torso.rotation.z
    gun.shoulder.rotation.y = p.shot ? 0 : -0.24
    const gunAngle = p.shot ? 1.04 : dash ? -0.82 : air ? 0.32 : run ? -0.15 - 0.64 * stride : -0.25
    gun.shoulder.rotation.z = gunAngle - lean
    gun.elbow.rotation.z = p.shot
      ? 0.54 + Math.max(0, p.shot - 0.08) * 1.2
      : dash
        ? 0.34
        : run
          ? 1.09
          : 1.48 + breathe
    fist.shoulder.rotation.z = (dash ? -1.3 : run ? 0.95 * stride : air ? -0.92 : 0.32) - lean
    fist.elbow.rotation.z = dash ? 0.65 : run ? 1.19 : 1.45
  }
}
