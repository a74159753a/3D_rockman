import { enableSound, sound } from './audio.js'
import { film, filming, skip, cameraShot } from './cinema.js'
import { chargeTime, cuts } from './weapons.js'
import './style.css'
import './hangar.css'
import { hangar, number, portraits } from './hangar.js'
import { pilots, stages, forms } from './campaign.js'
import { createGame, retryBoss, tick, step, dashDelay, maxHP } from './game.js'
import { loadRig } from './rig.js'
import { makeView } from './view.js'

const $ = (s) => document.querySelector(s)
let game, view
const hub = hangar(async (level, unit) => {
  enableSound()
  const rig = await loadRig(unit).catch((error) => {
    console.warn('模型讀取失敗，改用輕量角色', error)
    return null
  })
  game = createGame(level, unit)
  $('.stage').innerHTML = '<small>STAGE ' + number(level) + '</small>' + stages[level].name
  $('.status img').src = portraits[unit]
  $('.status img').alt = pilots[unit].name
  $('#max').textContent = game.shards.length
  $('#boss').hidden = true
  $('#attackHint').textContent = ['長按集氣，放開開砲', '五連斬', '方向鍵瞄準'][unit]
  $('[data-action="fire"]').textContent = unit === 2 ? '拖射' : '攻擊'
  shownPhase = -1
  view = makeView($('#world'), game, rig)
  menu('ready')
  film(game, 'start', () => menu('ready'))
})
const health = Array.from({ length: maxHP }, () => $('.health').appendChild(document.createElement('i')))

let muted = false,
  shownPhase = -1,
  drag,
  aim,
  notice
function effect(type, x, y, dir, detail) {
  view.effect(type, x, y, dir, detail)
  if (!muted) sound(type, detail)
}
const actions = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'jump',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  KeyJ: 'fire',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
}
const held = new Map()
let jump = false,
  dash = false,
  fire = false
function press(code, action) {
  if (!game) return
  if (action === 'down' && game.pilot !== 2) return
  if (game.mode === 'ready') game.mode = 'playing'
  if (game.mode !== 'playing') return
  enableSound()
  if (action === 'up' && game.pilot !== 2) action = 'jump'
  held.set(code, action)
  if (action === 'jump') jump = true
  if (action === 'fire') fire = true
  if (action === 'dash') dash = true
}
function menu(mode) {
  held.clear()
  if (mode === 'paused') {
    game.hero.charge = game.hero.queued = 0
    game.hero.trigger = false
  }
  drag = aim = null
  $('[data-action="fire"]').style.transform = ''
  jump = dash = fire = false
  document.querySelectorAll('.held').forEach((b) => b.classList.remove('held'))
  game.mode = mode
  $('#cover').hidden = ['ready', 'playing'].includes(mode)
  $('#pause').disabled = !$('#cover').hidden
  if ($('#cover').hidden) {
    document.activeElement.blur()
    return
  }

  const { level, pilot, boss } = game
  const s = stages[level]
  const final = level === 9

  $('h1').textContent = {
    paused: '遊戲暫停',
    won: final ? '終章・黎明' : level === 7 ? '訊號回收' : '任務完成',
    lost: '任務失敗',
  }[mode]
  const stats = '能量晶片　' + game.shards.filter((s) => s.taken).length + ' / ' + game.shards.length
  $('main .panel p').textContent =
    mode === 'paused'
      ? pilots[pilot].skill +
        '\n' +
        (boss.active ? '首領招式　' + s.attack : s.rule + '\n前往最右端擊破守衛。')
      : mode === 'won'
        ? s.result +
          '\n' +
          (final ? pilots[pilot].line + '\n' : '') +
          stats +
          (notice ? '\n' + notice : '')
        : stats
  $('#resume').hidden = mode !== 'paused'
  $('#retry').hidden = mode !== 'lost' || !boss.active
  $('#select').textContent = mode === 'won' ? '返回選關　›' : '返回選關'
  $(
    mode === 'paused' ? '#resume' : mode === 'won' ? '#select' : boss.active ? '#retry' : '#restart',
  ).focus()
}
let beforePause
function pause() {
  if (!game || filming()) return
  if (game.mode === 'paused') menu(beforePause)
  else if (['ready', 'playing'].includes(game.mode)) {
    beforePause = game.mode
    menu('paused')
  }
}
$('#pause').onclick = $('#resume').onclick = pause
$('#restart').onclick = () => {
  shownPhase = -1
  game = createGame(game.level, game.pilot)
  menu('ready')
}
$('#retry').onclick = () => {
  shownPhase = 0
  game = retryBoss(game)
  menu('ready')
}
$('#select').onclick = () => {
  view.dispose()
  game = view = null
  hub.open()
}
$('#audio').onclick = () => {
  muted = !muted
  $('#audio').textContent = muted ? '音效關閉' : '音效開啟'
}
window.addEventListener('keydown', (e) => {
  if (!game) return
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
  if (filming()) {
    if (['Enter', 'Space', 'Escape'].includes(e.code)) {
      e.preventDefault()
      skip()
    }
    return
  }
  if (e.code === 'Escape') return pause()
  if (e.target.tagName === 'BUTTON' && e.code === 'Space') return
  if (actions[e.code]) {
    e.preventDefault()
    press(e.code, actions[e.code])
  }
})
window.addEventListener('keyup', (e) => held.delete(e.code))
window.addEventListener('blur', () => {
  if (game?.mode === 'playing') pause()
})
for (const button of document.querySelectorAll('[data-action]')) {
  button.onpointerdown = (e) => {
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    button.classList.add('held')
    if (button.dataset.action === 'fire' && game.pilot === 2)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    press(e.pointerId, button.dataset.action)
  }
  button.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return
    const x = e.clientX - drag.x,
      y = drag.y - e.clientY
    aim = Math.hypot(x, y) > 9 ? { x, y } : null
    button.style.transform = aim
      ? 'translate(' + Math.max(-22, Math.min(x, 22)) + 'px,' + Math.max(-22, Math.min(-y, 22)) + 'px)'
      : ''
  }
  button.onlostpointercapture = (e) => {
    button.style.transform = ''
    if (e.pointerId === drag?.id) drag = aim = null
    button.classList.remove('held')
    held.delete(e.pointerId)
  }
}
let last = performance.now(),
  acc = 0,
  t = 0
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  const keys = Object.fromEntries([...held.values()].map((key) => [key, true]))
  if (game && $('#cover').hidden) {
    t += dt
    if (!filming()) acc += dt
    while (acc >= step) {
      tick(game, { ...keys, aim, jump, holdJump: keys.jump, dash, fire: keys.fire || fire }, effect)
      jump = dash = fire = false
      acc -= step
    }
    if (!filming()) {
      if (game.mode === 'lost') menu('lost')
      else if (game.mode === 'won') {
        notice = hub.complete()
        film(game, 'end', () => menu('won'))
      } else if (game.boss.active && game.boss.phase !== shownPhase) {
        shownPhase = game.boss.phase
        film(game, 'boss', () => {})
      }
    }
    const p = game.hero
    const weapon = $('#weapon')
    weapon.hidden = !(p.combo || p.charge > 0.12)
    if (!weapon.hidden)
      weapon.textContent = p.combo
        ? p.combo + ' / 5　' + cuts[p.combo - 1].name
        : p.charge >= chargeTime
          ? '滿能量　放開開砲'
          : '集氣　' + Math.floor((100 * p.charge) / chargeTime) + '%'
    health.forEach((h, i) => h.classList.toggle('empty', i >= game.hero.hp))
    $('.power i').style.transform = 'scaleX(' + (1 - game.hero.cooldown / dashDelay) + ')'
    $('#total').textContent = String(game.shards.filter((s) => s.taken).length).padStart(2, '0')
    const b = game.boss
    $('#hint').style.opacity = game.time > 4 || b.active ? '0' : '1'
    $('#boss').hidden = !b.active
    if (b.active) {
      $('#boss b').textContent = stages[game.level].boss
      $('#boss span').textContent =
        game.level === 9 ? b.phase + 1 + ' / 3　' + forms[b.phase] : stages[game.level].attack
      $('#boss i').style.transform = 'scaleX(' + b.hp / b.max + ')'
    }
    view.draw(game, t, dt, !!keys.left !== !!keys.right, cameraShot(dt))
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
