import { stages, pilots, launches, transmissions, finalComms } from './campaign.js'

// Vite's library build embeds every spoken line in the standalone HTML.
const voice = import.meta.glob('./voice/*.mp3', { eager: true, query: '?url', import: 'default' })
const recording = new Audio()
const $ = (s) => document.querySelector(s)
const panel = $('#cinema')
let queue = [],
  finish,
  shot,
  elapsed,
  limit
function play(id) {
  recording.pause()
  recording.src = voice['./voice/' + id + '.mp3']
  recording.play().catch(() => {}) // Timed captions also work if playback is blocked.
}
$('#log').addEventListener('close', () => recording.pause())
$('#narrate').onclick = () => play('prologue')
function mute() {
  recording.muted = !recording.muted
  for (const el of document.querySelectorAll('[data-voice]'))
    el.textContent = recording.muted ? '配音關閉' : '配音開啟'
}
for (const el of document.querySelectorAll('[data-voice]')) el.onclick = mute
export function skip() {
  if (!shot) return
  recording.pause()
  shot = null
  panel.hidden = true
  $('main').classList.remove('filming')
  finish()
}
function next() {
  if (!queue.length) return skip()
  const [id, angle, speaker, text] = queue.shift()
  elapsed = 0
  limit = Math.max(2.8, text.length * 0.26)
  shot = { angle, progress: 0 }
  $('#cinema b').textContent = speaker
  $('#cinema p').textContent = text
  $('#next').hidden = !queue.length
  play(id)
}
$('#skip').onclick = skip
$('#next').onclick = next
export function film(game, kind, done) {
  const { level, pilot, boss } = game
  const unit = pilots[pilot],
    stage = stages[level]
  const title = '任務 ' + String(level + 1).padStart(2, '0') + '　' + stage.name
  if (kind === 'start') {
    queue = [
      ['launch' + pilot, 'close', unit.name, launches[pilot]],
      ['intro' + level, 'wide', title, stage.intro],
    ]
  } else if (kind === 'boss') {
    const line = level === 9 ? finalComms[boss.phase] : transmissions[level]
    queue = [['boss' + (level + boss.phase), 'boss', ...line.split('　')]]
  } else {
    queue = [['result' + level, 'return', level === 9 ? '終章・黎明' : title, stage.result]]
    if (level === 9) queue.push(['end' + pilot, 'close', unit.name, unit.line])
  }
  panel.hidden = false
  $('main').classList.add('filming')
  finish = done
  next()
}
export function filming() {
  return !!shot
}
export function cameraShot(dt) {
  if (!shot) return null
  elapsed += dt
  const playing =
    !recording.paused &&
    Number.isFinite(recording.duration) &&
    recording.duration > 0 &&
    !recording.error
  const time = playing ? recording.currentTime : elapsed
  const duration = playing ? recording.duration : limit
  shot.progress = Math.min(time / duration, 1)
  $('#cinema i').style.transform = 'scaleX(' + shot.progress + ')'
  if (recording.ended || (!playing && elapsed >= limit) || elapsed > duration + 3) next()
  return shot
}
