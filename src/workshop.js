import { pilots } from './campaign.js'
import { kits, loadout, budget, chipTotal, maxRank, spent, adjust } from './training.js'

const $ = (s) => document.querySelector(s)
const symbols = [
  '<path d="M6 29H87M2 24H52L67 17H100M2 34H52L67 41H100M33 20L46 29L33 38M76 23L100 29L76 35"/>',
  '<path d="M24 51Q77 30 28 5Q109 28 24 51ZM13 49Q50 29 15 8M42 4Q110 28 43 53"/>',
  '<path d="M8 29H93M16 26L83 16M16 32L83 42M27 21L72 4M27 37L72 54M88 25L98 29L88 33"/>',
]
export function workshop(data, save, refresh, portraits) {
  const dialog = $('#workshop')
  const tabs = pilots.map((p, i) => {
    const b = document.createElement('button')
    b.innerHTML = '<img alt="" src="' + portraits[i] + '"><span>' + p.name + '<small></small></span>'
    b.onclick = () => {
      data.unit = i
      save()
      refresh()
    }
    $('#trainees').append(b)
    return b
  })
  const rows = Array.from({ length: 3 }, (_, i) => {
    const row = document.createElement('div')
    row.className = 'upgrade'
    row.innerHTML =
      '<div><strong></strong><span></span><div class="pips">' +
      '<i></i>'.repeat(maxRank) +
      '</div></div><button>−</button><b></b><button>＋</button>'
    const buttons = row.querySelectorAll('button')
    buttons.forEach((button, j) => {
      button.onclick = () => {
        if (adjust(data, data.unit, i, j ? 1 : -1)) {
          save()
          refresh()
        }
      }
    })
    $('#upgrades').append(row)
    return row
  })
  function update() {
    const index = data.unit
    const ranks = data.training[index]
    const points = budget(data) - spent(ranks)
    const kit = kits[index]
    const build = loadout(data, index)
    $('#train').textContent = '角色強化' + (points ? '　+' + points : '')
    $('#train').classList.toggle('available', points > 0)
    dialog.style.setProperty('--accent', kit.tint)
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-pressed', i === index)
      tab.querySelector('small').textContent = pilots[i].code + '　Lv.' + loadout(data, i).level
    })
    $('#tech-icon').innerHTML =
      '<svg viewBox="0 0 104 58" aria-hidden="true">' + symbols[index] + '</svg>'
    $('#tech-label').textContent = build.unlocked ? '特殊武器　／　K' : '特殊武器　／　首次通關開放'
    $('#tech-name').textContent = kit.special
    $('#tech-description').textContent = kit.description
    $('#passive-name').textContent = kit.passive + (build.passive ? '　◆ 已啟用' : '　◇ Lv.4 開放')
    $('#passive-effect').textContent = kit.bonus
    $('#points').textContent = points + ' / ' + budget(data)
    const total = chipTotal(data)
    $('#chip-progress').textContent =
      total === 180
        ? '晶片獎勵已全數取得'
        : '晶片 ' + total + ' / ' + (Math.floor(total / 36) + 1) * 36 + '　再得 1 點'
    const labels = [kit.main, '特武強度', '特武冷卻']
    const values = [
      index === 2 ? (120 / build.shotSteps).toFixed(1) + ' 發／秒' : build.primaryDamage + ' 傷害',
      index === 2 ? '中央 ' + build.damage + ' ＋ 兩側 4×3' : build.damage + ' 傷害',
      build.delay.toFixed(1) + ' 秒',
    ]
    rows.forEach((row, i) => {
      row.querySelector('strong').textContent = labels[i]
      row.querySelector('span').textContent = values[i]
      row.querySelector('b').textContent = ranks[i]
      row.querySelectorAll('i').forEach((pip, j) => pip.classList.toggle('filled', j < ranks[i]))
      row.querySelectorAll('button').forEach((b, j) => {
        b.disabled = j ? !points || ranks[i] === maxRank : !ranks[i]
        b.setAttribute('aria-label', (j ? '強化' : '退還') + labels[i])
      })
    })
  }
  $('#train').onclick = () => {
    dialog.showModal()
    dialog.scrollTop = 0
  }
  $('#apply').onclick = () => dialog.close()
  return { update }
}
