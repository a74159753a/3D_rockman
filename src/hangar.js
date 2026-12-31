import { difficulties, difficultyOf, tactics } from './tactics.js'
import { workshop } from './workshop.js'
import { kits, loadout } from './training.js'
import { base } from './base.js'
import { cores, saveRelay, saveArena, persist, completeMission } from './progress.js'
import { pilots, stages, prologue, unlocked, fieldNotes, transmissions, finalComms } from './campaign.js'
import { skies } from './sky.js'

export const portraits = ['/crew0.png', '/crew1.png', '/crew2.png']
export const number = (n) => String(n + 1).padStart(2, '0')
const $ = (q) => document.querySelector(q)
const lock =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3"/></svg>'
export function hangar(data, deploy) {
  let saved = persist(data)
  function save() {
    saved = persist(data)
    return saved
  }
  const menu = base(data, save, render)
  const training = workshop(data, save, render, portraits)
  function complete(game) {
    const message = completeMission(data, game)
    return save() ? message : message + '\n瀏覽器無法儲存進度，請匯出存檔。'
  }
  function relay(game) {
    const result = saveRelay(data, game)
    return save() ? result : result + '　離開前請匯出存檔'
  }
  function arena(game) {
    saveArena(data, game)
    save()
  }
  $('#hangar').style.setProperty('--backdrop', 'url("' + skies[0] + '")')
  $('#chapter').textContent = prologue
  const modes = difficulties.map((mode) => {
    const button = document.createElement('button')
    button.textContent = mode.name
    button.dataset.difficulty = mode.id
    button.onclick = () => {
      data.difficulty = mode.id
      save()
      render()
    }
    $('#difficulty').append(button)
    return button
  })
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
      data.level = i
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
      data.unit = i
      render()
    }
    $('#units').append(el)
    return el
  })
  function render() {
    const { level, unit, cleared } = data
    modes.forEach((button) =>
      button.setAttribute('aria-pressed', button.dataset.difficulty === data.difficulty),
    )
    $('#difficulty-info').textContent = difficultyOf(data.difficulty).info
    const weaknesses = (level === 9 ? [0, 1, 2] : [0]).map((phase) => tactics(level, phase).weakness)
    $('#counter').textContent =
      (level === 9 ? '三階段弱點　' : '首領弱點　') + weaknesses.map((i) => kits[i].special).join(' → ')
    if (!cleared.length) $('#counter').textContent += '（首通解鎖）'
    $('#counter').classList.toggle('matched', cleared.length > 0 && weaknesses.includes(unit))
    menu.update()
    training.update()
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
    units.forEach((el, i) => {
      el.setAttribute('aria-pressed', unit === i)
      el.querySelector('em').textContent = pilots[i].code + '　Lv.' + loadout(data, i).level
    })
    const s = stages[level]
    $('#target').textContent = number(level) + '　' + s.name
    $('#enemy').textContent = (level === 8 ? '小王' : 'BOSS') + '　' + s.boss
    $('#dispatch').textContent = s.intro
    $('#rule').textContent = s.rule
    $('#expedition').textContent = data.relics.includes(level)
      ? '◆ 已取得記憶片'
      : '◇ 中途圓環按 E 探索密室'
    $('#reward').textContent = cores[level]
      ? (cleared.includes(level) ? '已取得　' : '首通獎勵　') + cores[level].name
      : ''
  }
  function open() {
    const { level, cleared } = data
    $('#hangar').hidden = false
    $('main').hidden = true
    if (cleared.includes(level)) {
      const next = stages.findIndex((_, i) => !cleared.includes(i) && unlocked(i, cleared))
      if (next >= 0) data.level = next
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
  async function launch(button, compatible, checkpoint = null) {
    const { level, unit, core } = checkpoint ?? data
    if ($('#hangar').inert) return
    if (!unlocked(level, data.cleared)) return

    showError('')
    const label = button.innerHTML
    $('#hangar').inert = true
    button.textContent = '準備出擊…'
    try {
      await deploy({
        level,
        unit,
        compatible,
        core,
        checkpoint,
        status: (text) => {
          button.textContent = text
        },
      })
      Object.assign(data, { level, unit, compatible })
      save()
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
  $('#continue-mid').onclick = (e) => launch(e.currentTarget, data.compatible, data.midpoint)
  $('#continue-arena').onclick = (e) => launch(e.currentTarget, data.compatible, data.checkpoint)
  $('#archive').onclick = () => {
    const { cleared } = data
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
  $('#hangar').hidden = true
  return { open, complete, showError, relay, arena, showRecords: menu.showRecords }
}
