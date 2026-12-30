import * as T from 'three'

export function randomSequence(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// Draw distant scenery once per resize. Nearer islands and wind farms are meshes.
export function sky(aspect) {
  const canvas = document.createElement('canvas')
  const H = 1200,
    W = (canvas.width = Math.round(H * aspect))
  canvas.height = H
  const ctx = canvas.getContext('2d'),
    rand = randomSequence(275)
  function gradient(y, h, colors) {
    const g = ctx.createLinearGradient(0, y, 0, y + h)
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    return g
  }
  function ellipse(x, y, w, h, c) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  function path(points, color, width = 0) {
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(x, y)
    if (width) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke()
    } else {
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  ctx.fillStyle = gradient(0, H, [
    '#313795',
    '#7764cb',
    '#d481c2',
    '#ffaca0',
    '#ffdc9b',
    '#ffb494',
    '#dc82ab',
    '#644795',
  ])
  ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 180; i++) {
    const x = W * rand(),
      y = rand() * 440,
      r = 0.38 + rand() * 1.35
    ellipse(x, y, r, r, '#fff8ea99')
    if (i % 15 === 0) {
      ellipse(x, y, r * 0.46, r * 4, '#fff9eeb0')
      ellipse(x, y, r * 3, r * 0.5, '#fff9eeb0')
    }
  }
  const sx = W * 0.702,
    sy = aspect < 1 ? 350 : 413,
    R = Math.min(126, W * 0.128)
  const glow = ctx.createRadialGradient(sx, sy, R * 0.93, sx, sy, R * 3.9)
  glow.addColorStop(0, '#ffdf7ee8')
  glow.addColorStop(0.38, '#ff965554')
  glow.addColorStop(1, '#ff9c4200')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  for (const scale of [1.19, 1.24, 1.8]) {
    ctx.beginPath()
    ctx.arc(sx, sy, R * scale, 0, Math.PI * 2)
    ctx.strokeStyle = '#ffeab366'
    ctx.lineWidth = scale === 1.19 ? 2 : 1
    ctx.stroke()
  }
  ellipse(sx, sy, R, R, gradient(sy - R, 2 * R, ['#fffde3', '#fff9ba', '#ffdb85']))
  for (let i = 0; i < 32; i++) {
    const x = rand() * W,
      y = 350 + rand() * 300,
      w = rand() * 230
    ellipse(x, y, w, rand() * 3 + 1, '#fff2be50')
  }
  for (const [x, y, l] of [
    [0.42, 202, 320],
    [0.36, 186, 138],
    [0.84, 140, 200],
  ]) {
    path(
      [
        [W * x, y],
        [W * x - l, y + l * 0.27],
        [W * x - 2, y - 3],
      ],
      '#fff4d991',
    )
    ellipse(W * x, y - 1, 4, 2, '#fffbe5')
  }
  const cloud = (x, y, size, colors) => {
    const lobes = []
    for (let j = 0; j < 42; j++) {
      const a = rand() * 2 - 1
      const r = (1 - Math.abs(a)) * (0.1 + rand() * 0.23) + 0.025
      lobes.push([x + size * a, y - size * r * 0.35, size * r])
    }
    for (const [i, c] of colors.entries()) {
      for (const [cx, cy, r] of lobes) ellipse(cx, cy + r * i * 0.18, r * 1.27, r, c)
      ellipse(x, y + size * (0.04 + 0.04 * i), size * 1.15, size * 0.079, c)
    }
  }
  const pink = ['#ffdbb5', '#ffb6ac', '#ef94b2']
  cloud(0.08 * W, 354, Math.min(W * 0.38, 378), pink)
  cloud(0.98 * W, 329, Math.min(W * 0.23, 345), pink)
  cloud(0.49 * W, 465, Math.min(W * 0.24, 230), pink)
  cloud(0.79 * W, 486, Math.min(W * 0.19, 188), ['#fff1bc', '#ffd195', '#ffb695'])
  for (let i = 0; i < 13; i++)
    cloud(rand() * W, 610 + rand() * 70, 150 + rand() * 200, ['#ffebbe', '#ffcf9f', '#ffb69e'])
  for (let j = 0; j < 2; j++) {
    const pts = [[0, H]]
    let y = 610
    for (let x = 0; x < W + 80; x += 12 + rand() * 48) {
      y = clampMountain(y + (rand() - 0.46) * 155)
      pts.push([x, y + j * 112])
    }
    path(
      [...pts, [W, H]],
      gradient(485, 460, j ? ['#8461ab', '#ae77ad', '#ffc2a5'] : ['#d388aa', '#faab9c', '#ffe5a1']),
    )
  }
  for (let i = 0; i < 30; i++)
    cloud(rand() * W, 840 + rand() * 420, 170 + rand() * 340, ['#ffd3af', '#ed9db2', '#b477b1'])
  for (let i = 0; i < 16; i++) {
    const x = W * 0.46 + (rand() - 0.5) * W * 0.18,
      y = 322 + (rand() - 0.5) * 100,
      w = 3 + rand() * 10
    path(
      [
        [x - w, y - 4],
        [x, y],
        [x + w, y - 6],
        [x, y + 3],
      ],
      '#664079a8',
    )
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}
function clampMountain(y) {
  return Math.min(740, Math.max(480, y))
}
