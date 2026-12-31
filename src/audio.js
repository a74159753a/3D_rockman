let audio, noise, bus, mix, dialogue
let effectsVolume = 0.8,
  speaking = false

export function setMix(volume, talking = speaking) {
  effectsVolume = volume
  speaking = talking
  if (mix) mix.gain.setTargetAtTime(volume * (talking ? 0.32 : 1), audio.currentTime, 0.04)
}

// The HTML audio element still works on its own when Web Audio is blocked.
export function dialogueMix(recording, active) {
  if (!dialogue && active && audio?.state === 'running') {
    try {
      const warmth = audio.createBiquadFilter()
      warmth.type = 'peaking'
      warmth.frequency.value = 230
      warmth.Q.value = 0.8
      warmth.gain.value = 1.75
      const presence = audio.createBiquadFilter()
      presence.type = 'peaking'
      presence.frequency.value = 3100
      presence.gain.value = 1.45
      const deEss = audio.createBiquadFilter()
      deEss.type = 'highshelf'
      deEss.frequency.value = 6200
      deEss.gain.value = -2.8
      const compressor = audio.createDynamicsCompressor()
      compressor.threshold.value = -16
      compressor.ratio.value = 2
      compressor.knee.value = 10
      compressor.release.value = 0.16
      warmth.connect(presence).connect(deEss).connect(compressor).connect(audio.destination)
      dialogue = audio.createMediaElementSource(recording)
      dialogue.connect(warmth)
    } catch (error) {
      console.warn('使用原始配音', error)
    }
  }
  setMix(effectsVolume, active && !recording.muted)
}
let unavailable = false
export function enableSound() {
  if (unavailable) return
  try {
    startAudio()
  } catch (error) {
    unavailable = true
    audio = null
    console.warn('音效無法啟動，繼續遊戲', error)
  }
}
function startAudio() {
  if (!window.AudioContext) return
  if (!audio) {
    audio = new AudioContext()
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    bus = audio.createDynamicsCompressor()
    mix = audio.createGain()
    mix.gain.value = effectsVolume
    bus.connect(mix).connect(audio.destination)
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {})
}
function layer(wave, from, to, duration, volume, delay = 0, attack = 0.003) {
  const start = audio.currentTime + delay
  const gain = audio.createGain()
  const hiss = wave === 'noise'
  const source = hiss ? audio.createBufferSource() : audio.createOscillator()
  const node = hiss ? audio.createBiquadFilter() : source
  if (hiss) {
    node.type = 'bandpass'
    source.buffer = noise
    source.connect(node)
  } else node.type = wave
  node.frequency.setValueAtTime(from, start)
  node.frequency.exponentialRampToValueAtTime(to, start + duration)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(volume, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  node.connect(gain).connect(bus)
  if (hiss) source.start(start, Math.random() * Math.max(0, 1 - duration))
  else source.start(start)
  source.stop(start + duration)
}
const basic = {
  jump: [280, 670, 0.14],
  dash: [460, 65, 0.14],
  collect: [990, 1740, 0.115],
  hurt: [156, 38, 0.3],
  won: [523, 1046, 0.5],
  charged: [490, 1680, 0.45],
}
export function sound(type, detail) {
  if (!audio) return
  switch (type) {
    case 'land':
      layer('sine', 120, 41, 0.19, 0.2)
      layer('noise', 1700, 240, 0.13, 0.28)
      layer('noise', 3700, 810, 0.08, 0.14, 0.038)
      break
    case 'hit':
      layer('noise', 5800, 640, 0.11, 0.31)
      layer('sine', 180, 73, 0.08, 0.14)
      layer('sine', 1730 + Math.random() * 260, 1420, 0.16, 0.048)
      break
    case 'explode':
      layer('noise', 3100, 66, 0.79, 0.77)
      layer('sine', 160, 24, 0.74, 0.56)
      layer('noise', 340, 53, 0.98, 0.67, 0.067)
      for (let i = 0; i < 4; i++) layer('noise', 5200, 430, 0.15, 0.17, 0.13 + i * 0.073)
      break
    case 'warning':
      layer('sine', 680, 430, 0.16, 0.082)
      layer('sine', 785, 620, 0.1, 0.065, 0.12)
      break
    case 'break':
      layer('noise', 7400, 160, 0.38, 0.52)
      layer('triangle', 320, 1540, 0.33, 0.19)
      break
    case 'rage':
      layer('sawtooth', 100, 45, 0.54, 0.12)
      layer('noise', 240, 1710, 0.63, 0.3)
      break
    case 'special':
      if (detail === 0) {
        layer('sine', 380, 38, 0.7, 0.48)
        layer('noise', 5200, 250, 0.55, 0.66)
        layer('triangle', 2300, 95, 0.35, 0.18, 0.025)
      } else if (detail === 1) {
        layer('noise', 8200, 240, 0.48, 0.69, 0, 0.04)
        layer('sine', 1480, 420, 0.4, 0.13)
        layer('noise', 4800, 120, 0.37, 0.52, 0.08)
      } else {
        for (let i = 0; i < 3; i++) {
          layer('noise', 7400, 1030, 0.14, 0.52, i * 0.045)
          layer('triangle', 520 + 110 * i, 62, 0.12, 0.22, i * 0.045)
        }
      }
      break
    case 'fire':
    case 'cannon': {
      const big = type === 'cannon'
      layer('sine', big ? 166 : 320, 32, big ? 0.8 : 0.3, 0.46)
      layer('noise', 3400, 120, big ? 0.68 : 0.24, 0.57)
      layer('triangle', big ? 1160 : 890, 110, big ? 0.41 : 0.17, 0.14)
      layer('noise', 4800, 230, 0.1, 0.34, 0.021)
      if (big) {
        layer('noise', 860, 70, 0.89, 0.51, 0.037)
        layer('sine', 88, 27, 0.61, 0.27, 0.12)
      }
      break
    }
    case 'pistol':
      layer('sine', 221, 53, 0.09, 0.19)
      layer('noise', 7800, 940, 0.117, 0.46)
      layer('triangle', 465, 68, 0.109, 0.19)
      layer('noise', 3700, 2100, 0.064, 0.16, 0.042)
      break
    case 'slash': {
      const pitch = [0, 1, 1.14, 1.33, 1.47, 0.72][detail]
      layer('noise', 5800 * pitch, 175, 0.33, 0.62, 0, 0.035)
      layer('sawtooth', 920 * pitch, 124, 0.22, 0.064)
      layer('sine', 2380 * pitch, 1980 * pitch, 0.38, 0.044, 0.023)
      if (detail === 5) {
        layer('sine', 180, 34, 0.55, 0.41)
        layer('noise', 980, 78, 0.56, 0.6, 0.04)
      }
      break
    }
    default:
      if (!basic[type]) return
      layer('triangle', ...basic[type], 0.103)
      if (type === 'hurt') layer('noise', 2900, 160, basic[type][2] * 1.5, 0.42)
  }
}
