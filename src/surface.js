import * as T from 'three'
import { brushedFinish } from './lighting.js'

// The non-textured Blender parts have no painted UV islands. Project the
// machining grain in bind space so it follows the armour through every pose.
const surfaces = {
  'Ceramic enamel': [0.53, 0.58],
  'Carbon armour': [0.52, 0.67],
  'Machined edge': [0.91, 0.39],
  Titanium: [0.87, 0.47],
  'Black oxide': [0.73, 0.57],
  Porcelain: [0.27, 0.55],
  Scarlet: [0.46, 0.42],
}
export function finishMesh(mesh) {
  const m = mesh.material
  if (m.name === 'Face' || m.name === 'Skin') {
    m.roughness = 0.69
    m.envMapIntensity = 0.63
    if (m.map) m.map.anisotropy = 4
    return
  }
  if (m.name.startsWith('Finish /')) {
    m.metalness = 0.48
    m.roughness = 0.38
    m.map.anisotropy = 4
    return
  }
  const parameters = surfaces[m.name]
  if (!parameters) return
  const geo = mesh.geometry,
    pos = geo.attributes.position
  const uv = new T.BufferAttribute(new Float32Array(pos.count * 2), 2)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    uv.setXY(i, (x + 0.71 * z) * 3.1, (y - 0.39 * z + 0.17 * x) * 3.1)
  }
  geo.setAttribute('uv', uv)
  m.metalness = parameters[0]
  m.roughness = parameters[1]
  m.roughnessMap = m.bumpMap = brushedFinish()
  m.bumpScale = 0.00032
}

// The face atlas shares the drawing-space landmarks in build.py. Displace
// only the front lower jaw. The outer ring stays welded to the skull.
export function jawMotion(face, kind) {
  const g = face.geometry
  const { uv, position } = g.attributes
  const jaw = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(uv.getX(i) * 3 - kind - 0.5) * 90
    const y = 59 + 85 * uv.getY(i)
    const lower = T.MathUtils.smoothstep(y, 120, 126)
    const front = 1 - T.MathUtils.smoothstep(x, 9, 31)
    const weight = lower * front * T.MathUtils.smoothstep(position.getZ(i), 0.025, 0.083)
    jaw.setXYZ(i, 0, -0.0105 * weight, -0.002 * weight)
  }
  g.morphTargetsRelative = true
  g.morphAttributes.position = [jaw]
  face.updateMorphTargets()
  return (opening) => {
    face.morphTargetInfluences[0] = opening
  }
}
