// Runtime poses for the three Blender rigs. All distances below are metres.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import ray from '../art/characters/ray.glb?url'
import edge from '../art/characters/edge.glb?url'
import kite from '../art/characters/kite.glb?url'
import { finishMesh, jawMotion } from './surface.js'
import { flare } from './effects.js'
import { comboTime } from './combo.js'
import { cuts } from './weapons.js'

export async function loadRig(kind) {
  // The offline library build embeds the three URLs. Decode only the selected rig.
  const loader = new GLTFLoader()
  const url = [ray, edge, kite][kind]
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error('GLB ' + response.status)
  const bytes = await response.arrayBuffer()
  return loader.parseAsync(bytes, '')
}

const { sin, cos, PI } = Math
const { smoothstep, lerp } = T.MathUtils
const X = new T.Vector3(1, 0, 0),
  Y = new T.Vector3(0, 1, 0)

// Sample the actual blade socket once. The trail is independent of frame
// rate and won't bridge two clips after a pause, a turn or a restart.
function swordTrail(root, weapon, sample) {
  const axis = new T.Vector3(-0.31, -0.78, 0.54)
    .normalize()
    .applyQuaternion(weapon.getWorldQuaternion(new T.Quaternion()).invert())
  const poses = []
  for (let frame = 0; frame <= 104; frame++) {
    sample(frame / 60)
    weapon.updateWorldMatrix(true, false)
    poses.push([0.12, 0.88].map((r) => axis.clone().multiplyScalar(r).applyMatrix4(weapon.matrixWorld)))
  }
  for (let i = 0; i < 7; i++) {
    const point = axis.clone().multiplyScalar(0.15 + i * 0.108)
    flare(weapon, point.x, point.y, point.z, 0.4 - 0.034 * i, 0x05ffb7, 0.67)
  }
  const segments = 12
  const geometry = new T.PlaneGeometry(1, 1, 1, segments)
  const colors = []
  for (let i = 0; i <= segments; i++) {
    for (const edge of [0.07, 1]) {
      const v = (1 - i / segments) ** 1.4 * edge
      colors.push(0.08 * v, 1.5 * v, 0.99 * v)
    }
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const ribbon = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.68,
      vertexColors: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  )
  root.add(ribbon)
  ribbon.frustumCulled = false
  const v = new T.Vector3()
  return (p, time, correction) => {
    const cut = cuts[p.combo - 1]
    ribbon.visible = !!(cut && p.shot && Math.abs(cut.duration * (1 - cut.contact) - p.shot) < 0.084)
    if (!ribbon.visible) return
    const attr = geometry.attributes.position
    for (let j = 0; j <= segments; j++) {
      const frame = Math.min(104, Math.max(0, time * 60 - (4.8 * j) / segments))
      const i = Math.min(103, Math.floor(frame))
      for (let end = 0; end < 2; end++) {
        v.lerpVectors(poses[i][end], poses[i + 1][end], frame - i)
        v.applyMatrix4(correction)
        attr.setXYZ(j * 2 + end, v.x, v.y, v.z)
      }
    }
    attr.needsUpdate = true
  }
}

export function riggedPilot(scene, kind, glb) {
  const root = glb.scene
  const bones = {}
  const armor = new Map()
  root.updateMatrixWorld()
  let jaw
  root.traverse((o) => {
    if (o.isSkinnedMesh) {
      finishMesh(o)
      if (o.material.name === 'Face') jaw = jawMotion(o, kind)
      o.frustumCulled = false
      o.castShadow = true
      o.receiveShadow = true
      if (!o.material.emissive.getHex()) armor.set(o.material, o.material.emissive.clone())
    }
    if (o.isBone) {
      const basis = o.getWorldQuaternion(new T.Quaternion())
      bones[o.name] = { node: o, rest: o.quaternion.clone(), basis, inv: basis.clone().invert() }
    }
  })
  const pelvis = bones.pelvis.node
  const origin = pelvis.position.clone()
  // Sample bone tracks directly so gait adjustments never feed back into
  // the next evaluation, even while holding a pose or scrubbing backwards.
  const clip = glb.animations.find((c) => c.name === (kind === 1 ? 'FiveCuts' : 'Idle'))
  const tracks = clip.tracks.flatMap((track) => {
    const [name, property] = track.name.split('.')
    if (!bones[name] || (property !== 'quaternion' && property !== 'position')) return []
    const target = bones[name].node[property]
    const values = track.createInterpolant()
    return [(time) => target.fromArray(values.evaluate(time))]
  })
  const sample = (time) => {
    for (const apply of tracks) apply(time)
  }
  const slash = kind === 1 ? swordTrail(root, bones.weaponR.node, sample) : null
  const correction = new T.Matrix4()
  const height = new T.Vector3()
  const glow = kind === 0 ? flare(bones.barrel.node, 0, 0.16, 0, 1, 0x00eaff) : null
  const jets =
    kind === 2 ? ['R', 'L'].map((s) => flare(bones['jet' + s].node, 0, 0.07, 0, 0.4, 0xff6032)) : null

  scene.add(root)
  root.scale.setScalar(1.04)
  const delta = new T.Quaternion(),
    anim = new T.Quaternion()
  // Apply a pitch in bind space, then blend the authored clip on top.
  function pitch(name, radians, weight) {
    const b = bones[name]
    anim.copy(b.node.quaternion)
    delta.setFromAxisAngle(X, radians)
    b.node.quaternion.copy(b.rest).multiply(b.inv).multiply(delta).multiply(b.basis).slerp(anim, weight)
  }
  let moving = 0,
    airborne = 0,
    slide = 0,
    raised = 0,
    sight = 0,
    landing = 0,
    lastVy = 0,
    wasAir = false,
    kick = 0,
    lastShot = 0,
    lastTime
  const turn = new T.Quaternion()
  function yaw(name, angle) {
    const b = bones[name]
    delta.setFromAxisAngle(Y, angle)
    b.node.quaternion.multiply(turn.copy(b.inv).multiply(delta).multiply(b.basis))
  }
  return (p, t, running, shot) => {
    const dt = Math.min(0.1, t - (lastTime ?? t))
    lastTime = t
    const portrait = shot?.angle === 'close'
    const speech = portrait ? shot.opening || 0 : 0
    jaw?.(speech)
    // Landing compression and recoil are visual only. Their springs
    // never change the hitbox or authored contact time.
    landing *= Math.exp(-dt * 16)
    if (wasAir && p.ground && !shot) landing = Math.min(1, Math.max(0, -lastVy / 12))
    lastVy = p.vy
    wasAir = !p.ground
    kick *= Math.exp(-dt * 19)
    if (kind !== 1 && p.shot > lastShot) kick = kind === 2 ? 0.32 : p.shot > 0.15 ? 1 : 0.5
    lastShot = p.shot
    if (shot) landing = kick = 0
    const blend = (v, on, speed) => lerp(v, Number(!!on), 1 - Math.exp(-dt * speed))
    moving = blend(moving, running && p.ground && !p.dash, 24)
    airborne = blend(airborne, !p.ground && !p.dash, 26)
    slide = blend(slide, p.dash, 36)
    raised = blend(raised, p.shot || p.charge, p.shot ? 65 : 21)
    sight = lerp(sight, kind === 2 && p.shot ? p.aim : 0, 1 - Math.exp(-dt * 18))
    root.position.set(p.x, p.y, 0)
    root.rotation.y = (portrait ? 1.13 : 1.35) * p.dir
    for (const [m, base] of armor) {
      m.emissive.copy(base)
      if (p.immune && !shot) m.emissive.setRGB(0.08, 0.32, 0.6 + 0.35 * cos(t * 27))
    }

    const attack = kind === 1 && p.combo
    const time = attack ? comboTime(p.combo, p.shot) : 0
    sample(kind === 1 ? time : t % clip.duration)
    // Transform the baked arc into the current gait's hip frame.
    if (slash) {
      pelvis.updateMatrix()
      correction.copy(pelvis.matrix).invert()
    }
    let cut = attack ? (p.shot ? 1 : smoothstep(p.chain, 0.01, 0.24)) : 0
    if (p.combo === 1) cut *= smoothstep(time, 1 / 60, 4 / 60)
    if (p.combo === 5) cut *= smoothstep(p.shot, 0, 0.11)
    const legs = cut * (1 - Math.max(moving, airborne, slide))
    const wave = sin(p.run)
    const lower =
      0.115 * landing + slide * 0.3 + moving * (0.13 - 0.04 * cos(2 * p.run)) + airborne * 0.07
    const lift = 0.007 * sin(3.8 * t) - 0.06 * raised * Number(kind !== 1)
    pelvis.position.lerp(height.set(0, origin.y - lower + lift, 0), 1 - legs)
    // Keep the authored hip turn in a planted strike. While running,
    // preserve forward movement and let the gait carry the lower body.
    pitch('pelvis', 0, legs)
    const lean = 0.09 + 0.33 * moving + 0.78 * slide + 0.16 * airborne
    const breath = sin(t * 3.3 + kind)
    const torso = lean - 0.26 * sight - kick * 0.17 + landing * 0.19 + 0.019 * breath
    pitch('spine', torso * 0.62, cut)
    pitch('chest', torso * 0.38, cut)
    pitch('neck', -lean * 0.42, cut)
    pitch('head', -lean * 0.48 - 0.27 * sight + 0.026 * speech - 0.017 * breath, cut)
    const twist = (1 - cut) * (0.115 * moving * wave + (kind === 2 ? p.hand : 1) * kick * 0.14)
    yaw('chest', twist)
    yaw('head', -twist * 0.72 + (portrait ? -p.dir * (0.165 + 0.08 * sin(t * 1.7)) : 0))
    for (const side of [-1, 1]) {
      const s = side === -1 ? 'R' : 'L'
      const ankle = side * wave * 0.405 * moving + side * (0.43 * slide + 0.34 * airborne)
      const up = Math.max(0, side * cos(p.run)) * 0.26 * moving + airborne * (side === -1 ? 0.28 : 0.12)
      const length = origin.y - 0.17
      const drop = length - lower + lift - up
      const bend = Math.acos(Math.min(1, Math.hypot(ankle, drop) / length))
      const angle = Math.atan2(ankle, drop)
      pitch('thigh' + s, -angle - bend, legs)
      pitch('shin' + s, 2 * bend, legs)
      pitch('foot' + s, angle - bend + 0.55 * airborne + 0.56 * up, legs)

      let upper = 0.13 + 0.75 * side * wave * moving + 0.54 * slide + 0.35 * side * airborne
      let elbow = -0.46 - 0.63 * moving
      if (kind === 1 && side === -1) {
        upper = 0.12 + 0.34 * wave * moving
        elbow = -0.88
      }
      if (kind === 2 || (kind === 0 && side === -1)) {
        const aim = kind === 2 ? sight : 0
        const recoil = kind === 2 ? (p.hand === -side ? p.shot : 0) : Math.max(0, p.shot - 0.08)
        upper = lerp(upper, -0.49 - aim * 0.75 - 0.45 * slide + kick * 0.17, raised)
        elbow = lerp(elbow, -PI / 2 - aim - upper - recoil * 1.4, raised)
      }
      pitch('upper_arm' + s, upper - torso, cut)
      pitch('forearm' + s, elbow, cut)
      pitch('hand' + s, 0, cut)
    }
    if (slash) {
      pitch('weaponR', 0, cut)
      pelvis.updateMatrix()
      slash(p, time, correction.premultiply(pelvis.matrix))
    }
    if (glow) {
      glow.visible = p.charge > 0.12
      glow.scale.setScalar(p.charge * 1.6 + 0.1 * cos(t * 39))
    }
    if (jets) for (const jet of jets) jet.visible = !p.ground && !p.dash && p.vy === 0
  }
}
