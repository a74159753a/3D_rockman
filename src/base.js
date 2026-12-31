import { difficulties, difficultyOf } from './tactics.js'
import { chipTotal } from './training.js'
import { pilots, stages, unlocked } from './campaign.js'
import { routes } from './exploration.js'
import { equipment as cores, backup, restore, clock } from './progress.js'
import { setMix } from './audio.js'
import { setVoice, setDelivery } from './cinema.js'
import { skies } from './sky.js'

const $ = (s) => document.querySelector(s)
const pad = (i) => String(i + 1).padStart(2, '0')

// All menus share the same in-memory campaign, including when storage
// is unavailable. Values read from a backup are never rendered as HTML.
export function base(data, save, refresh) {
  const title = $('#title')
  title.style.setProperty('--sky', 'url("' + skies[0] + '")')
  function update() {
    $('#enter').textContent =
      data.cleared.length === 10
        ? '重遊戰役'
        : data.checkpoint || data.midpoint || data.cleared.length
          ? '繼續戰役'
          : '開始戰役'
    $('#title-progress').textContent = data.checkpoint
      ? '首領存檔　' + stages[data.checkpoint.level].name
      : data.midpoint
        ? '中途存檔　' + stages[data.midpoint.level].name
        : '任務進度　' + String(data.cleared.length).padStart(2, '0') + ' / 10'
    $('#equipment').textContent =
      '核心　' + (cores.find((c) => c.id === data.core)?.name ?? '未裝備') + '　›'
    const m = data.midpoint
    $('#mid-banner').hidden = !m
    if (m)
      $('#mid-banner span').textContent =
        '中途存檔　' +
        stages[m.level].name +
        '　／　' +
        pilots[m.unit].name +
        '　／　' +
        difficultyOf(m.difficulty).name +
        '　／　' +
        clock(m.seconds) +
        (m.cleared ? '　◆ 密室已完成' : '')
    $('#arena-banner').hidden = !data.checkpoint
    if (data.checkpoint) {
      const c = data.checkpoint
      $('#arena-banner span').textContent =
        '首領存檔　' +
        stages[c.level].boss +
        '　／　' +
        pilots[c.unit].name +
        '　／　' +
        difficultyOf(c.difficulty).name +
        '　／　' +
        (cores.find((item) => item.id === c.core)?.name ?? '未裝備')
    }
  }
  $('#home').onclick = () => {
    update()
    $('#hangar').hidden = true
    title.hidden = false
    $('#enter').focus()
  }
  $('#enter').onclick = () => {
    title.hidden = true
    $('#hangar').hidden = false
    $('#hangar').scrollTop = 0
  }
  window.addEventListener('keydown', (e) => {
    if (
      e.key === 'Enter' &&
      !title.hidden &&
      !document.querySelector('dialog[open]') &&
      e.target === document.body
    )
      $('#enter').click()
  })
  document.querySelector('[data-options]').onclick = () => $('#options').showModal()
  function audio() {
    $('#sample-sound').disabled = !data.sound || !data.effectsVolume
    $('#sample-voice').disabled = !data.voice
    setVoice(data.voice)
    setMix(data.effectsVolume)
    setDelivery(data.delivery)
    $('#fx-volume').value = Math.round(data.effectsVolume * 100)
    $('#voice-rate').value = Math.round(data.delivery * 100)
    $('#fx-value').textContent = $('#fx-volume').value + '%'
    $('#rate-value').textContent = data.delivery.toFixed(2) + '×'
    for (const b of document.querySelectorAll('[data-sound]'))
      b.textContent = data.sound ? '音效開啟' : '音效關閉'
  }
  audio()
  for (const [id, key] of [
    ['#fx-volume', 'effectsVolume'],
    ['#voice-rate', 'delivery'],
  ]) {
    $(id).oninput = () => {
      data[key] = Number($(id).value) / 100
      audio()
    }
    $(id).onchange = save
  }
  for (const name of ['sound', 'voice'])
    for (const b of document.querySelectorAll('[data-' + name + ']')) {
      b.onclick = () => {
        data[name] = !data[name]
        audio()
        save()
      }
    }
  const grid = $('#core-grid')
  function equip(id) {
    data.core = id
    save()
    refresh()
    $('#cores').close()
  }
  $('#equipment').onclick = () => {
    grid.replaceChildren()
    for (const [i, core] of cores.entries()) {
      const b = document.createElement('button')
      b.disabled = core.count ? data.relics.length < core.count : !data.cleared.includes(i)
      b.setAttribute('aria-pressed', core.id === data.core)
      b.style.setProperty('--tint', core.count ? '#ffcf76' : stages[i].color)
      b.innerHTML =
        '<span>' +
        (core.count ? '探索　' + core.count + ' 枚記憶片' : pad(i) + '　' + stages[i].name) +
        '</span><strong>' +
        core.name +
        '</strong><span>' +
        core.effect +
        '</span><b>' +
        (b.disabled ? '未取得' : data.core === core.id ? '已裝備' : '裝備　›') +
        '</b>'
      b.onclick = () => equip(core.id)
      grid.append(b)
    }
    $('#core-progress').textContent =
      '已回收 ' +
      data.relics.length +
      ' / 10 枚記憶片。首通主關或收集記憶片可取得核心，每次出擊可裝備一枚。'
    $('#unequip').disabled = !data.core
    $('#cores').showModal()
    $('#cores').scrollTop = 0
  }
  $('#unequip').onclick = () => equip(null)

  function records() {
    const total = chipTotal(data)
    $('#summary').textContent =
      (data.cleared.includes(9) ? '戰役完成　／　' : '') +
      '任務 ' +
      data.cleared.length +
      ' / 10　　晶片 ' +
      total +
      ' / 180　　記憶片 ' +
      data.relics.length +
      ' / 10'
    $('#scores').replaceChildren()
    stages.forEach((s, i) => {
      const r = data.records[i]
      const tr = document.createElement('tr')
      for (const v of [
        pad(i) + '　' + (unlocked(i, data.cleared) ? s.name : '隱藏任務'),
        ...difficulties.map(({ id }) => {
          const seconds = data.times[i]?.[id]
          return seconds
            ? clock(seconds)
            : id === 'normal' && !r && data.cleared.includes(i)
              ? '已完成'
              : '—'
        }),
        r ? r.chips + ' / 18' : '—',
        data.relics.includes(i) ? '◆' : '—',
      ]) {
        const cell = document.createElement('td')
        cell.textContent = v
        tr.append(cell)
      }
      $('#scores').append(tr)
    })
    $('#memories').hidden = !data.relics.length
    $('#memories p').textContent = data.relics
      .map((i) => pad(i) + '　' + routes[i].name + '　' + routes[i].note)
      .join('\n')
    $('#endings').textContent = data.cleared.includes(9)
      ? pilots
          .map((p, i) => p.name + '　' + (data.endings.includes(i) ? p.line : '尚未取得結局'))
          .join('\n')
      : ''
  }
  function showRecords() {
    records()
    $('#save-status').textContent =
      '更新遊戲前可先匯出存檔。匯入會合併通關紀錄並保留較佳成績，優先保留目前的中途、首領存檔與已配點的角色設定。'
    $('#records').showModal()
    $('#records').scrollTop = 0
  }
  for (const b of document.querySelectorAll('[data-records]')) b.onclick = showRecords
  $('#export').onclick = () => {
    const a = document.createElement('a')
    const url = URL.createObjectURL(new Blob([backup(data)], { type: 'application/json' }))
    a.href = url
    a.download = 'SkyRelay-Save.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
  }
  const input = $('#save-file')
  $('#import').onclick = () => input.click()
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    try {
      if (file.size > 65536) throw new Error('File too large')
      const merged = restore(data, await file.text())
      Object.assign(data, merged)
      const saved = save()
      refresh()
      records()
      $('#save-status').textContent = saved
        ? '存檔已合併。'
        : '存檔已合併。瀏覽器無法儲存，離開前請匯出。'
    } catch {
      $('#save-status').textContent = '無法讀取，請選擇由本遊戲匯出的 JSON 存檔。'
    } finally {
      input.value = ''
    }
  }
  return { update, showRecords }
}
