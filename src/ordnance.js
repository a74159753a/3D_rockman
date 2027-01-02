import { stages } from './campaign.js'

// Shared luminous silhouettes for the two renderers. Local +X points along velocity.
const sprites = new Map()
export function ordnance(level) {
  if (sprites.has(level)) return sprites.get(level)
  const c = document.createElement('canvas')
  c.width = 160
  c.height = 96
  const ctx = c.getContext('2d')
  ctx.translate(98, 48)
  const tint = level === 1 ? '#ff4814' : stages[level].color
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 47)
  glow.addColorStop(0, tint)
  glow.addColorStop(0.55, tint + '70')
  glow.addColorStop(1, tint + '00')
  ctx.fillStyle = glow
  ctx.fillRect(-48, -48, 96, 96)
  ctx.shadowColor = tint
  ctx.shadowBlur = 7
  function path(points, color = tint) {
    ctx.fillStyle = color
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(x, y)
    ctx.closePath()
    ctx.fill()
  }
  function dot(x, y, r, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 2 * Math.PI)
    ctx.fill()
  }
  const white = '#fffedb'
  switch (level) {
    case 0:
      path(
        [
          [-41, -37],
          [20, -12],
          [23, 3],
          [-53, 36],
          [-5, 1],
        ],
        white,
      )
      break
    case 1:
      path([
        [-92, -14],
        [-40, -12],
        [-51, -24],
        [4, -17],
        [20, 0],
        [0, 20],
        [-72, 16],
        [-35, 5],
      ])
      path(
        [
          [-62, -5],
          [3, -12],
          [9, 9],
          [-45, 12],
          [-23, 2],
        ],
        '#ffb017',
      )
      dot(0, 0, 11, white)
      break
    case 2:
      dot(0, 0, 21, tint)
      dot(-2, 1, 15, '#075376')
      dot(5, -6, 6, white)
      break
    case 3:
      path([
        [-51, 0],
        [-12, -16],
        [37, 0],
        [-12, 16],
      ])
      path(
        [
          [-34, 1],
          [-12, -10],
          [37, 0],
        ],
        white,
      )
      break
    case 4:
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4)
        path([
          [-10, 5],
          [0, 31],
          [10, 5],
        ])
      }
      dot(0, 0, 12, '#466215')
      dot(0, 0, 7, white)
      break
    case 5:
      path(
        [
          [-88, 3],
          [-13, -19],
          [-19, -6],
          [34, -11],
          [-40, 23],
          [-24, 4],
        ],
        white,
      )
      break
    case 6:
      for (let i = 0; i < 4; i++)
        path(
          [
            [-32 + i * 14, -21 + i * 4],
            [-32 + i * 14, 21 - i * 4],
            [26, 0],
          ],
          i % 2 ? white : '#e98519',
        )
      break
    case 7:
      path([
        [-53, 0],
        [0, -22],
        [36, 0],
        [0, 22],
      ])
      path(
        [
          [-30, 0],
          [0, -12],
          [25, 0],
          [0, 12],
        ],
        white,
      )
      break
    case 8:
      path([
        [-93, 0],
        [11, -13],
        [28, 0],
        [11, 13],
      ])
      dot(7, 0, 9, white)
      break
    case 9:
      dot(0, 0, 20, white)
      dot(0, 0, 16, '#36122f')
      path([
        [-71, 0],
        [0, -5],
        [39, 0],
        [0, 5],
      ])
      break
  }
  sprites.set(level, c)
  return c
}
