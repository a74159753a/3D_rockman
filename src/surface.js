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
    if (m.name === 'Face') templeFinish(mesh)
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

// A frontal projection runs out of usable skin past the brow. Feather in
// unmarked cheek texels in bind space instead of extending eyebrows around
// the temple. The second sample stays on the same pilot's UV island.
export function templeFinish(mesh) {
  const g = mesh.geometry
  const { position, uv } = g.attributes
  const blend = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const cell = Math.floor(uv.getX(i) * 3)
    const angle = Math.atan2(Math.abs(x), z)
    const mask = T.MathUtils.smoothstep(angle, 0.54, 0.94)
    const u = 0.247 + 0.044 * Math.sin(67 * z + 7 * y)
    const v = 0.515 + 0.045 * Math.sin(58 * y - 7 * z)
    blend.setXYZ(i, (cell + u) / 3, v, mask)
  }
  g.setAttribute('temple', blend)
  mesh.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 temple; varying vec3 vTemple;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTemple=temple;')
    shader.fragmentShader =
      'varying vec3 vTemple;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map,vTemple.xy).rgb * 0.84, vTemple.z);',
      )
  }
}
