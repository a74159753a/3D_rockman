import { pilots, stages, prologue, unlocked, fieldNotes, transmissions, finalComms } from './campaign.js'
import { skies } from './sky.js'

export const portraits = ['/crew0.png', '/crew1.png', '/crew2.png']
export const number = (n) => String(n + 1).padStart(2, '0')
const $ = (q) => document.querySelector(q)
const key = 'skyrelay.echoes.1'
const lock =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>'
export function hangar(deploy) {
  let cleared = [],
    unit = 0,
    level = 0,
    saved = true
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{}')
    for (let i = 0; i < 10; i++) if (data.cleared?.includes(i) && unlocked(i, cleared)) cleared.push(i)
    if (Number.isInteger(data.unit) && pilots[data.unit]) unit = data.unit
    if (Number.isInteger(data.level) && unlocked(data.level, cleared)) level = data.level
    localStorage.setItem(key, JSON.stringify({ cleared, unit, level }))
  } catch {
    saved = false
  }
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify({ cleared, unit, level }))
      saved = true
    } catch {
      saved = false
    }
  }
  function complete() {
    const fresh = !cleared.includes(level)
    if (fresh) cleared.push(level)
    persist()
    return !saved
      ? '瀏覽器無法儲存進度'
      : !fresh
        ? ''
        : level === 8
          ? '已解鎖　方舟最深處'
          : level < 8 && unlocked(8, cleared)
            ? '已解鎖　雅各外環'
            : ''
  }
  $('#hangar').style.setProperty('--backdrop', 'url("' + skies[0] + '")')
  $('#chapter').textContent = prologue
  const tiles = stages.map((s, i) => {
    const el = document.createElement('button')
    if (i >= 8) el.className = 'secret'
    const thumb = document.createElement('span')
    thumb.className = 'thumb'
    thumb.style.backgroundImage = 'url("' + skies[Number(i > 0)] + '")'
    if (i) {
      thumb.style.backgroundSize = '300% 300%'
      thumb.style.backgroundPosition = ((i - 1) % 3) * 50 + '% ' + Math.floor((i - 1) / 3) * 50 + '%'
    }
    el.append(thumb, document.createElement('span'))
    el.onclick = () => {
      level = i
      render()
    }
    $('#tiles').append(el)
    return el
  })
  const units = pilots.map((p, i) => {
    const el = document.createElement('button')
    el.style.setProperty('--unit', p.color)
    el.innerHTML =
      '<img alt="" src="' +
      portraits[i] +
      '"><span><strong>' +
      p.name +
      ' <em>' +
      p.code +
      '</em></strong><b>' +
      p.weapon +
      '</b><span>' +
      p.skill +
      '</span></span>'
    el.onclick = () => {
      unit = i
      render()
    }
    $('#units').append(el)
    return el
  })
  function render() {
    $('#progress').textContent = '已完成　' + String(cleared.length).padStart(2, '0') + ' / 10'
    $('#storage').textContent = saved ? '進度自動儲存於此瀏覽器' : '無法儲存，進度僅保留至關閉遊戲'
    tiles.forEach((el, i) => {
      el.disabled = !unlocked(i, cleared)
      el.setAttribute('aria-pressed', i === level)
      const done = cleared.includes(i)
      el.lastChild.innerHTML = el.disabled
        ? lock +
          ' 隱藏任務 ' +
          number(i) +
          '<span>' +
          (i === 8 ? '完成八個主關' : '完成第九關') +
          '</span>'
        : '<em>' +
          number(i) +
          '</em><b>' +
          stages[i].name +
          '</b>' +
          (done ? '<i aria-label="已完成">✓</i>' : '')
    })
    units.forEach((el, i) => el.setAttribute('aria-pressed', unit === i))
    const s = stages[level]
    $('#target').textContent = number(level) + '　' + s.name
    $('#enemy').textContent = (level === 8 ? '小王' : 'BOSS') + '　' + s.boss
    $('#dispatch').textContent = s.intro
    $('#rule').textContent = s.rule
  }
  function open() {
    $('#hangar').hidden = false
    $('main').hidden = true
    if (cleared.includes(level)) {
      const next = stages.findIndex((_, i) => !cleared.includes(i) && unlocked(i, cleared))
      if (next >= 0) level = next
    }
    render()
    $('#hangar').scrollTop = 0
  }
  function showError(message) {
    const error = $('#launch-error')
    error.textContent = message
    error.hidden = !message
    if (message) error.scrollIntoView({ block: 'nearest' })
  }
  async function launch(button, compatible) {
    if ($('#hangar').inert) return
    if (!unlocked(level, cleared)) return
    persist()
    showError('')
    const label = button.innerHTML
    $('#hangar').inert = true
    button.textContent = '準備出擊…'
    try {
      await deploy(level, unit, compatible, (text) => {
        button.textContent = text
      })
      $('#hangar').hidden = true
      $('main').hidden = false
    } catch (error) {
      console.error(error)
      showError('無法啟動遊戲。請解壓縮完整 ZIP，再用最新版 Chrome 或 Edge 選「相容模式出擊」。')
    } finally {
      $('#hangar').inert = false
      button.innerHTML = label
    }
  }
  $('#launch').onclick = (e) => launch(e.currentTarget, false)
  $('#compatible').onclick = (e) => launch(e.currentTarget, true)
  $('#archive').onclick = () => {
    $('#entries').innerHTML =
      '<h3>序章　月面的雜音</h3><p>' +
      fieldNotes[0] +
      '</p><p>' +
      prologue +
      '</p><h3>調查隊　出勤檔案</h3>' +
      fieldNotes
        .slice(1)
        .map((note) => '<p>' + note + '</p>')
        .join('') +
      stages
        .map((s, i) =>
          cleared.includes(i)
            ? '<h3>' +
              number(i) +
              '　' +
              s.name +
              '</h3><p>' +
              s.intro +
              '</p><p>' +
              (i === 9 ? finalComms.join('<br>') : transmissions[i]) +
              '</p><p>' +
              s.result +
              '</p>'
            : '',
        )
        .join('') +
      (!cleared.length ? '<p>擊破首領後，任務紀錄會保留在這裡。</p>' : '')
    $('#log').showModal()
    $('#log').scrollTop = 0
  }
  open()
  return { open, complete, showError }
}
