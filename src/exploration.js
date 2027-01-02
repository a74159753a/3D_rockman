import { nearby } from './locks.js'
// The maintenance wing sits outside the arena. All coordinates and moving
// surfaces are shared by physics, the 3D view and the compatibility renderer.
export const origin = 420
export const relayIndex = 15
export const routes = [
  // room, control, recovered message, left lift, right lift, central height
  ['風眼機庫', '收起導風翼，停止順風', '風機的轉速紀錄裡，藏著第一段呼吸聲。', 'ferry', 'rise', 1.2],
  ['冷卻水道', '開啟冷卻閥，熄滅火柱', '有人把爐溫降到剛好能保存記憶晶體的溫度。', 'rise', 'ferry', 1.6],
  [
    '潛流泵房',
    '關閉水閘，阻斷倒灌',
    '水下錄音裡有兩個相同的聲音，隔了半秒才回答。',
    'orbit',
    'ferry',
    0,
  ],
  [
    '極光觀測室',
    '啟動除霜網，恢復抓地力',
    '極光最亮的那晚，所有天線都轉向了地面。',
    'ferry',
    'orbit',
    0.6,
  ],
  [
    '種子冷庫',
    '啟動過濾器，清除孢子',
    '樣本櫃寫著「留給第一個自己選擇名字的人」。',
    'rise',
    'orbit',
    1.1,
  ],
  ['避雷線廊', '接地放電，停止落雷', '雷擊間隔不是亂數。那是雅各電梯的開門信號。', 'orbit', 'rise', 1.7],
  ['吊運井道', '切斷傳動，停用輸送帶', '礦井底下有一條從未載過礦石的返程軌道。', 'ferry', 'ferry', 0.2],
  ['鏡像機房', '改寫門禁，解除光柵', '備份清單最後一欄寫著「拒絕同步」。', 'orbit', 'orbit', 1.3],
  [
    '失重船塢',
    '接通推進器，增加一次空中跳躍',
    '外環空著的座位上，安全帶仍然扣著。',
    'rise',
    'rise',
    0.4,
  ],
  ['黎明中樞', '遮斷掃描，解除追蹤光束', '最後一筆航行指令只有兩字。「回家」。', 'orbit', 'ferry', 1.8],
].map(([name, action, note, left, right, height]) => ({ name, action, note, left, right, height }))

export const relicCores = [
  {
    count: 1,
    id: 'medic',
    name: '應急修復',
    effect: '生命降至 2 格以下時回復 3 格，出擊與首領戰各限一次。',
  },
  { count: 3, id: 'stride', name: '長距噴射', effect: '衝刺持續時間從 0.16 秒增加至 0.22 秒。' },
  { count: 6, id: 'wings', name: '浮翼模組', effect: '額外增加一次空中跳躍。可與原有二段跳疊加。' },
  { count: 10, id: 'flux', name: '超頻迴路', effect: '特殊武器的冷卻時間減半。' },
]

export function createRoute(level) {
  return {
    active: false,
    cleared: false,
    online: false,
    saved: false,
    clock: 0,
    ride: -1,
    platforms: decks(level, 0),
  }
}
function decks(level, t) {
  const { left, right, height: h } = routes[level]
  const deck = (x, width, y) => [origin + x, origin + x + width, y]
  function lift(x, type, time) {
    const phase = time * (1.55 + level * 0.06)
    const dx = type === 'rise' ? 0 : Math.sin(phase) * 1.25
    const dy = type === 'ferry' ? 0 : Math.cos(phase) * 0.85
    return deck(x + dx, 3.8, 0.5 * h + dy)
  }
  return [deck(0, 5, 0), lift(7.6, left, t), deck(14, 5, h), lift(21.6, right, t + 1.4), deck(28, 6, 0)]
}
export function moveLifts(g, dt) {
  const r = g.route
  const old = r.platforms
  r.clock += dt
  r.platforms = decks(g.level, r.clock)
  const i = r.ride
  if (i >= 0 && g.hero.ground) {
    g.hero.x += r.platforms[i][0] - old[i][0]
    g.hero.y = r.platforms[i][2]
  }
  r.ride = -1
}
export function relocate(g, platform) {
  const [a, b, h] = platform
  Object.assign(g.hero, {
    x: (a + b) / 2,
    y: h,
    ground: true,
    vx: 0,
    vy: 0,
    dash: 0,
    immune: g.route.active ? 0 : 1.5,
    buffer: 0,
    shot: 0,
    charge: 0,
    chain: 0,
    combo: 0,
    queued: 0,
    trigger: false,
  })
  g.bullets = []
  g.route.ride = -1
}
export function reachRelay(g) {
  const r = g.route
  r.saved = true
  g.locks[0].open = true
  for (const e of g.enemies) if (e.home <= g.platforms[relayIndex][1]) e.hp = 0
  g.hero.immune = Math.max(g.hero.immune, 1.5)
  if (r.cleared) g.hazards = []
}
export function routeAction(g) {
  const { route: r, hero: p } = g
  if (g.boss.active || !p.ground) return ''
  if (!r.active) {
    const [a, b, h] = g.platforms[relayIndex]
    return p.x >= a - 0.18 && p.x <= b + 0.18 && p.y === h && !r.cleared ? 'enter' : ''
  }
  return ['exit', '', r.online ? '' : 'switch', '', r.online ? 'collect' : ''][r.ride] || ''
}
export function leaveRoom(g) {
  g.route.active = false
  relocate(g, g.platforms[relayIndex])
}
export function interact(g, emit) {
  const r = g.route
  const lock = nearby(g)
  if (lock) {
    g.activeLock = lock
    return
  }
  const action = routeAction(g)
  if (!action) return
  if (action === 'enter') {
    r.active = true
    relocate(g, r.platforms[0])
    r.ride = 0
  } else if (action === 'switch') {
    r.online = true
  } else {
    leaveRoom(g)
    if (action === 'collect') {
      r.cleared = true
      reachRelay(g)
      emit('relic', g.hero.x, g.hero.y + 1)
    }
  }
  emit(action === 'collect' ? 'collect' : 'charged', g.hero.x, g.hero.y + 1)
}
export function routePrompt(g) {
  const lock = nearby(g)
  if (lock) return lock.title
  const route = routes[g.level]
  return {
    enter: '進入密室・' + route.name,
    exit: '返回主線',
    switch: route.action,
    collect: '回收記憶片並返回',
  }[routeAction(g)]
}
