// Positive values are switch weights. Linked lamps flip neighbours. Rotors
// turn the next dial backwards, so the sum of their angles stays constant.
const load = (title, unit, target, ...weights) => ({
  title,
  unit,
  target,
  weights,
  type: 'load',
  initial: weights.map(() => 0),
})
const lamps = (title, bits) => ({ title, type: 'lamps', initial: [...bits].map(Number) })
const rotors = (title, dials) => ({ title, type: 'rotors', initial: [...dials].map(Number) })
export const circuits = [
  [load('分配風機出力', 'MW', 7, 2, 4, 5, 8), lamps('點亮跑道燈', '00100')],
  [load('冷卻爐心', 'L/s', 13, 4, 6, 9, 11), rotors('校準排煙閥', '2132')],
  [rotors('調整分流葉片', '1232'), load('平衡閘門水壓', 'kPa', 19, 3, 5, 8, 11, 14)],
  [lamps('重啟加熱帶', '100001'), load('分配除霜電流', 'A', 21, 4, 7, 10, 12, 15)],
  [load('調配營養液', 'mL', 17, 3, 6, 8, 10, 13), lamps('喚醒休眠種子', '010100')],
  [lamps('修復接地網', '011010'), rotors('同步變壓器', '31323')],
  [rotors('對齊鑽頭齒輪', '22112'), load('平衡升降機配重', 't', 29, 5, 8, 11, 13, 14)],
  [lamps('拼回缺失光點', '0001001'), rotors('校準反射鏡', '31220')],
  [rotors('對準衛星天線', '13233'), load('穩定軌道推力', 'kN', 32, 3, 7, 10, 12, 16, 19)],
  [lamps('接回記憶節點', '1010110'), rotors('解除核心同步鎖', '231231')],
]
export function createLocks(level, platforms) {
  return circuits[level].map((spec, i) => {
    const index = [8, 22][i]
    const [, end, y] = platforms[index]
    return { ...spec, index, x: end - 2, y, values: [...spec.initial], open: false }
  })
}
export function nearby(g) {
  if (g.route.active || g.boss.active || !g.hero.ground) return
  return g.locks.find((l) => !l.open && l.y === g.hero.y && Math.abs(l.x - g.hero.x) < 4)
}
export function total(l) {
  return l.values.reduce((n, v, i) => n + v * l.weights[i], 0)
}
export function operate(l, i) {
  const v = l.values
  if (l.open || !Number.isInteger(i) || i < 0 || i >= v.length) return
  if (l.type === 'load') {
    v[i] ^= 1
    l.open = total(l) === l.target
  } else if (l.type === 'lamps') {
    for (let j = Math.max(0, i - 1); j <= Math.min(v.length - 1, i + 1); j++) v[j] ^= 1
    l.open = v.every(Boolean)
  } else {
    v[i] = (v[i] + 1) % 4
    const next = (i + 1) % v.length
    v[next] = (v[next] + 3) % 4
    l.open = v.every((n) => n === 0)
  }
}
export function leaveStation(g) {
  const lock = g.activeLock
  g.activeLock = null
  if (lock.open) {
    g.hero.immune = Math.max(g.hero.immune, 1.5)
    g.route.toast = lock.title + '完成　／　閘門開啟'
    g.route.until = g.time + 2
  }
}
