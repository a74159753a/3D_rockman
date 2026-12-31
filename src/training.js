// Each pilot can spend the same earned budget independently. Derive it from
// validated progress so replaying or importing a mission cannot farm points.
export const kits = [
  {
    special: '穿星光軌',
    description: '沿面向貫穿整排敵人，每個目標只受一次傷害。',
    passive: '瞬時蓄能',
    bonus: '蓄滿重砲所需時間從 0.8 秒縮短至 0.6 秒。',
    main: '蓄能重砲',
    tint: '#56deff',
  },
  {
    special: '弦月劍波',
    description: '向前推出一道劍波，沿途消除敵彈並斬穿敵人。',
    passive: '回流劍意',
    bonus: '第五斬命中時回復一格生命，每次揮斬限一次。',
    main: '第五斬',
    tint: '#55ffcb',
  },
  {
    special: '星芒散射',
    description: '朝指定方向扇形射出五發。可用方向鍵或拖射瞄準，彈道不追蹤。',
    passive: '滯空增幅',
    bonus: '空中懸停時間從 0.75 秒延長至 1.25 秒。',
    main: '雙槍射速',
    tint: '#ffac54',
  },
]
export const maxRank = 5
export function chipTotal({ records }) {
  return Object.values(records).reduce((sum, r) => sum + r.chips, 0)
}
export function budget(data) {
  return data.cleared.length + Math.floor(chipTotal(data) / 36)
}
export const spent = (ranks) => ranks.reduce((sum, value) => sum + value, 0)
export function validateTraining(raw, data) {
  return kits.map((_, i) => {
    const row = raw?.[i]
    return Array.isArray(row) &&
      row.length === 3 &&
      row.every((n) => Number.isInteger(n) && n >= 0 && n <= maxRank) &&
      spent(row) <= budget(data)
      ? row.slice()
      : [0, 0, 0]
  })
}
export function adjust(data, unit, index, delta) {
  if (!Number.isInteger(unit)) return false
  const ranks = data.training[unit]
  if (
    !ranks ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= ranks.length ||
    ![1, -1].includes(delta)
  )
    return false
  if (delta > 0 && (spent(ranks) >= budget(data) || ranks[index] >= maxRank)) return false
  if (delta < 0 && !ranks[index]) return false
  ranks[index] += delta
  return true
}
export function stats(unit, ranks = [0, 0, 0], unlocked = false) {
  const [primary, power, recovery] = ranks
  const level = 1 + spent(ranks)
  return {
    level,
    unlocked,
    passive: level >= 4,
    primaryDamage: unit === 2 ? 1 : (unit === 0 ? 12 : 11) + 2 * primary,
    shotSteps: 12 - primary,
    damage: [16, 13, 3][unit] + power * 2,
    delay: 6 - recovery * 0.5,
  }
}
export function loadout(data, unit) {
  return stats(unit, data.training[unit], data.cleared.length > 0)
}
