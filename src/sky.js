import * as T from 'three'

export const skies = ['/alpine.jpg', '/sectors.jpg']
// Use a small inset on each of the nine atlas cells to keep adjacent tiles out of view.
export function sky(scene, camera, level, distance) {
  const texture = new T.TextureLoader().load(skies[Number(level > 0)], () => fit())
  texture.colorSpace = T.SRGBColorSpace
  texture.minFilter = T.LinearFilter
  texture.generateMipmaps = false
  scene.background = texture
  function fit(xWorld = 0, yWorld = 2) {
    if (!texture.image) return
    const aspect = texture.image.width / texture.image.height
    const cell = level ? 1 / 3 : 1
    const x = level ? (level - 1) % 3 : 0
    const y = level ? 2 - Math.floor((level - 1) / 3) : 0
    const scroll = Math.min(1, Math.max(0, xWorld) / distance)
    const rise = Math.max(0, Math.min(1, (yWorld - 1) * 0.12))
    const w = 0.94 * Math.min(camera.aspect / aspect, 1) * (level ? 0.98 : 1)
    const h = 0.94 * Math.min(aspect / camera.aspect, 1) * (level ? 0.96 : 1)
    texture.repeat.set(cell * w, cell * h)
    texture.offset.set(
      cell * (x + (1 - w) * 0.5 + 0.06 * (scroll - 0.5)),
      cell * (y + (1 - h) * 0.5 + 0.034 * (rise - 0.5)),
    )
  }
  return fit
}
