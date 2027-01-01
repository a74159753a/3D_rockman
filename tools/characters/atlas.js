import { faceControls, portraitPoses } from '../../src/expression.js'
// Bake the current production meshes for the Canvas 2D renderer. Run from
// the Vite dev server via bake_atlas.py, never on the player's computer.
import * as T from 'three'
import { loadRig, riggedPilot } from '../../src/rig.js'
import { drone, guardian } from '../../src/models.js'
import { stages } from '../../src/campaign.js'
import { cuts } from '../../src/weapons.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export async function bake() {
  const crew = []
  const size = 256
  const sheet = document.createElement('canvas')
  sheet.width = size * 14
  sheet.height = size * 22
  const ctx = sheet.getContext('2d')
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(size, size)
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene()
  scene.environment = new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.05).texture
  scene.environmentIntensity = 0.67
  for (const [x, y, z, c, i] of [
    [-4, 6, 5, 0xc7e7ff, 2.7],
    [3, 4, -4, 0xffdfbf, 4.6],
    [4, 1, 5, 0xfff4db, 1.5],
  ]) {
    const light = new T.DirectionalLight(c, i)
    light.position.set(x, y, z)
    scene.add(light)
  }
  const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 50)
  const group = new T.Group()
  scene.add(group)
  function snap(index, span, y = 0) {
    camera.position.set(0, y, 10)
    camera.zoom = 4 / span
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    ctx.drawImage(renderer.domElement, (index % 14) * size, Math.floor(index / 14) * size)
  }
  for (let unit = 0; unit < 3; unit++) {
    const pose = riggedPilot(group, unit, await loadRig(unit))
    let t = 0
    function hero(index, overrides = {}, run = false) {
      const p = {
        x: 0,
        y: 0,
        ground: true,
        dir: 1,
        aim: 0,
        shot: 0,
        hand: 1,
        run: 0,
        combo: 0,
        vy: 1,
        ...overrides,
      }
      for (let n = 0; n < 4; n++) pose(p, (t += 0.1), run)
      snap(index, 4, 1)
    }
    const k = 18 * unit
    hero(k)
    // Larger three-quarter portraits for the opening camera move.
    renderer.setSize(size * 2, size * 2)
    group.rotation.y = -0.75
    snap(196 + 2 * unit, 2.8, 1)
    // Dedicated upper-body frames. Only the expression changes, never the
    // framing or head scale. Keep the existing 512 px full-body sprites.
    const speak = faceControls(group)
    group.rotation.y = -1.15
    for (const [i, marks] of portraitPoses.entries()) {
      speak(marks)
      snap(224 + 28 * unit + i * 2, 0.91, [1.67, 1.55, 1.62][unit])
    }
    speak()
    // Use the same armoured head for the hangar, workshop and health bar.
    group.rotation.y = -0.93
    renderer.setSize(320, 320)
    camera.position.set(0, [1.757, 1.63, 1.716][unit], 10)
    camera.zoom = 4 / 0.5
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    crew.push(renderer.domElement.toDataURL())
    group.rotation.y = 0
    renderer.setSize(size, size)
    for (let j = 0; j < 12; j++) hero(k + 1 + j, { run: (j * Math.PI) / 6 }, true)
    hero(k + 13, { ground: false })
    hero(k + 14, { dash: 0.1 })
    hero(k + 15, { shot: 0.07 })
    hero(k + 16, { ground: false, vy: 0 })
    hero(k + 17, { shot: 0.07, ground: false })
    if (unit === 1) {
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 12; j++)
          hero(60 + i * 12 + j, { combo: i + 1, shot: cuts[i].duration * (1 - j / 12) })
    } else {
      for (let j = 0; j < 12; j++) hero(162 + unit * 6 + j, { shot: 0.07, run: (j * Math.PI) / 6 }, true)
      if (unit === 2) for (let j = -2; j <= 2; j++) hero(56 + j, { shot: 0.07, aim: (j * Math.PI) / 4 })
    }
    group.clear()
  }
  for (const [level, stage] of stages.entries()) {
    const color = parseInt(stage.color.slice(1), 16)
    for (let kind = 0; kind < 3; kind++) {
      const enemy = drone(group, kind, level, color)
      enemy.rotation.set(0.19, -0.26, 0)
      snap(120 + level * 3 + kind, 3.1)
      group.clear()
    }
    for (let phase = 0; phase < (level === 9 ? 3 : 1); phase++) {
      const update = guardian(group, level, color, phase)
      update({ active: true, phase, hp: 10, x: 0, y: 0, h: -2, delay: 1 }, 0.43, -1)
      snap(150 + level + phase, 5.3)
      group.clear()
    }
  }
  return { sheet: sheet.toDataURL('image/webp', 0.94), crew }
}
