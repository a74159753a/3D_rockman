import * as T from 'three'

// The atlas is frontal. Wrap cheeks around the jaw, then sculpt the features
// along the forward axis so the profile reads in side view as well.
export function face(parent, kind) {
  const map = new T.TextureLoader().load('/faces.jpg')
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const pos = [],
    uv = [],
    idx = []
  const n = 48
  for (let j = 0; j <= n; j++) {
    const v = j / n
    const width = 0.146 * Math.sqrt(Math.max(0.04, 1 - Math.pow(Math.max(0, 1 - v * 1.8), 2)))
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1
      const feature = (y, w, h) => Math.exp(-((v - y) ** 2 / h ** 2 + (u * u) / w ** 2))
      const nose = 0.047 * feature(0.4, 0.155, 0.092) + 0.022 * feature(0.54, 0.12, 0.19)
      const mouth = 0.018 * feature(0.205, 0.38, 0.076)
      const brow = 0.016 * feature(0.738, 0.78, 0.065)
      const jaw = 0.011 * feature(0.08, 0.38, 0.077)
      const x = 0.034 + 0.139 * Math.sqrt(1 - u * u) * (0.94 + 0.06 * Math.sin(Math.PI * v))
      pos.push(x + nose + mouth + brow + jaw, v * 0.315 - 0.17, -width * u)
      uv.push((kind + 0.5 + u * (width / 0.146) * 0.444) / 3, 0.012 + v * 0.982)
      const k = j * (n + 1) + i
      if (j && i) idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const skin = new T.MeshStandardMaterial({
    map,
    roughness: 0.79,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.32,
  })
  parent.add(new T.Mesh(geo, skin))
}
