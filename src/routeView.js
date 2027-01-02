import * as T from 'three'
import { alloy } from './lighting.js'
import { group, box, bake } from './models.js'
import { flare } from './effects.js'
import { origin, relayIndex } from './exploration.js'

function ring(parent, x, y) {
  const gate = group(parent, x, y + 1.37, -0.72)
  for (const [radius, thickness, color] of [
    [1.34, 0.09, 0x203347],
    [1.2, 0.035, 0x87ffff],
    [1.48, 0.028, 0x47e4ff],
  ]) {
    const arc = new T.Mesh(
      new T.TorusGeometry(radius, thickness, 8, 56),
      new T.MeshBasicMaterial({ color }),
    )
    gate.add(arc)
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    box(
      gate,
      i % 4 ? 0x21859b : 0xffffff,
      1.37 * Math.cos(a),
      1.37 * Math.sin(a),
      0.14,
      0.17,
      0.06,
      0.06,
      true,
    ).rotation.z = a
  }
  bake(gate)
  flare(gate, 0, 0, 0, 4.3, 0x00cfff, 0.4)
  return gate
}
function makeRoom(scene, route, tint) {
  const wall = group(scene, origin, 0, -4)
  for (let i = -3; i < 13; i++) {
    const x = i * 4
    box(wall, 0x162639, x, 1, 0, 0.54, 22, 0.7)
    box(wall, 0x4b6174, x, 1, 0.39, 0.3, 22, 0.18)
    box(wall, tint, x, 2, 0.52, 0.055, 5, 0.1, true)
    for (const side of [-1, 1]) {
      box(wall, 0x132433, x + 2, 2 + side * 7.6, -0.5, 4, 9, 0.9)
      box(wall, 0x314a5c, x + 2, 2 + side * 3, 0.24, 4.05, 0.42, 0.6)
      box(wall, tint, x + 2, 2 + side * 3, 0.56, 3.2, 0.048, 0.08, true)
      box(wall, 0x263648, x + 1, 2 + side * 2, 0.32, 2.8, 0.32, 0.4).rotation.z = side * 0.8
    }
  }
  for (const y of [-1.5, 5.7]) {
    for (let j = 0; j < 3; j++) box(wall, 0x516876, 17, y + j * 0.19, 0.35, 60, 0.115, 0.18)
  }
  bake(wall, alloy(0.61, 0.36, 0.001))
  const glass = new T.Mesh(
    new T.PlaneGeometry(65, 15),
    new T.MeshBasicMaterial({ color: 0x08182c, transparent: true, opacity: 0.42, depthWrite: false }),
  )
  glass.position.set(17, 2, -0.5)
  wall.add(glass)
  const lifts = route.platforms.map(([a, b], i) => {
    const o = group(scene)
    const w = b - a
    box(o, 0x172a3f, 0, -0.37, 0, w, 0.72, 2.48)
    box(o, 0x778794, 0, -0.04, 0, w, 0.08, 2.55)
    box(o, i % 2 ? 0xfbbe46 : tint, 0, -0.22, 1.26, w - 0.14, 0.082, 0.08, true)
    for (let x = 0.32; x < w - 0.2; x += 0.34)
      box(o, 0x445365, x - w / 2, -0.5, 1.25, 0.16, 0.28, 0.06).rotation.z = -0.4
    if (!(i % 2)) box(o, 0x273646, 0, -3, 0, w - 0.7, 4.7, 1.7)
    for (let x = -w / 2 + 0.15; x < w / 2; x += 0.68) {
      box(o, 0x293849, x, 0.012, 0, 0.025, 0.01, 2.42)
      box(o, 0x536880, x, 0.016, 1.05, 0.42, 0.012, 0.1)
      box(o, 0xc3edff, x, 0.02, -1.08, 0.35, 0.012, 0.035, true)
    }
    for (const s of [-1, 1]) {
      box(o, 0x26364b, 0, -0.63, s * 1.17, w, 0.13, 0.2)
      box(o, 0xffbb48, s * (w / 2 - 0.12), 0.018, 0, 0.075, 0.028, 2.36, true)
    }
    bake(o, alloy(0.57, 0.38, 0.002))
    if (i % 2)
      for (const d of [-1, 1]) {
        box(o, 0x536a7c, d * 1.3, -0.81, 0, 0.72, 0.25, 1.6)
        box(o, 0x92ffff, d * 1.3, -0.97, 0, 0.5, 0.08, 1.4, true)
        flare(o, d * 1.3, -1.05, 0.6, 1.85, 0x42dcff)
      }
    return o
  })
  ring(lifts[0], 0, 0)
  box(lifts[2], 0x243348, 0, 0.8, -0.85, 1.38, 1.6, 0.64)
  box(lifts[2], tint, 0, 1.22, -0.51, 1.18, 0.56, 0.04, true)
  const barrier = group(lifts[2], 2.5, 0, 0)
  for (const z of [-0.9, 0, 0.9]) box(barrier, 0xff4532, 0, 3, z, 0.06, 6, 0.06, true)
  const chip = group(lifts[4], 0, 1, 0)
  box(chip, 0xffb13a, 0, 0, 0, 0.83, 0.83, 0.28, true).rotation.z = Math.PI / 4
  box(chip, 0xfffdea, 0, 0, 0, 0.55, 0.55, 0.31, true).rotation.z = Math.PI / 4
  flare(chip, 0, 0, 0, 3, 0xffc244, 0.8)
  return (r) => {
    barrier.visible = !r.online
    chip.position.y = 1.45 + 0.22 * Math.sin(3 * r.clock)
    chip.rotation.y = r.clock * 2
    r.platforms.forEach(([a, b, h], i) => lifts[i].position.set((a + b) / 2, h, 0))
  }
}
export function routeView(scene, game, color) {
  const [a, b, h] = game.platforms[relayIndex]
  const gate = ring(scene, (a + b) / 2, h)
  const shutters = game.locks.map(({ x, y }) => {
    const root = group(scene, x, y, 0)
    const frame = group(root)
    for (const sign of [-1, 1]) {
      box(frame, 0x172334, 0, 3.7, sign * 1.18, 0.48, 7.4, 0.36)
      for (let j = 0; j < 14; j++)
        box(frame, j % 2 ? 0x435265 : 0xc88032, 0, j * 0.54 + 0.14, sign * 1.18, 0.51, 0.24, 0.41)
    }
    const terminal = group(root)
    box(terminal, 0x192a3b, -1.77, 0.75, -0.93, 0.77, 1.5, 0.38)
    box(terminal, color, -1.77, 1.2, -0.71, 0.62, 0.32, 0.08, true)
    bake(terminal)
    bake(frame, alloy(0.68, 0.43, 0.002))
    const beam = group(root)
    for (let j = 0; j < 22; j++) box(beam, 0xff6339, 0, 0.16 + j * 0.34, 0, 0.093, 0.079, 2.28, true)
    box(beam, 0xffcb61, 0, 3.7, 1.4, 0.083, 7.4, 0.045, true)
    bake(beam)
    const clear = box(root, 0x67ffe1, 0, 0.035, 0, 0.6, 0.07, 2.8, true)
    return (open) => {
      frame.visible = beam.visible = !open
      clear.visible = open
    }
  })
  let room
  return (r, t, locks) => {
    shutters.forEach((draw, i) => draw(locks[i].open))
    gate.visible = !r.cleared
    gate.rotation.z = t * 0.5
    if (!r.active) return
    room ??= makeRoom(scene, r, color)
    room(r)
  }
}

export function drawRoute(ctx, g, t, tint, rect, glow, deck) {
  const r = g.route
  function portal(x, h) {
    ctx.save()
    ctx.translate(x, -h - 1.35)
    ctx.rotate(t * 0.45)
    ctx.fillStyle = '#05273c99'
    ctx.beginPath()
    ctx.arc(0, 0, 1.36, 0, Math.PI * 2)
    ctx.fill()
    for (const [radius, width, color] of [
      [1.35, 0.18, '#183453'],
      [1.44, 0.035, '#65edff'],
      [1.24, 0.035, '#9cffff'],
    ]) {
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, 2 * Math.PI)
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke()
    }
    for (let i = 0; i < 16; i++) {
      ctx.rotate(Math.PI / 8)
      rect(1.28, -0.03, 0.16, 0.06, i % 4 ? '#21859b' : 'white')
    }
    ctx.restore()
  }
  if (!r.active) {
    const [a, b, h] = g.platforms[relayIndex]
    for (const { x, y, open } of g.locks) {
      rect(x - 2.16, -y - 1.5, 0.77, 1.5, '#192a3b')
      rect(x - 2.08, -y - 1.36, 0.62, 0.32, tint)
      if (open) {
        rect(x - 0.42, -y - 0.09, 0.84, 0.09, '#67ffe1')
        continue
      }
      rect(x - 0.24, -y - 7.4, 0.48, 7.4, '#172334')
      const lamp = '#ff6839'
      for (let j = 0; j < 14; j++)
        rect(x - 0.25, -y - 0.25 - j * 0.54, 0.51, 0.24, j % 2 ? '#435265' : '#c88032')
      rect(x - 0.06, -y - 7.4, 0.12, 7.4, lamp)
      for (let j = 0; j < 14; j++) glow(x, -y - 0.18 - j * 0.54, 0.44, lamp)
    }
    if (!r.cleared) portal((a + b) / 2, h)
    return
  }
  rect(origin - 20, -20, 80, 40, '#03122699')
  for (let x = origin - 16; x < origin + 50; x += 4) {
    rect(x - 0.2, -13, 0.4, 26, '#1e3249')
    rect(x, -7, 0.05, 9, tint)
    for (const y of [-5, 1]) {
      rect(x, y, 4, 0.38, '#23384c')
      rect(x + 0.32, y + 0.18, 3.36, 0.04, tint)
    }
  }
  for (const [i, [a, b, h]] of r.platforms.entries()) {
    const x = (a + b) / 2
    deck(a, b - a, -h, 1)
    if (i % 2) {
      rect(a + 0.05, -h + 0.16, b - a - 0.1, 0.12, '#ffbf4a')
      for (const d of [-1, 1]) glow(x + d * 1.2, -h + 1.65, 0.57, '#36eafe')
    }
    if (i === 0) portal(x, h)
    if (i === 2) {
      rect(x - 0.72, -h - 1.7, 1.44, 1.7, '#15273d')
      rect(x - 0.59, -h - 1.54, 1.18, 0.58, r.online ? '#64ffba' : tint)
      if (!r.online) for (const u of [-0.13, 0.13]) rect(b + u, -h - 6, 0.06, 6, '#ff5334')
    }
    if (i === 4) {
      ctx.save()
      ctx.translate(x, -1.45 - 0.22 * Math.sin(3 * r.clock))
      glow(0, 0, 1.5, '#ffb835')
      ctx.rotate(Math.PI / 4)
      rect(-0.44, -0.44, 0.88, 0.88, '#ffad1e')
      rect(-0.3, -0.3, 0.6, 0.6, '#ffffce')
      ctx.restore()
    }
  }
}
