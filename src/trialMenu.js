import { pilots, stages, unlocked } from './campaign.js'
import { kits } from './training.js'
import { difficulties, tactics } from './tactics.js'
import { clock } from './progress.js'
import { skies } from './sky.js'
import { available, courses, recordKey, startTrial, nextLevel, trialTime } from './trials.js'

const $ = (s) => document.querySelector(s)
const num = (n) => String(n + 1).padStart(2, '0')
function icon(el, level) {
  const i = 150 + level
  el.style.backgroundImage = "url('/battle.webp')"
  el.style.backgroundPosition = ((i % 14) * 100) / 13 + '% ' + (Math.floor(i / 14) * 100) / 21 + '%'
}
function choices(id, items, select) {
  const row = $(id)
  const buttons = items.map((label, i) => {
    const b = document.createElement('button')
    b.innerHTML = label
    b.onclick = () => select(i)
    row.append(b)
    return b
  })
  return (index) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', index === i))
}
export function trialMenu(data, portraits, deploy) {
  const dialog = $('#trials')
  let mode = 0,
    selected = 0,
    unit = data.unit,
    difficulty = data.difficulty,
    busy = false
  const pilot = choices(
    '#trial-pilots',
    pilots.map((p, i) => '<img alt="" src="' + portraits[i] + '">' + p.name),
    (i) => {
      unit = i
      render()
    },
  )
  const challenge = choices(
    '#trial-difficulty',
    difficulties.map((d) => d.name),
    (i) => {
      difficulty = difficulties[i].id
      render()
    },
  )
  const tabs = [...$('#courses').children]
  tabs.forEach(
    (b, i) =>
      (b.onclick = () => {
        mode = i
        selected = 0
        render()
      }),
  )
  function course() {
    return courses.find((c) => c.id === ['solo-' + selected, 'sprint', 'marathon'][mode])
  }
  function render() {
    const c = course()
    const open = available(c, data.cleared)
    const list = mode ? c.levels : stages.map((_, i) => i)
    const s = stages[selected]
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', mode === i))
    pilot(unit)
    challenge(difficulties.findIndex((d) => d.id === difficulty))
    $('#trial-kit').textContent = '特武 K　' + kits[unit].special + '　／　' + kits[unit].passive
    const scene = $('#target-scene')
    scene.style.backgroundImage = 'url("' + skies[Number(selected > 0)] + '")'
    scene.style.backgroundSize = selected ? '300% 300%' : 'cover'
    scene.style.backgroundPosition = selected
      ? ((selected - 1) % 3) * 50 + '% ' + Math.floor((selected - 1) / 3) * 50 + '%'
      : 'center'
    $('#target-art').style.setProperty('--tint', s.color)
    $('#target-id').textContent = mode
      ? 'ROUND　' + num(list.indexOf(selected)) + ' / ' + list.length
      : 'TARGET　' + num(selected)
    $('#target-name').textContent = s.boss
    $('#target-map').textContent = s.name
    const weaknesses = (selected === 9 ? [0, 1, 2] : [0]).map(
      (phase) => kits[tactics(selected, phase).weakness].special,
    )
    $('#target-weak').textContent = '弱點　' + weaknesses.join(' → ')
    icon($('#target-mech'), selected)
    const row = $('#opponents')
    row.replaceChildren()
    row.classList.toggle('short', mode === 1)
    for (const i of list) {
      const b = document.createElement('button')
      const locked = !unlocked(i, data.cleared)
      b.disabled = locked
      b.title = locked ? (i === 8 ? '完成八個主關解鎖' : '完成第九關解鎖') : stages[i].boss
      b.setAttribute('aria-label', num(i) + ' ' + b.title)
      b.setAttribute('aria-pressed', i === selected)
      const sprite = document.createElement('i')
      if (locked) sprite.textContent = '鎖定'
      else icon(sprite, i)
      b.append(num(mode ? list.indexOf(i) : i), sprite)
      b.onclick = () => {
        selected = i
        render()
        row.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
      }
      row.append(b)
    }
    $('#trial-info').textContent = !open
      ? '完成戰役終章後開放十王連戰。'
      : mode
        ? '點選首領可預覽弱點。從第一戰開始，生命延續，每戰後可選修復或超載。落敗需從頭挑戰。'
        : '選擇首領直接交戰，最後兩位隨戰役解鎖。試煉統一使用 Lv.4 裝備，無核心，不影響戰役進度。'
    const best = data.trials[recordKey(c, unit, difficulty)]
    $('#trial-best strong').textContent = best ? clock(best) : '尚無紀錄'
    $('#trial-start').textContent = !open ? '通關後解鎖' : '開始' + c.name + '　›'
    $('#trial-start').disabled = $('#trial-canvas').disabled = !open
    $('#trial-message').textContent = ''
  }
  function open() {
    render()
    dialog.showModal()
    dialog.scrollTop = 0
  }
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault()
  }
  async function launch(compatible) {
    if (busy) return
    busy = true
    const button = $(compatible ? '#trial-canvas' : '#trial-start')
    const label = button.textContent
    button.textContent = '準備試煉…'
    dialog.inert = true
    try {
      await deploy(
        startTrial(course().id, unit, difficulty, data.cleared),
        compatible,
        (msg) => (button.textContent = msg),
      )
      dialog.close()
      $('#title').hidden = true
      $('main').hidden = false
    } catch (error) {
      console.error(error)
      $('#trial-message').textContent = '載入失敗，請重試或使用相容模式。'
    } finally {
      button.textContent = label
      dialog.inert = false
      busy = false
    }
  }
  $('#trial-entry').onclick = open
  $('#trial-start').onclick = () => launch(false)
  $('#trial-canvas').onclick = () => launch(true)
  return open
}

export function trialPanel(g, notice) {
  const { course, splits } = g.trial
  const won = g.mode === 'won'
  const next = nextLevel(g)
  const between = won && next !== undefined
  $('h1').textContent = !won
    ? '試煉失敗'
    : between
      ? '第 ' + (splits.length + 1) + ' 戰突破'
      : '試煉完成'
  const lines = [
    course.name + '　／　' + pilots[g.pilot].name + '　／　' + g.rules.name,
    '擊破 ' +
      (splits.length + Number(won)) +
      ' / ' +
      course.levels.length +
      '　累計 ' +
      clock(trialTime(g)),
    ...(!splits.length || between || !won ? [stages[g.level].boss + '　' + clock(g.time)] : []),
  ]
  const section = $('#trial-splits')
  section.hidden = !splits.length || between
  section.replaceChildren()
  if (!section.hidden) {
    const times = won ? [...splits, g.time] : splits
    for (const [index, seconds] of times.entries()) {
      const row = document.createElement('div')
      const time = document.createElement('b')
      time.textContent = clock(seconds)
      row.append(num(index) + '　' + stages[course.levels[index]].boss, time)
      section.append(row)
    }
  }
  if (between) {
    const weak = (next === 9 ? [0, 1, 2] : [0]).map((i) => kits[tactics(next, i).weakness].special)
    lines.push('下一戰　' + stages[next].boss, '弱點　' + weak.join(' → '), '選擇一項補給，前往下一戰')
  } else if (won && notice) lines.push(notice)
  $('main .panel p').textContent = lines.join('\n')
}
