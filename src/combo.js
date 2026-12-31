import { cuts } from './weapons.js'

// Blender's GLB sampler starts at frame 1. Map each strike's gameplay
// contact time exactly to its authored key, including queued attacks.
const keys = [1, 18, 38, 55, 75, 104]
const contacts = [9, 26, 46, 65, 93]
export function comboTime(combo, remaining) {
  const i = combo - 1
  const { duration, contact } = cuts[i]
  const u = Math.min(1, Math.max(0, 1 - remaining / duration))
  const frame =
    u < contact
      ? keys[i] + ((contacts[i] - keys[i]) * u) / contact
      : contacts[i] + ((keys[i + 1] - contacts[i]) * (u - contact)) / (1 - contact)
  return frame / 60
}
