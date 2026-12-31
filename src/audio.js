let audio, noise, bus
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
    bus.connect(audio.destination)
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
  source.start(start)
  source.stop(start + duration)
}
const basic = {
  jump: [280, 670, 0.14],
  dash: [460, 65, 0.14],
  collect: [990, 1740, 0.115],
  hurt: [156, 38, 0.3],
  hit: [275, 97, 0.076],
  explode: [125, 29, 0.34],
  won: [523, 1046, 0.5],
  charged: [490, 1680, 0.45],
}
export function sound(type, detail) {
  if (!audio) return
  switch (type) {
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
      if (big) {
        layer('noise', 860, 70, 0.89, 0.51, 0.037)
        layer('sine', 88, 27, 0.61, 0.27, 0.12)
      }
      break
    }
    case 'pistol':
      layer('noise', 7800, 940, 0.117, 0.46)
      layer('triangle', 465, 68, 0.109, 0.19)
      layer('noise', 3700, 2100, 0.064, 0.16, 0.042)
      break
    case 'slash': {
      const pitch = [0, 1, 1.14, 1.33, 1.47, 0.72][detail]
      layer('noise', 5800 * pitch, 175, 0.33, 0.62, 0, 0.035)
      layer('sawtooth', 920 * pitch, 124, 0.22, 0.064)
      layer('sine', 2380 * pitch, 1980 * pitch, 0.38, 0.044, 0.023)
      if (detail === 5) layer('sine', 180, 34, 0.55, 0.41)
      break
    }
    default:
      if (!basic[type]) return
      layer('triangle', ...basic[type], 0.103)
      if (type === 'explode' || type === 'hurt' || type === 'hit')
        layer('noise', 2900, 160, basic[type][2] * 1.5, 0.42)
  }
}
