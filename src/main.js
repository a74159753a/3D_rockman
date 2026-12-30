import './style.css'
import { createGame, tick, step, dashDelay, maxHP } from './game.js'
import { makeView } from './view.js'

const $ = (s) => document.querySelector(s)
let game = createGame()
const view = makeView($('#world'), game)
const health = Array.from({ length: maxHP }, () => $('.health').appendChild(document.createElement('i')))
$('#max').textContent = game.shards.length
let audio,
  muted = false
const sounds = {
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
  $('h1').textContent = { paused: '遊戲暫停', won: '關卡完成', lost: '任務失敗' }[mode]
  $('p').textContent =
    mode === 'paused'
      ? '穿越浮空平台，抵達右方的傳送門。'
      : '能量晶片　' + game.shards.filter((s) => s.taken).length + ' / ' + game.shards.length
  $('#resume').hidden = mode !== 'paused'
  $(mode === 'paused' ? '#resume' : '#restart').focus()
}
let beforePause
function pause() {
  if (game.mode === 'paused') menu(beforePause)
  else if (['ready', 'playing'].includes(game.mode)) {
    beforePause = game.mode
    menu('paused')
  }
}
$('#pause').onclick = $('#resume').onclick = pause
$('#restart').onclick = () => {
  game = createGame()
  menu('ready')
}
$('#audio').onclick = () => {
  muted = !muted
  $('#audio').textContent = muted ? '音效關閉' : '音效開啟'
}
window.addEventListener('keydown', (e) => {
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
  if (game.mode === 'playing') pause()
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
  if ($('#cover').hidden) {
    t += dt
    acc += dt
    while (acc >= step) {
      tick(game, { ...keys, jump, dash, fire: keys.fire || fire }, effect)
      jump = dash = fire = false
      acc -= step
    }
    if (['won', 'lost'].includes(game.mode)) menu(game.mode)
    health.forEach((h, i) => h.classList.toggle('empty', i >= game.hero.hp))
    $('.power i').style.transform = 'scaleX(' + (1 - game.hero.cooldown / dashDelay) + ')'
    $('#total').textContent = String(game.shards.filter((s) => s.taken).length).padStart(2, '0')
    $('#hint').style.opacity = game.time > 4 ? '0' : '1'
    view.draw(game, t, dt, !!keys.left !== !!keys.right)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
