// One row per region. The order also selects the mesh and locomotion.
export const patrols = [
  [
    ['導風蜂', '預判風刃', 'aim', 6.4],
    ['逆渦機', '三向氣流', 'fan', 5.4],
    ['剪翼隼', '俯衝疾風', 'gust', 8.1],
  ],
  [
    ['浮熔盞', '弧線熔滴', 'arc', 6],
    ['雙煙囪重砲', '雙重熔岩彈', 'mortar', 5],
    ['焚翼蝠', '近距離噴火', 'cone', 6.6],
  ],
  [
    ['脈衝水母', '緩速泡群', 'ring', 3.3],
    ['礁鉗蟹', '貼地水砲', 'surf', 6.8],
    ['刺尾潛鰩', '雙股水箭', 'fork', 7.6],
  ],
  [
    ['冰針蜂', '極速冰針', 'aim', 8.7],
    ['冰晶簇', '冰柱墜落', 'rain', 6.5],
    ['霜爪幼獸', '三叉碎冰', 'fan', 6.4],
  ],
  [
    ['浮莢', '拋射種籽', 'arc', 4.6],
    ['食鐵花', '環形孢子', 'ring', 3.8],
    ['刃葉螳', '交錯刺葉', 'fork', 8],
  ],
  [
    ['感應線圈', '雙束電弧', 'fork', 7.6],
    ['引雷塔', '定點落雷', 'strike', 11],
    ['電極蛛', '低空電網', 'surf', 6.3],
  ],
  [
    ['砂輪鋸', '預判飛鋸', 'aim', 6.9],
    ['掘岩樁', '碎石拋射', 'mortar', 5.7],
    ['鑽尾蠍', '鑽頭散射', 'fan', 6.4],
  ],
  [
    ['折射鏡', '分光雙束', 'fork', 7.1],
    ['光稜陣列', '鏡面夾擊', 'cross', 5.5],
    ['迴旋刃', '旋刃光環', 'ring', 5.2],
  ],
  [
    ['巡軌衛星', '預判軌道砲', 'aim', 8.3],
    ['天線陣地', '衛星轟炸', 'rain', 7.9],
    ['雙聯推進器', '脈衝散射', 'cone', 7.3],
  ],
  [
    ['監視瞳', '鎖定抹除', 'strike', 9],
    ['戒律碑', '對向封鎖', 'cross', 6.6],
    ['終焉翼龍', '核心碎片', 'ring', 5.7],
  ],
]

export function volley(g, e) {
  const [, , pattern, v] = patrols[g.level][e.kind]
  const speed = g.rules.speed
  const shots = []
  function shoot(x, y, vx, vy, gravity = 0, life = 2.5) {
    shots.push({
      x,
      y,
      vx: vx * speed,
      vy: vy * speed,
      gravity: gravity * speed * speed,
      life: life / speed,
      hostile: true,
    })
  }
  const { x, y, h, aim } = e
  const dx = aim.x - x,
    dy = aim.y - y,
    dir = Math.sign(dx) || 1
  const angle = Math.atan2(dy, dx)
  function spread(offset, life) {
    shoot(x, y, Math.cos(angle + offset) * v, Math.sin(angle + offset) * v, 0, life)
  }
  switch (pattern) {
    case 'gust':
      shoot(x, y, dir * v, -1.1, -5, 1.45)
      break
    case 'arc':
    case 'mortar':
      for (const rate of pattern === 'arc' ? [1] : [1, 1.46]) {
        const t = Math.max(0.5, Math.abs(dx) / (v * rate))
        shoot(x, y, dx / t, dy / t + 5 * t, 10)
      }
      break
    case 'rain':
    case 'strike':
      for (const d of pattern === 'rain' ? [-1.5, 0, 1.5] : [0]) shoot(aim.x + d, aim.y + 4.3, 0, -v)
      break
    case 'surf':
      for (const height of [0.23, 0.69]) shoot(x, h + height, dir * v, 0)
      break
    case 'cross':
      for (const s of [-1, 1]) shoot(aim.x + s * 4.2, aim.y + s * 0.29, -s * v, 0)
      break
    case 'ring':
      for (let i = 0; i < 8; i++) spread((i * Math.PI) / 4, 1.85)
      break
    case 'cone':
      for (let i = -2; i <= 2; i++) spread(0.17 * i, 0.81)
      break
    case 'fork':
      spread(-0.145)
      spread(0.145)
      break
    case 'fan':
      for (const a of [-0.28, 0, 0.28]) spread(a)
      break
    default:
      spread(0)
  }
  return shots
}

// Avoid spawning units on the terminals, on the relay or next to either gate.
// Each string describes two approach stretches before and after the relay.
// A dot leaves a clear landing, the digits index each region's three patrols.
const formations = [
  ['0.0120', '21.01', '02.12', '012.10'],
  ['1.2001', '01.20', '12.01', '102.21'],
  ['0.1210', '2.010', '1.201', '021.12'],
  ['01.201', '0.210', '20.12', '12.010'],
  ['0.2102', '1.201', '02.10', '2.0121'],
  ['01.021', '12.02', '10.20', '0121.2'],
  ['0.1212', '01.20', '2.102', '120.10'],
  ['20.101', '0.212', '21.01', '120.21'],
  ['0.1021', '21.02', '0.221', '0.1201'],
  ['012.12', '210.2', '12.01', '0210.2'],
]
export function formation(level) {
  return formations[level].flatMap((section, i) =>
    [...section].flatMap((c, j) =>
      c === '.' ? [] : [{ index: [1, 10, 16, 24][i] + j, kind: Number(c) }],
    ),
  )
}
