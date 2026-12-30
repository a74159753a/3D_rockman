import * as T from 'three'

// The image only covers the far mountains. Rotors, towers and the deck are 3D.
export function sky(scene, camera) {
  const texture = new T.TextureLoader().load('/alpine.jpg', fit)
  texture.colorSpace = T.SRGBColorSpace
  scene.background = texture
  function fit() {
    if (!texture.image) return
    const aspect = texture.image.width / texture.image.height
    texture.repeat.set(Math.min(camera.aspect / aspect, 1), Math.min(aspect / camera.aspect, 1))
    texture.offset.set((1 - texture.repeat.x) * 0.63, (1 - texture.repeat.y) * 0.5)
  }
  return fit
}
