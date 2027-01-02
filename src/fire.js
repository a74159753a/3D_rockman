import * as T from 'three'

// Seamless animated jets, sampled identically by the floor vents and engine nozzles.
const frames = []
export function plume(frame = 0) {
  if (frames[frame]) return frames[frame]
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 160
  const ctx = canvas.getContext('2d'),
    data = ctx.createImageData(96, 160)
  const phase = (frame * Math.PI) / 6
  for (let j = 0; j < 160; j++) {
    const h = 1 - j / 160
    for (let i = 0; i < 96; i++) {
      const u = i / 48 - 1
      const x = u + 0.16 * h * Math.sin(10 * h - phase) + 0.07 * Math.sin(19 * h - phase * 2)
      const swirl =
        Math.sin(x * 18 + h * 12 - phase * 2) +
        0.52 * Math.cos(x * 28 - h * 28 + phase * 3) +
        0.31 * Math.sin(54 * x + h * 58 - phase * 5)
      const heat = (1 - h * 0.87 - Math.abs(x) * 1.48 + 0.154 * swirl) * 1.37
      const o = (j * 96 + i) * 4
      data.data[o] = 255
      data.data[o + 1] = 25 + 206 * heat
      data.data[o + 2] = Math.max(0, heat - 0.84) * 400
      data.data[o + 3] =
        (heat > 0 ? Math.min(255, heat * 580) : 80 * Math.exp(heat * 5)) * Math.min(1, (1 - h) * 6)
    }
  }
  ctx.putImageData(data, 0, 0)
  frames[frame] = canvas
  return canvas
}
const maps = []
export function flameMap(t) {
  const frame = Math.floor(t * 24) % 12
  if (!maps[frame]) {
    const map = new T.CanvasTexture(plume(frame))
    map.colorSpace = T.SRGBColorSpace
    maps[frame] = map
  }
  return maps[frame]
}
export function jets(root, nozzles) {
  if (!nozzles.length) return
  const material = new T.MeshBasicMaterial({
    map: flameMap(0),
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  })
  for (const [x, y, z, h, a] of nozzles) {
    const jet = new T.Mesh(new T.PlaneGeometry(h * 0.91, h), material)
    jet.position.set(x, y, z)
    jet.rotation.z = a
    root.add(jet)
  }
  return (t) => {
    material.map = flameMap(t)
  }
}
