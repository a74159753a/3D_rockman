import './style.css'
import './hangar.css'
import { hangar, number, portraits } from './hangar.js'
import { pilots, stages, forms, transmissions, finalComms } from './campaign.js'
import { createGame, retryBoss, tick, step, dashDelay, maxHP } from './game.js'
import { makeView } from './view.js'

const $ = (s) => document.querySelector(s)
let game, view
const hub = hangar((level, unit) => {
  game = createGame(level, unit)
  $('.stage').innerHTML = '<small>STAGE ' + number(level) + '</small>' + stages[level].name
  $('.status img').src = portraits[unit]
  $('.status img').alt = pilots[unit].name
  $('#max').textContent = game.shards.length
  $('#boss').hidden = true
  $('#comms').hidden = true
  view = makeView($('#world'), game)
  menu('ready')
})
const health = Array.from({ length: maxHP }, () => $('.health').appendChild(document.createElement('i')))

let audio,
  muted = false
const sounds = {
  slash: [1400, 63, 0.21],
  fire: [880, 180, 0.085],
  jump: [280, 670, 0.14],
  dash: [460, 65, 0.14],
  collect: [990, 1740, 0.115],
  hurt: [156, 38, 0.3],
  hit: [275, 97, 0.076],
  explode: [125, 29, 0.34],
  won: [523, 1046, 0.5],
}
function effect(type, x, y, dir) {
  view.effect(type, x, y, dir)
  if (!audio || muted) return
  const [from, to, duration] = sounds[type]
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime
  osc.type = type === 'explode' || type === 'hurt' ? 'sawtooth' : 'triangle'
  osc.frequency.setValueAtTime(from, now)
  osc.frequency.exponentialRampToValueAtTime(to, now + duration)
  gain.gain.setValueAtTime(0.075, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(now + duration)
}

const actions = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'jump',
  ArrowUp: 'jump',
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
  if (game.mode === 'ready') game.mode = 'playing'
  if (game.mode !== 'playing') return
  if (!audio && window.AudioContext) audio = new AudioContext()
  if (audio?.state === 'suspended') audio.resume()
  held.set(code, action)
  if (action === 'jump') jump = true
  if (action === 'fire') fire = true
  if (action === 'dash') dash = true
}
function menu(mode) {
  held.clear()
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
  const notice = mode === 'won' ? hub.complete() : ''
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
  if (!game) return
  if (game.mode === 'paused') menu(beforePause)
  else if (['ready', 'playing'].includes(game.mode)) {
    beforePause = game.mode
    menu('paused')
  }
}
$('#pause').onclick = $('#resume').onclick = pause
$('#restart').onclick = () => {
  game = createGame(game.level, game.pilot)
  menu('ready')
}
$('#retry').onclick = () => {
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
    press(e.pointerId, button.dataset.action)
  }
  button.onlostpointercapture = (e) => {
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
    acc += dt
    while (acc >= step) {
      tick(game, { ...keys, jump, holdJump: keys.jump, dash, fire: keys.fire || fire }, effect)
      jump = dash = fire = false
      acc -= step
    }
    if (['won', 'lost'].includes(game.mode)) menu(game.mode)
    health.forEach((h, i) => h.classList.toggle('empty', i >= game.hero.hp))
    $('.power i').style.transform = 'scaleX(' + (1 - game.hero.cooldown / dashDelay) + ')'
    $('#total').textContent = String(game.shards.filter((s) => s.taken).length).padStart(2, '0')
    const b = game.boss
    $('#hint').style.opacity = game.time > 4 || b.active ? '0' : '1'
    $('#boss').hidden = !b.active
    $('#comms').hidden = !b.active || b.age > 2.95
    if (b.active) {
      $('#comms').textContent = game.level === 9 ? finalComms[b.phase] : transmissions[game.level]
      $('#boss b').textContent = stages[game.level].boss
      $('#boss span').textContent =
        game.level === 9 ? b.phase + 1 + ' / 3　' + forms[b.phase] : stages[game.level].attack
      $('#boss i').style.transform = 'scaleX(' + b.hp / b.max + ')'
    }
    view.draw(game, t, dt, !!keys.left !== !!keys.right)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
