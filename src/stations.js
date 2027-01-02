import { stages } from './campaign.js'
import { operate, total, circuits, leaveStation } from './locks.js'
import { patrols } from './patrol.js'
import { tactics } from './tactics.js'

const $ = (q) => document.querySelector(q)
const notes = [
  '鎖定你的落點，看到虛線後再改變方向。',
  '連續拋出三枚熔岩彈，落地前衝出拋物線。',
  '低處有兩道水浪，起跳後留意高處逆流。',
  '看見冰面箭頭就起跳，落地前留心冰柱。',
  '孢子會向四周擴散，拉開距離找空隙。',
  '等雷網鎖定，再移到兩條落雷之間。',
  '跳過貼地震波，避開接著落下的碎石。',
  '兩側會同時開火，從交叉光束間穿過。',
  '躲過軌道轟炸後，準備跳過低空突襲。',
  '每次重組都會改變弱點。最後一階段要同時留意星雨和兩側震波。',
]
export function inspect(level) {
  const s = stages[level],
    d = $('#intel')
  d.style.setProperty('--signal', s.color)
  $('#intel-title').textContent = s.name
  $('#intel-path').textContent =
    '31 座平台　／　' + circuits[level].map((l) => l.title).join('　→　中繼站　→　')
  const cards = $('#contacts')
  cards.replaceChildren()
  function add(i, name, move, tip) {
    const card = document.createElement('article')
    const art = document.createElement('div')
    art.style.backgroundImage = "url('/battle.webp')"
    art.style.backgroundPosition = ((i % 14) * 100) / 13 + '% ' + (Math.floor(i / 14) * 100) / 21 + '%'
    const label = document.createElement('h3')
    label.textContent = name
    const attack = document.createElement('strong')
    attack.textContent = move
    const info = document.createElement('p')
    info.textContent = tip
    card.append(art, label, attack, info)
    cards.append(card)
  }
  patrols[level].forEach(([name, move], kind) =>
    add(120 + level * 3 + kind, name, move, ['巡航追擊', '定點防守', '俯衝後撤'][kind]),
  )
  add(150 + level, s.boss, level === 9 ? '三階段決戰' : tactics(level).names[0], notes[level])
  d.showModal()
}

export function station(game, finish) {
  const l = game.activeLock,
    d = $('#terminal')
  const load = l.type === 'load',
    lamps = l.type === 'lamps'
  d.style.setProperty('--signal', stages[game.level].color)
  $('#station-title').textContent = l.title
  $('#station-id').textContent = stages[game.level].name + '　/　閘門 0' + (game.locks.indexOf(l) + 1)
  $('#station-help').textContent = load
    ? '開關各組設備，讓總量剛好等於目標。再按一次可關閉。'
    : lamps
      ? '點燈會連同左右相鄰的燈一起切換。試著點亮全部。'
      : '按下的箭頭順時針轉 90°，右鄰反向轉 90°，首尾相連。從左到右依序轉到朝上。'
  const switches = $('#switches')
  switches.replaceChildren()
  const buttons = l.values.map((_, i) => {
    const b = document.createElement('button')
    b.innerHTML = '<b></b><span></span><kbd>' + (i + 1) + '</kbd>'
    b.onclick = () => {
      operate(l, i)
      render()
      if (l.open) close()
    }
    switches.append(b)
    return b
  })
  function render() {
    const count = l.values.filter((v) => v === (lamps ? 1 : 0)).length
    $('#readout').textContent = load
      ? '目前  ' + total(l) + '  /  ' + l.target + ' ' + l.unit
      : (lamps ? '已點亮  ' : '已對準  ') + count + '  /  ' + buttons.length
    buttons.forEach((b, i) => {
      const v = l.values[i],
        active = lamps || load ? !!v : !v
      b.setAttribute('aria-pressed', active)
      b.querySelector('b').textContent = load
        ? l.weights[i]
        : lamps
          ? v
            ? '●'
            : '○'
          : ['↑', '→', '↓', '←'][v]
      b.querySelector('span').textContent = load
        ? v
          ? '開啟'
          : '關閉'
        : lamps
          ? v
            ? '亮'
            : '暗'
          : ['正上', '右', '下', '左'][v]
    })
  }
  function close() {
    d.close()
    leaveStation(game)
    finish(l.open)
  }
  $('#station-reset').onclick = () => {
    l.values = [...l.initial]
    render()
  }
  $('#station-close').onclick = close
  d.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  d.onkeydown = (e) => {
    e.stopPropagation()
    if (!e.repeat && /^[1-7]$/.test(e.key)) buttons[Number(e.key) - 1]?.click()
  }
  render()
  d.showModal()
}
