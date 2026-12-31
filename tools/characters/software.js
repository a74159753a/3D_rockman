// CPU fallback for the studio's opaque, indexed, skinned GLBs. Use the same
// scene, camera and animation mixer as the WebGL inspector.
import { Matrix4, Vector3 } from 'three'

const textures = new WeakMap()
function pixels(map) {
  if (!map) return null
  if (!textures.has(map)) {
    const { width, height } = map.image
    const source = document.createElement('canvas')
    source.width = width
    source.height = height
    const ctx = source.getContext('2d')
    ctx.drawImage(map.image, 0, 0)
    textures.set(map, ctx.getImageData(0, 0, width, height))
  }
  return textures.get(map)
}

// Project a deformed mesh. Keep reciprocal depth for the depth test and
// perspective-correct UV interpolation. Normals are lit in camera space.
const stride = 6
function project(mesh, camera, width, height, out) {
  const { position, normal, uv, skinIndex, skinWeight } = mesh.geometry.attributes
  const view = new Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld)
  const proj = new Matrix4().multiplyMatrices(camera.projectionMatrix, view)
  const transforms = mesh.skeleton.bones.map((bone, i) =>
    new Matrix4()
      .multiplyMatrices(mesh.bindMatrixInverse, bone.matrixWorld)
      .multiply(mesh.skeleton.boneInverses[i])
      .multiply(mesh.bindMatrix),
  )
  const p = new Vector3(),
    n = new Vector3(),
    a = new Vector3(),
    b = new Vector3()
  const tmp = new Vector3()
  const luminous = mesh.material.emissiveIntensity > 0 && mesh.material.emissive.getHex() !== 0
  for (let i = 0; i < position.count; i++) {
    a.fromBufferAttribute(position, i)
    b.fromBufferAttribute(normal, i)
    if (mesh.morphTargetInfluences) {
      const morph = mesh.geometry.morphAttributes
      for (let j = 0; j < mesh.morphTargetInfluences.length; j++) {
        const amount = mesh.morphTargetInfluences[j]
        if (!amount) continue
        a.addScaledVector(tmp.fromBufferAttribute(morph.position[j], i), amount)
        b.addScaledVector(tmp.fromBufferAttribute(morph.normal[j], i), amount)
      }
    }
    p.set(0, 0, 0)
    n.set(0, 0, 0)
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.getComponent(i, j)
      if (!w) continue
      const m = transforms[skinIndex.getComponent(i, j)]
      p.addScaledVector(tmp.copy(a).applyMatrix4(m), w)
      n.addScaledVector(tmp.copy(b).transformDirection(m), w)
    }
    n.transformDirection(view)
    const z = -tmp.copy(p).applyMatrix4(view).z
    p.applyMatrix4(proj)
    const k = stride * i
    out[k] = (1 + p.x) * width * 0.5
    out[k + 1] = (1 - p.y) * height * 0.5
    out[k + 2] = 1 / z
    out[k + 3] = uv.getX(i) / z
    out[k + 4] = uv.getY(i) / z
    const diffuse = Math.max(0, 0.66 * n.y - 0.42 * n.x + 0.62 * n.z)
    const rim = Math.pow(1 - Math.abs(n.z), 3)
    out[k + 5] = luminous ? 1.55 : 0.59 + 0.57 * diffuse + 0.38 * rim
  }
}

function drawTriangles(mesh, verts, frame, depth) {
  const { width, height, data } = frame
  const indices = mesh.geometry.index.array
  const texture = pixels(mesh.material.map)
  const temple = mesh.geometry.attributes.temple
  const { r, g, b } = mesh.material.color.clone().convertLinearToSRGB()
  for (let i = 0; i < indices.length; i += 3) {
    const A = indices[i] * stride,
      B = indices[i + 1] * stride,
      C = indices[i + 2] * stride
    const ax = verts[A],
      ay = verts[A + 1],
      bx = verts[B],
      by = verts[B + 1],
      cx = verts[C],
      cy = verts[C + 1]
    const az = verts[A + 2],
      bz = verts[B + 2],
      cz = verts[C + 2]
    const area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if (area >= -1e-5 || az <= 0 || bz <= 0 || cz <= 0) continue
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)))
    const x1 = Math.min(width - 1, Math.ceil(Math.max(ax, bx, cx)))
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)))
    const y1 = Math.min(height - 1, Math.ceil(Math.max(ay, by, cy)))
    const da = (by - cy) / area,
      db = (cy - ay) / area
    for (let y = y0; y <= y1; y++) {
      let wa = (x0 + 0.5 - cx) * da + ((cx - bx) * (y + 0.5 - cy)) / area
      let wb = (x0 + 0.5 - cx) * db + ((ax - cx) * (y + 0.5 - cy)) / area
      for (let x = x0; x <= x1; x++, wa += da, wb += db) {
        const wc = 1 - wa - wb
        if (wa < 0 || wb < 0 || wc < 0) continue
        const z = wa * az + wb * bz + wc * cz
        const cell = y * width + x
        if (z <= depth[cell]) continue
        depth[cell] = z
        const lit = wa * verts[A + 5] + wb * verts[B + 5] + wc * verts[C + 5]
        const dst = cell * 4
        if (texture) {
          const u = (wa * verts[A + 3] + wb * verts[B + 3] + wc * verts[C + 3]) / z
          const v = (wa * verts[A + 4] + wb * verts[B + 4] + wc * verts[C + 4]) / z
          const offset =
            4 * (Math.floor(v * texture.height) * texture.width + Math.floor(u * texture.width))
          if (temple) {
            const sample = (c) =>
              wa * temple.getComponent(indices[i], c) +
              wb * temple.getComponent(indices[i + 1], c) +
              wc * temple.getComponent(indices[i + 2], c)
            const side =
              4 *
              (Math.floor(sample(1) * texture.height) * texture.width +
                Math.floor(sample(0) * texture.width))
            const mix = sample(2)
            for (let channel = 0; channel < 3; channel++)
              data[dst + channel] =
                lit *
                ((1 - mix) * texture.data[offset + channel] + mix * 0.92 * texture.data[side + channel])
          } else
            for (let channel = 0; channel < 3; channel++)
              data[dst + channel] = texture.data[offset + channel] * lit
        } else {
          data[dst] = 255 * r * lit
          data[dst + 1] = 255 * g * lit
          data[dst + 2] = 255 * b * lit
        }
        data[dst + 3] = 255
      }
    }
  }
}

export function softwareRenderer(canvas) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('瀏覽器無法建立 Canvas 畫面')
  const cache = new WeakMap()
  let frame, depth
  return {
    setSize(w, h) {
      const ratio = Math.min(1.5, 900 / Math.max(w, h))
      canvas.width = Math.max(1, Math.round(w * ratio))
      canvas.height = Math.max(1, Math.round(h * ratio))
      frame = ctx.createImageData(canvas.width, canvas.height)
      depth = new Float32Array(canvas.width * canvas.height)
    },
    render(scene, camera) {
      camera.updateMatrixWorld()
      scene.updateMatrixWorld()
      frame.data.fill(0)
      depth.fill(0)
      scene.traverseVisible((mesh) => {
        if (!mesh.isSkinnedMesh) return
        if (!cache.has(mesh.geometry))
          cache.set(mesh.geometry, new Float32Array(mesh.geometry.attributes.position.count * stride))
        const verts = cache.get(mesh.geometry)
        project(mesh, camera, frame.width, frame.height, verts)
        drawTriangles(mesh, verts, frame, depth)
      })
      ctx.putImageData(frame, 0, 0)
      scene.traverseVisible((obj) => {
        if (!obj.isSkeletonHelper) return
        const attr = obj.geometry.attributes.position
        const p = new Vector3()
        ctx.beginPath()
        for (let i = 0; i < attr.count; i++) {
          p.fromBufferAttribute(attr, i).applyMatrix4(obj.matrixWorld).project(camera)
          const x = (1 + p.x) * frame.width * 0.5,
            y = (1 - p.y) * frame.height * 0.5
          if (i % 2) ctx.lineTo(x, y)
          else ctx.moveTo(x, y)
        }
        ctx.strokeStyle = '#00eaff'
        ctx.lineWidth = 1.4
        ctx.stroke()
      })
    },
  }
}
