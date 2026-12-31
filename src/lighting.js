import * as T from 'three'

// A compact HDR reflection environment. The bright horizon, sun and breaks in
// the cloud cover stay fixed in world space as the armour changes orientation.
function reflections() {
  const w = 256,
    h = 128,
    pixels = new Float32Array(w * h * 4)
  for (let j = 0; j < h; j++) {
    const y = Math.sin((j / h - 0.5) * Math.PI)
    for (let i = 0; i < w; i++) {
      const a = (i / w - 0.5) * Math.PI * 2
      const sunset = Math.max(0, Math.cos(a + 1.15)) ** 16
      const band = Math.exp(-Math.abs(y - 0.14) * 8)
      const light = sunset * band
      const clouds = y > 0.35 ? Math.max(0, Math.sin(a * 6 + 2 * y)) ** 12 : 0
      const sky = y < 0 ? 0.045 : 0.28
      pixels.set(
        [
          sky * 0.6 + band + light * 6 + clouds,
          sky + band * 0.9 + light * 3 + clouds,
          sky * 1.7 + band * 0.85 + light * 1.2 + clouds,
          1,
        ],
        4 * (j * w + i),
      )
    }
  }
  const tex = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.FloatType)
  tex.mapping = T.EquirectangularReflectionMapping
  tex.needsUpdate = true
  return tex
}

export function lighting(scene, renderer) {
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.07
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  scene.environment = reflections()
  scene.environmentIntensity = 0.78
  scene.fog = new T.Fog(0xad947c, 23, 83)
  scene.add(new T.HemisphereLight(0xb5d9ff, 0x8793a2, 0.87))
  const sun = new T.DirectionalLight(0xffd49e, 4.8)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 5, bottom: -5, near: 0.5, far: 42 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.014
  sun.shadow.bias = -0.00025
  scene.add(sun, sun.target)
  const fill = new T.DirectionalLight(0xddeaff, 1.6)
  fill.position.set(-4, 8, 6)
  scene.add(fill)
  const track = (x) => {
    sun.position.set(x + 7, 9, -13)
    sun.target.position.x = x
  }
  track(0)
  return track
}

// Tileable variation in paint and roughness. Generated once, shared across meshes.
let grain
export function brushedFinish() {
  if (!grain) {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const g = c.getContext('2d')
    let seed = 128
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    g.fillStyle = '#ddd'
    g.fillRect(0, 0, 512, 512)
    for (let size = 64; size >= 1; size /= 2) {
      const tile = document.createElement('canvas')
      tile.width = tile.height = 512 / size
      const ctx = tile.getContext('2d')
      const data = ctx.createImageData(tile.width, tile.height)
      for (let i = 0; i < data.data.length; i += 4) {
        const v = rand() * 255
        data.data.set([v, v, v, 255], i)
      }
      ctx.putImageData(data, 0, 0)
      g.globalAlpha = size === 1 ? 0.34 : 0.115
      g.drawImage(tile, 0, 0, 512, 512)
    }
    g.globalAlpha = 0.45
    for (let i = 0; i < 630; i++) {
      const x = rand() * 512,
        y = rand() * 512
      g.beginPath()
      g.strokeStyle = rand() < 0.47 ? '#333' : '#fff'
      g.moveTo(x, y)
      g.lineTo(x + rand() ** 4 * 50, y + rand() * 5)
      g.lineWidth = 0.2 + rand() * 0.62
      g.stroke()
    }
    // Long machining marks and uneven deposits along the panel seams.
    for (let i = 0; i < 1800; i++) {
      g.globalAlpha = 0.04 + rand() * 0.15
      g.fillStyle = rand() < 0.43 ? '#272019' : '#fff'
      g.fillRect(rand() * 512, rand() * 512, rand() * 145, 0.3 + rand())
    }
    for (let i = 0; i < 370; i++) {
      g.globalAlpha = rand() * 0.39
      g.fillStyle = rand() < 0.7 ? '#3c322b' : '#fff'
      const y = rand() ** 4 * 144
      g.fillRect(rand() * 512, rand() < 0.5 ? y : 512 - y, rand() * 16, rand() * 4)
    }
    grain = new T.CanvasTexture(c)
    grain.wrapS = grain.wrapT = T.RepeatWrapping
  }
  return grain
}
export function alloy(roughness, metalness, scale) {
  brushedFinish()
  return new T.MeshStandardMaterial({
    vertexColors: true,
    metalness,
    roughness,
    roughnessMap: grain,
    map: grain,
    bumpMap: grain,
    bumpScale: scale,
  })
}
