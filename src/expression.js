import guides from './dialogue.json' with { type: 'json' }

// Hand placed Mandarin syllable landmarks in the 25 Hz recording timeline.
// A vowel can change shape at constant loudness. "m" closes the lips for
// b/p/m even if the preceding vowel has not finished decaying.
const cues = {
  launch0:
    '3a 10e 17i 22u 26i 40m 43a 48m 51i 55a 59o 62e 68o 89o 94a 101i 107u 111a 115a 119u 122a 127i 130o',
  launch1: '4i 7o 11u 15i 30o 35i 40e 44a 49o 53i 57i 60e 74i 78i 81o 85e 90a 93m 95e',
  launch2:
    '3a 8e 14a 18e 22u 28i 45a 51i 56i 60o 63u 66m 69a 72m 75i 78a 82e 86a 91o 106e 110i 115u 120o 129e 133i',
  end0: '3e 8i 12o 17u 21e 26a 30i 35i 39u 42i 46a',
  end1: '3a 9a 14a 18e 23i 27m 30i 44m 47a 51o 55i 59i',
  end2: '3o 8i 12e 16e 34e 39i 44i 48a 52i 57i 61e 66e 70i',
}
const shapes = {
  a: [1, 0, 0.1],
  e: [0.69, 0, 0.36],
  i: [0.42, 0, 0.92],
  o: [0.82, 0.89, 0],
  u: [0.53, 1, 0],
  m: [0, 0, 0],
}
const frames = Object.fromEntries(
  Object.entries(cues).map(([id, line]) => [
    id,
    line.split(' ').map((token) => [Number(token.slice(0, -1)), shapes[token.at(-1)]]),
  ]),
)
const mix = (a, b, u) => a + (b - a) * u
const smooth = (t) => t * t * (3 - 2 * t)
export function expression(id, seconds) {
  const track = guides[id]
  const f = Math.max(0, seconds * 25)
  const n = Math.floor(f)
  const sample = (i) => parseInt(track?.[i] || '0', 16) / 15
  const strength = mix(sample(n), sample(n + 1), f - n) ** 0.67
  const marks = frames[id]
  if (!marks || !strength) return { opening: 0, round: 0, spread: 0 }
  let hi = marks.findIndex(([x]) => x >= f)
  if (hi < 0) hi = marks.length - 1
  const [start, a] = marks[Math.max(0, hi - 1)]
  const [end, b] = marks[hi]
  const u = end === start ? 0 : smooth(Math.min(1, (f - start) / (end - start)))
  const weight = (i) => strength * mix(a[i], b[i], u)
  return { opening: weight(0), round: weight(1), spread: weight(2) }
}

export function faceControls(root) {
  const parts = []
  root.traverse((mesh) => {
    if (mesh.morphTargetDictionary?.Open !== undefined) parts.push(mesh)
  })
  return ({ opening = 0, round = 0, spread = 0 } = {}, time = 0) => {
    const blink = Math.max(0, 1 - Math.abs((time % 3.63) - 2.22) / 0.105)
    for (const part of parts) {
      const { morphTargetDictionary: d, morphTargetInfluences: w } = part
      w[d.Open] = opening
      w[d.Round] = round
      w[d.Spread] = spread
      w[d.Blink] = smooth(blink)
    }
  }
}

// Canvas uses six portraits rendered with the same deformation targets.
export const portraitPoses = [
  {},
  { opening: 0.28 },
  { opening: 0.58 },
  { opening: 0.93 },
  { opening: 0.49, round: 0.92 },
  { opening: 0.38, spread: 0.84 },
]
export function portraitFrame({ opening = 0, round = 0, spread = 0 }) {
  if (opening < 0.105) return 0
  if (round > 0.38) return 4
  if (spread > 0.44) return 5
  return opening < 0.43 ? 1 : opening < 0.75 ? 2 : 3
}
