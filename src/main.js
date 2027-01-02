import './stations.css'
import { station, inspect } from './stations.js'
import { enableSound, sound } from './audio.js'
import { film, filming, skip, cameraShot } from './cinema.js'
import { chargeTime, cuts } from './weapons.js'
import './style.css'
import './hangar.css'
import './base.css'
import './workshop.css'
import './battle.css'
import './trials.css'
import { trialMenu, trialPanel } from './trialMenu.js'
import { advanceTrial, nextLevel, recordTrial, startTrial, trialTime } from './trials.js'
import { tactics } from './tactics.js'
import { kits, loadout } from './training.js'
import { relayIndex, routes, routePrompt, leaveRoom } from './exploration.js'
import { loadProgress, equipment as cores, clock, persist } from './progress.js'
import { hangar, number, portraits } from './hangar.js'
import { pilots, stages, forms } from './campaign.js'
import { createGame, retryBoss, tick, step, resumeArena, maxHP } from './game.js'
import { loadRig } from './rig.js'
import { makeView } from './view.js'
import { canvasView } from './canvasView.js'

const $ = (s) => document.querySelector(s)
let game,
  view,
  recovering = false

async function bounded(promise, ms) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('載入逾時')), ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

// A canvas that has acquired a WebGL context cannot switch to Canvas 2D.
// Prepare a fresh surface and publish it only after its first successful draw.
async function prepare(next, compatible, status) {
  const canvas = document.createElement('canvas')
  canvas.id = 'world'
  canvas.dataset.mode = compatible ? 'canvas' : 'webgl'
  let candidate, gl
  try {
    if (compatible) {
      status('啟動相容模式…')
      candidate = await bounded(canvasView(canvas, next), 10000)
    } else {
      gl = canvas.getContext('webgl2', { antialias: true, alpha: false })
      if (
        !gl ||
        !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
      )
        throw new Error('WebGL 2 無法使用')
      status('載入角色…')
      const rig = await bounded(loadRig(next.pilot), 12000).catch((error) => {
        console.warn('模型讀取失敗，改用輕量角色', error)
        return null
      })
      status('建立場景…')
      candidate = makeView(canvas, next, rig, gl)
      canvas.addEventListener(
        'webglcontextlost',
        () => {
          if (view === candidate) recover(new Error('3D 顯示中斷'))
        },
        { once: true },
      )
    }
    candidate.draw(next, t, 0, false, null)
    if (gl?.isContextLost()) throw new Error('3D 顯示中斷')
    $('#world').replaceWith(canvas)
    return candidate
  } catch (error) {
    candidate?.dispose()
    if (compatible) throw error
    console.warn('3D 啟動失敗，改用相容模式', error)
    return prepare(next, true, status)
  }
}

async function recover(error) {
  if (recovering || !game) return
  recovering = true
  const previous = view
  console.warn('遊戲畫面中斷', error)
  try {
    if ($('#world').dataset.mode === 'canvas') throw error
    const replacement = await prepare(game, true, () => {})
    view = replacement
    previous.dispose()
  } catch (failure) {
    console.error(failure)
    if (filming()) skip()
    game = view = null
    hub.open()
    hub.showError('無法繪製關卡，請重新載入遊戲並選「相容模式出擊」。')
  } finally {
    recovering = false
  }
}

const data = loadProgress()
const hub = hangar(data, async ({ level, unit, compatible, status, core, checkpoint }) => {
  const build = loadout(data, unit)
  const next = checkpoint
    ? resumeArena(checkpoint, build)
    : createGame(level, unit, core, build, data.difficulty)
  await activate(next, compatible, status)
  if (!checkpoint?.mid) film(game, checkpoint ? 'boss' : 'start', () => menu('ready'))
})
const openTrials = trialMenu(data, portraits, activate)
async function activate(next, compatible, status) {
  enableSound()
  const { level, pilot: unit, build, trial } = next
  const ready = await prepare(next, compatible, status)
  view?.dispose()
  $('main').classList.toggle('trial', !!trial)
  $('.score').hidden = !!trial
  $('#trial-clock').hidden = !trial
  if (trial) $('#trial-clock').textContent = clock(trialTime(next))
  game = next
  view = ready
  acc = 0
  last = performance.now()
  $('.stage').innerHTML =
    '<small>' +
    (trial
      ? trial.course.name + ' ' + number(trial.splits.length) + '/' + trial.course.levels.length
      : 'STAGE ' + number(level)) +
    ' · ' +
    next.rules.name +
    '</small>' +
    stages[level].name +
    '<div id="course" hidden><i></i><b></b><b></b><b></b></div>'
  const [a, end] = next.platforms[relayIndex]
  const markers = [next.locks[0].x, (a + end) / 2, next.locks[1].x]
  markers.forEach(
    (x, i) => ($('#course').children[i + 1].style.left = ((x - 4) / (next.boss.left - 4)) * 100 + '%'),
  )
  $('.status img').src = portraits[unit]
  $('.status img').alt = pilots[unit].name
  $('#max').textContent = game.shards.length
  $('#boss').hidden = true
  $('#special-meter').hidden = $('[data-action="special"]').hidden = !build.unlocked
  $('#special-meter span').textContent = 'K　' + kits[unit].special
  $('#special-meter').style.setProperty('--accent', kits[unit].tint)
  $('#attackHint').textContent = ['長按集氣，放開開砲', '五連斬', '方向鍵瞄準'][unit]
  $('[data-action="fire"]').textContent = unit === 2 ? '拖射' : '攻擊'
  shownPhase = next.boss.active ? 0 : -1
  menu('ready')
}
const health = Array.from({ length: maxHP }, () => $('.health').appendChild(document.createElement('i')))

let shownPhase = -1,
  drag,
  aim,
  notice
function effect(type, x, y, dir, detail) {
  if (type === 'relay' || type === 'relic') {
    game.route.toast = hub.relay(game)
    game.route.until = game.time + 3
    return
  }
  view.effect(type, x, y, dir, detail)
  if (data.sound) sound(type, detail)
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
  KeyK: 'special',
  KeyE: 'interact',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
}
const held = new Map()
let jump = false,
  dash = false,
  interact = false,
  special = false,
  fire = false
function press(code, action) {
  if (!game) return
  if (action === 'interact' && !routePrompt(game)) return
  if (action === 'special' && !game.build.unlocked) return
  if (action === 'down' && game.pilot !== 2) return
  if (game.mode === 'ready') game.mode = 'playing'
  if (game.mode !== 'playing') return
  enableSound()
  if (action === 'up' && game.pilot !== 2) action = 'jump'
  held.set(code, action)
  if (action === 'interact') interact = true
  if (action === 'jump') jump = true
  if (action === 'fire') fire = true
  if (action === 'special') special = true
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
  jump = dash = fire = special = interact = false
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
  const stats =
    game.rules.name +
    '　／　' +
    '任務時間　' +
    clock(game.time) +
    '　／　晶片　' +
    game.shards.filter((s) => s.taken).length +
    ' / ' +
    game.shards.length
  $('main .panel p').textContent =
    mode === 'paused'
      ? pilots[pilot].skill +
        (game.build.unlocked
          ? '\nK　' + kits[pilot].special + '　／　冷卻 ' + game.specialDelay + ' 秒'
          : '') +
        (game.build.passive ? '\n' + kits[pilot].passive + '　' + kits[pilot].bonus : '') +
        '\n' +
        (boss.active
          ? '首領招式　' +
            tactics(level, boss.phase).names.join('、') +
            '\n弱點特武　' +
            kits[tactics(level, boss.phase).weakness].special +
            '　／　命中打斷 0.8 秒'
          : game.route.active
            ? '按 E 操作控制台，前往右端回收記憶片。'
            : game.route.cleared
              ? '密室完成　' + routes[level].action
              : s.rule + '\n前往最右端擊破守衛。')
      : mode === 'won'
        ? s.result +
          '\n' +
          (final ? pilots[pilot].line + '\n' : '') +
          stats +
          (notice ? '\n' + notice : '')
        : stats
  const intermission = game.trial && mode === 'won' && nextLevel(game) !== undefined
  $('#trial-supplies').hidden = !intermission
  $('#trial-loading').hidden = true
  $('#restart').textContent = game.trial ? '從第一戰重來' : '重新挑戰'
  $('#trial-splits').hidden = true
  if (game.trial && mode !== 'paused') trialPanel(game, notice)
  if (game.trial && mode === 'paused') {
    $('main .panel p').textContent +=
      '\n生命 ' + game.hero.hp + ' / ' + maxHP + '　累計 ' + clock(trialTime(game))
  }
  $('#leave-room').hidden = mode !== 'paused' || !game.route.active
  $('#report').hidden = !!game.trial || mode !== 'won' || !final
  $('#resume').hidden = mode !== 'paused'
  const canRetry = !game.trial && (boss.active || game.route.saved)
  $('#retry').hidden = mode !== 'lost' || !canRetry
  $('#retry').textContent = boss.active ? '重試首領戰' : '從中途繼續'
  $('#select').textContent = game.trial ? '返回試煉選單' : mode === 'won' ? '返回選關　›' : '返回選關'
  if (intermission) {
    $('#repair').textContent =
      game.hero.hp === maxHP
        ? '生命已滿'
        : '修復　生命 ' + game.hero.hp + ' → ' + Math.min(maxHP, game.hero.hp + 3) + ' / ' + maxHP
    $('#repair').disabled = game.hero.hp === maxHP
    $($('#repair').disabled ? '#boost' : '#repair').focus()
    return
  }
  $(
    mode === 'paused' ? '#resume' : mode === 'won' ? '#select' : canRetry ? '#retry' : '#restart',
  ).focus()
}
let beforePause
function pause() {
  if (!game || filming() || changingRound) return
  if (game.mode === 'paused') menu(beforePause)
  else if (['ready', 'playing'].includes(game.mode)) {
    beforePause = game.mode
    menu('paused')
  }
}
$('#pause').onclick = $('#resume').onclick = pause
$('#leave-room').onclick = () => {
  leaveRoom(game)
  menu('ready')
}
let changingRound = false
async function changeRound(supply) {
  if (changingRound || recovering) return
  const panel = $('#cover .panel')
  const status = $('#trial-loading')
  changingRound = panel.inert = true
  status.hidden = false
  try {
    const next = supply
      ? advanceTrial(game, supply)
      : startTrial(game.trial.course.id, game.pilot, game.rules.id, data.cleared)
    await activate(next, $('#world').dataset.mode === 'canvas', (text) => (status.textContent = text))
  } catch (error) {
    console.error(error)
    status.textContent = '載入失敗，請重試或返回試煉選單。'
  } finally {
    changingRound = panel.inert = false
  }
}
$('#repair').onclick = () => changeRound('repair')
$('#boost').onclick = () => changeRound('boost')
$('#restart').onclick = () => {
  if (game.trial) return changeRound()
  shownPhase = -1
  game = createGame(game.level, game.pilot, game.core, game.build, game.rules.id)
  menu('ready')
}
$('#retry').onclick = () => {
  shownPhase = game.boss.active ? 0 : -1
  game = game.boss.active ? retryBoss(game) : resumeArena(data.midpoint, game.build)
  menu('ready')
}
$('#select').onclick = () => {
  if (recovering || changingRound) return
  const trial = game.trial
  view.dispose()
  game = view = null
  if (trial) {
    $('main').hidden = true
    $('#title').hidden = false
    openTrials()
  } else hub.open()
}
$('#report').onclick = () => {
  $('#select').click()
  if (!game) hub.showRecords()
}
$('#inspect').onclick = () => inspect(data.level)
window.addEventListener('keydown', (e) => {
  if (game?.activeLock || $('#intel').open) return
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
  if (game?.mode === 'playing' && !game.activeLock) pause()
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
$('#interact').onclick = (e) => {
  e.currentTarget.blur()
  press('interact', 'interact')
  held.delete('interact')
}
function routeHUD() {
  const r = game.route,
    prompt = routePrompt(game)
  const panel = $('#route-hud')
  const button = $('#interact')
  const info = $('#route-status')
  const message =
    game.trial && game.mode === 'ready'
      ? '移動或攻擊開始計時　／　J 攻擊　K 特武'
      : r.active
        ? routes[game.level].name +
          '　／　' +
          (r.online ? '通道開啟，前往右端回收記憶片' : '跳上移動平台，在中央啟動控制台')
        : game.time < r.until
          ? r.toast
          : ''
  panel.hidden = !(message || prompt)
  if (message !== info.textContent) info.textContent = message
  button.hidden = !prompt
  if (prompt && button.textContent !== 'E　' + prompt) button.textContent = 'E　' + prompt
}
let last = performance.now(),
  acc = 0,
  t = 0
function frame(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  const keys = Object.fromEntries([...held.values()].map((key) => [key, true]))
  if (game && !recovering && $('#cover').hidden) {
    t += dt
    if (!filming()) acc += dt
    while (acc >= step) {
      tick(
        game,
        { ...keys, aim, jump, holdJump: keys.jump, dash, special, interact, fire: keys.fire || fire },
        effect,
      )
      jump = dash = fire = special = interact = false
      acc -= step
    }
    if (!filming()) {
      if (game.mode === 'lost') menu('lost')
      else if (game.mode === 'won') {
        if (game.trial) {
          const best = data.trials[game.trial.key]
          notice = best ? '個人最佳　' + clock(best) : ''
          if (recordTrial(data, game))
            notice = persist(data) ? '刷新個人最佳' : '新紀錄僅保留至關閉遊戲，請匯出存檔'
          menu('won')
        } else {
          notice = hub.complete(game)
          film(game, 'end', () => menu('won'))
        }
      } else if (!game.trial && game.boss.active && game.boss.phase !== shownPhase) {
        if (game.boss.phase === 0) hub.arena(game)
        shownPhase = game.boss.phase
        film(game, 'boss', () => {})
      }
    }
    if (game.activeLock && !$('#terminal').open) {
      menu('playing')
      station(game, (opened) => {
        menu('playing')
        if (opened) effect('charged', game.hero.x, game.hero.y + 1)
      })
    }
    routeHUD()
    const p = game.hero
    if (game.build.unlocked) {
      const meter = $('#special-meter')
      const text = p.special > 0 ? (Math.ceil(p.special * 10) / 10).toFixed(1) + 's' : '就緒'
      if (meter.querySelector('b').textContent !== text) meter.querySelector('b').textContent = text
      meter.querySelector('i').style.transform = 'scaleX(' + (1 - p.special / game.specialDelay) + ')'
      $('[data-action="special"]').classList.toggle('cooling', p.special > 0)
    }
    const badge = $('#active-core')
    if (game.trial) {
      const time = clock(trialTime(game))
      if ($('#trial-clock').textContent !== time) $('#trial-clock').textContent = time
    }
    badge.hidden = !game.core && !game.trial?.boost
    if (game.trial?.boost) badge.textContent = '超載　特武 ×2'
    if (game.core) {
      const label =
        cores.find((c) => c.id === game.core).name +
        (game.core === 'tide' || game.core === 'medic' ? (p.shield || p.repair ? '　◆' : '　◇') : '')
      if (badge.textContent !== label) badge.textContent = label
    }
    const weapon = $('#weapon')
    weapon.hidden = !(p.combo || p.charge > 0.12)
    if (!weapon.hidden)
      weapon.textContent = p.combo
        ? p.combo + ' / 5　' + cuts[p.combo - 1].name
        : p.charge >= chargeTime
          ? '滿能量　放開開砲'
          : '集氣　' + Math.floor((100 * p.charge) / chargeTime) + '%'
    health.forEach((h, i) => h.classList.toggle('empty', i >= game.hero.hp))
    $('.power i').style.transform = 'scaleX(' + (1 - game.hero.cooldown / game.dashDelay) + ')'
    $('#total').textContent = String(game.shards.filter((s) => s.taken).length).padStart(2, '0')
    const b = game.boss
    $('#hint').style.opacity = game.time > 4 || b.active || !$('#route-hud').hidden ? '0' : '1'
    const course = $('#course')
    course.hidden = !!game.trial || b.active || game.route.active || filming()
    if (!course.hidden) {
      const distance = b.left - 4
      course.firstChild.style.transform =
        'scaleX(' + Math.max(0, Math.min(1, (game.hero.x - 4) / distance)) + ')'
      course.children[1].classList.toggle('passed', game.locks[0].open)
      course.children[2].classList.toggle('passed', game.route.saved)
      course.children[3].classList.toggle('passed', game.locks[1].open)
    }
    $('#boss').hidden = !b.active
    if (b.active) {
      $('#boss b').textContent = stages[game.level].boss
      $('#boss span').textContent =
        game.level === 9 ? b.phase + 1 + ' / 3　' + forms[b.phase] : 'HP　' + b.hp + ' / ' + b.max
      const weak = tactics(game.level, b.phase).weakness
      $('#boss').classList.toggle('rage', b.enraged)
      $('#boss').classList.toggle('broken', b.stun > 0)
      $('#boss').classList.toggle('warning', !!b.intent)
      $('#weakness').textContent =
        '弱點　' +
        kits[weak].special +
        (!game.build.unlocked ? '（首通解鎖）' : game.pilot === weak ? '　×1.5' : '')
      $('#weakness').style.color = kits[weak].tint
      $('#boss-state').textContent =
        (b.enraged ? '狂暴　' : '') +
        (b.stun
          ? '弱點擊破　停頓 ' + b.stun.toFixed(1) + 's'
          : b.intent
            ? '⚠ ' + b.intent.name + '　' + (Math.ceil(b.delay * 10) / 10).toFixed(1) + 's'
            : b.rush
              ? '突進中'
              : '準備攻擊')
      $('#boss i').style.transform = 'scaleX(' + b.hp / b.max + ')'
    }
    try {
      view.draw(game, t, dt, !!keys.left !== !!keys.right, cameraShot(dt))
    } catch (error) {
      recover(error)
    }
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
