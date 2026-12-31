import { dialogueMix, enableSound, sound } from './audio.js'
import guides from './dialogue.json'
import { stages, pilots, launches, transmissions, finalComms } from './campaign.js'

// Vite's library build embeds every spoken line in the standalone HTML.
const voice = import.meta.glob('./voice/*.mp3', { eager: true, query: '?url', import: 'default' })
const recording = new Audio()
let speed = 1
export function setDelivery(rate) {
  speed = rate
  recording.defaultPlaybackRate = rate
  recording.playbackRate = rate
}
recording.addEventListener('playing', () => dialogueMix(recording, true))
for (const event of ['pause', 'ended', 'error'])
  recording.addEventListener(event, () => dialogueMix(recording, false))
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
  recording.playbackRate = speed
  recording.play().catch(() => {}) // Timed captions also work if playback is blocked.
}
$('#options').addEventListener('close', () => recording.pause())
let sampler = 0
$('#sample-voice').onclick = () => {
  enableSound()
  play('launch' + sampler)
  sampler = (sampler + 1) % pilots.length
}
$('#sample-sound').onclick = () => {
  enableSound()
  sound('cannon')
}
$('#log').addEventListener('close', () => recording.pause())
$('#narrate').onclick = () => play('prologue')
export function setVoice(enabled) {
  recording.muted = !enabled
  if (!recording.paused) dialogueMix(recording, true)
  for (const el of document.querySelectorAll('[data-voice]'))
    el.textContent = recording.muted ? '配音關閉' : '配音開啟'
}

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
  shot = { angle, progress: 0, guide: guides[id], opening: 0 }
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
  if (shot.guide) {
    const frame = time * 25
    const i = Math.floor(frame)
    const a = parseInt(shot.guide[i] || '0', 16),
      b = parseInt(shot.guide[i + 1] || '0', 16)
    shot.opening = playing ? (a + (b - a) * (frame - i)) / 15 : 0
  }
  shot.progress = Math.min(time / duration, 1)
  $('#cinema i').style.transform = 'scaleX(' + shot.progress + ')'
  if (recording.ended || (!playing && elapsed >= limit) || elapsed > duration / speed + 3) next()
  return shot
}
