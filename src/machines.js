import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const dark = 0x17202b,
  silver = 0xafc1c9,
  steel = 0x485567,
  brass = 0xb47535,
  hot = 0xff4914
const paint = [
  0x527ba1, 0x9c3213, 0x12667a, 0xcadcee, 0x43702c, 0x504088, 0xba661c, 0x643679, 0xd6dbda, 0x841b30,
]
const round = new RoundedBoxGeometry(1, 1, 1, 1, 0.13)
const diamond = new T.OctahedronGeometry(0.5)

// Dimensions are in world units. Build both sides before combining the static meshes.
export function machine(root, level, light, { mesh, group, cyl, orb, cable }) {
  const coat = paint[level]
  let p = root
  const nozzles = []
  const plate = (x, y, z, w, h, d, c = coat, a = 0) => {
    mesh(p, round, c, x, y, z, w, h, d).rotation.z = a
  }
  const shell = (x, y, z, w, h, d, c = coat) => orb(p, c, x, y, z, w, h, d)
  const line = (x, y, z, w, h, a = 0, c = light) =>
    (mesh(p, round, c, x, y, z, w, h, 0.045, true).rotation.z = a)
  const spike = (x, y, z, r, h, a, c = coat, lit = false) => {
    cyl(p, c, x, y, z, r, h, 0.01, 6, lit).rotation.z = a
  }
  const gem = (x, y, z, w, h, a, c = light) => {
    mesh(p, diamond, c, x, y, z, w, h, w).rotation.z = a
  }
  const disc = (x, y, z, r, c = steel, d = 0.092, lit = false) => {
    cyl(p, c, x, y, z, r, d, 1, 24, lit).rotation.x = Math.PI / 2
  }
  const wire = (points, r = 0.035, c = steel) => cable(p, c, points, r)
  function pair(fn) {
    const parent = p
    for (const s of [-1, 1]) {
      p = group(parent)
      p.scale.x = s
      fn()
    }
    p = parent
  }
  function hub(x, y, z, r, fan = 0) {
    disc(x, y, z, r, dark, 0.24)
    disc(x, y, z + 0.13, r * 0.96, silver)
    disc(x, y, z + 0.18, r * 0.86, dark)
    if (r > 0.23)
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * i) / 4
        disc(x + 0.908 * r * Math.cos(a), y + 0.908 * r * Math.sin(a), z + 0.178, 0.022, dark, 0.02)
      }
    for (let i = 0; i < fan; i++) {
      const a = (i * Math.PI * 2) / fan
      plate(
        x - Math.sin(a) * r * 0.57,
        y + Math.cos(a) * r * 0.57,
        z + 0.235,
        r * 0.21,
        r * 0.54,
        0.05,
        i % 2 ? steel : silver,
        a - 0.48,
      )
    }
    disc(x, y, z + 0.25, r * (fan ? 0.31 : 0.63), light, 0.045, true)
    disc(x, y, z + 0.28, r * 0.23, fan ? brass : 0xfffbe0, 0.035, !fan)
  }
  function drill(x, y, z, r, h, a) {
    const parent = p
    p = group(p, x, y, z)
    p.rotation.z = a
    for (let j = 0; j < 5; j++) {
      const b = 1 - j * 0.2
      cyl(p, j % 2 ? steel : silver, 0, (j - 2) * h * 0.18, 0, r * b, h * 0.26, 0.07 + 0.53 * b, 10)
      cyl(p, brass, 0, (j - 2) * h * 0.18 - 0.09 * h, 0, r * b, h * 0.04)
    }
    p = parent
  }
  function stack(x, y, z, r, h) {
    cyl(p, dark, x, y, z, r, h)
    for (let i = -2; i <= 2; i++)
      cyl(p, i === 2 ? silver : brass, x, y + i * h * 0.19, z, r * 1.17, h * 0.09, 1, 16)
    cyl(p, light, x, y + h * 0.5, z, r * 0.85, 0.09, 1, 12, true)
  }
  function flame(x, y, z, h, a) {
    p.updateWorldMatrix(true, false)
    const pos = new T.Vector3(x, y, z).applyMatrix4(p.matrixWorld)
    nozzles.push([pos.x, pos.y, pos.z, h, p.scale.x * a])
  }
  function legs(n, claw = false) {
    for (let j = 0; j < n; j++) {
      const x = 0.45 + j * 0.16,
        y = 0.02 + j * 0.12,
        z = 0.24 - j * 0.18
      plate(x, y - 0.1, z, 0.5, 0.12, 0.14, steel, 0.63)
      disc(x + 0.17, y, z, 0.126, brass)
      spike(x + 0.27, y - 0.38, z, 0.105, 0.82 + y, Math.PI + 0.23, claw ? silver : coat)
    }
  }
  function visor(w, y = 0) {
    plate(0, y, 0.322, w, 0.235, 0.22, dark)
    line(0, y, 0.44, w * 0.79, 0.066)
  }
  function feathers(n, a) {
    for (let i = 0; i < n; i++) {
      const x = 0.68 - i * 0.055,
        y = 0.28 - i * 0.174
      spike(x, y, 0, 0.171, 1.32 - i * 0.145, a - i * 0.12, i % 2 ? silver : coat)
      line(x, y, 0.114, 0.68 - i * 0.06, 0.026, a + Math.PI / 2 - i * 0.12)
    }
  }
  function patrol(kind) {
    switch (3 * level + kind) {
      case 0: // Ducted wind observer
        plate(0, 0, 0, 0.93, 0.48, 0.56)
        hub(0, 0, 0.21, 0.248)
        pair(() => {
          hub(0.71, 0.099, -0.13, 0.407, 9)
          plate(0.36, 0.25, 0, 0.15, 0.55, 0.22, silver, -0.44)
        })
        break
      case 1:
        cyl(p, steel, 0, -0.5, 0, 0.49, 0.71, 0.6)
        plate(0, -0.68, 0, 1.34, 0.29, 0.88)
        hub(0, 0.15, 0, 0.66, 13)
        pair(() => {
          stack(0.614, -0.2, 0, 0.124, 0.56)
          plate(0.51, 0.23, 0, 0.16, 0.98, 0.25, coat, -0.26)
        })
        break
      case 2:
        shell(0, 0, 0, 0.72, 0.89, 0.73, dark)
        visor(0.63)
        spike(0, -0.275, 0.33, 0.17, 0.49, Math.PI, brass)
        pair(() => feathers(4, -0.94))
        break
      case 3: // Suspended crucible
        cyl(p, hot, 0, 0, 0, 0.36, 0.68, 1.24, 16, true)
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6
          plate(0.45 * Math.sin(a), 0, 0.45 * Math.cos(a), 0.067, 0.72, 0.062, steel)
          for (const s of [-1, 1])
            shell(0.48 * Math.sin(a), s * 0.32, 0.48 * Math.cos(a), 0.059, 0.059, 0.059, silver)
        }
        for (const s of [-1, 1]) cyl(p, steel, 0, 0.34 * s, 0, 0.48, 0.15)
        flame(0, 0.57, 0, 0.85, -0.19)
        stack(0, -0.44, 0, 0.21, 0.24)
        pair(() => {
          wire(
            [
              [0.41, 0.36, 0],
              [0.65, 0.06, 0],
              [0.39, -0.36, 0],
            ],
            0.066,
          )
          flame(0.21, -0.56, 0.02, 0.54, Math.PI)
        })
        break
      case 4:
        plate(0, -0.22, 0, 1.29, 0.62, 0.8)
        plate(0, -0.56, 0, 1.57, 0.52, 0.65, dark)
        for (let i = -2; i <= 2; i++) hub(i * 0.294, -0.555, 0.246, 0.15)
        pair(() => {
          stack(0.51, 0.23, 0, 0.18, 0.76)
          flame(0.51, 0.84, 0, 0.72, -0.12)
          wire(
            [
              [0.52, 0.26, 0.1],
              [0.78, 0.04, 0.15],
              [0.64, -0.31, 0.24],
            ],
            0.045,
            steel,
          )
        })
        hub(0, 0.02, 0.26, 0.395)
        disc(0, 0.02, 0.57, 0.161, hot, 0.06, true)
        disc(0, 0.02, 0.604, 0.115, dark, 0.025)
        disc(0, 0.02, 0.623, 0.077, 0xffcd87, 0.02, true)
        break
      case 5:
        gem(0, 0, 0, 0.91, 1.12, 0, steel)
        visor(0.54)
        pair(() => {
          spike(0.58, 0.32, 0, 0.234, 1.31, -0.87)
          hub(0.41, 0.131, 0.11, 0.143)
          for (let i = 0; i < 3; i++) {
            stack(0.42 + i * 0.157, 0.084 + i * 0.149, 0, 0.085, 0.36)
            flame(0.42 + i * 0.16, -0.43 + i * 0.15, 0.04, 1.03 - i * 0.13, 3.11)
          }
        })
        break
      case 6: // Hydrostatic bell
        shell(0, 0.24, 0, 1.39, 0.95, 1.04)
        cyl(p, light, 0, 0.035, 0, 0.64, 0.074, 1, 20, true)
        for (let j = -2; j <= 2; j++)
          wire(
            [
              [j * 0.23, 0.1, 0],
              [j * 0.21 - 0.12, -0.42, 0.22],
              [j * 0.27 + 0.13, -0.93 + 0.06 * j * j, 0],
            ],
            0.054,
            j % 2 ? silver : light,
          )
        hub(0, 0.24, 0.39, 0.18)
        break
      case 7:
        shell(0, -0.01, 0, 1.25, 0.82, 0.88)
        visor(0.72)
        pair(() => {
          legs(3)
          disc(0.89, 0.25, 0.03, 0.285, coat)
          for (const s of [-1, 1]) spike(0.88 + s * 0.126, 0.47, 0.06, 0.131, 0.56, s * 0.26, silver)
        })
        break
      case 8:
        shell(0, 0, 0, 0.61, 0.44, 1.31)
        visor(0.5, 0.11)
        pair(() => {
          gem(0.633, 0, 0, 0.46, 1.54, -1.25, coat)
          for (let i = 0; i < 4; i++) line(0.36 + i * 0.12, -0.07 + i * 0.045, 0.23, 0.043, 0.23, -0.31)
        })
        wire(
          [
            [0, 0, -0.3],
            [0.14, -0.56, -0.6],
            [-0.28, -1.02, -0.81],
          ],
          0.045,
          light,
        )
        break
      case 9:
        shell(0, 0, 0, 0.64, 0.83, 0.77, steel)
        drill(0, -0.6, 0, 0.183, 0.65, Math.PI)
        hub(0, 0.036, 0.24, 0.254)
        pair(() => {
          gem(0.55, 0.28, 0, 0.36, 1.42, -0.97)
          gem(0.52, -0.03, 0, 0.23, 0.96, -1.84, coat)
        })
        break
      case 10:
        plate(0, -0.6, 0, 1.44, 0.45, 0.87, steel)
        for (let i = -2; i <= 2; i++)
          gem(
            0.301 * i,
            0.06 - 0.059 * i * i,
            0,
            0.58,
            1.97 - 0.13 * i * i,
            -i * 0.32,
            i % 2 ? 0x568acd : coat,
          )
        hub(0, -0.25, 0.32, 0.254)
        break
      case 11:
        shell(0, 0, 0, 1.04, 1.04, 0.77)
        visor(0.81)
        pair(() => {
          spike(0.37, 0.542, 0, 0.216, 0.72, -0.36)
          legs(1, true)
          gem(0.5, -0.24, 0.21, 0.28, 0.94, 0.4, 0x5387ac)
          spike(0.21, -0.39, 0.39, 0.104, 0.45, 3.2, silver)
        })
        break
      case 12:
        shell(0, 0, 0, 0.94, 1.1, 0.88, brass)
        pair(() => {
          for (let i = 0; i < 3; i++)
            gem(0.39 + i * 0.096, 0.37 - i * 0.21, 0.12, 0.3, 1.04, -0.62 - 0.41 * i, coat)
        })
        for (let i = -1; i <= 1; i++) hub(i * 0.194, 0.09 - (i % 2) * 0.139, 0.36, 0.134)
        break
      case 13:
        cyl(p, coat, 0, -0.35, 0, 0.61, 0.93, 0.45)
        shell(0, 0.18, 0, 1.26, 0.94, 0.86, 0x873335)
        pair(() => {
          for (let i = 0; i < 4; i++)
            spike(0.37 + i * 0.106, -0.04 + i * 0.13, 0, 0.156, 0.99, -1.51 + i * 0.44, coat)
          for (let i = 0; i < 3; i++) spike(0.09 + i * 0.15, 0.09, 0.41, 0.079, 0.312, Math.PI, silver)
        })
        line(0, 0.218, 0.47, 0.94, 0.073)
        break
      case 14:
        gem(0, 0.29, 0, 0.74, 0.69, 0, coat)
        visor(0.6, 0.31)
        shell(0, -0.216, 0, 0.491, 0.92, 0.52, steel)
        pair(() => {
          wire(
            [
              [0.1, 0, 0],
              [0.52, 0.46, 0],
              [0.81, 0.28, 0],
            ],
            0.071,
            coat,
          )
          spike(0.67, -0.229, 0.12, 0.176, 1.17, 2.82, silver)
          line(0.57, -0.156, 0.21, 0.04, 0.65, -0.31)
        })
        break
      case 15:
        gem(0, 0, 0, 0.74, 1.52, 0, coat)
        hub(0, 0, 0.26, 0.251)
        pair(() => {
          stack(0.55, 0.04, 0, 0.169, 0.89)
          wire(
            [
              [0.14, -0.3, 0],
              [0.39, -0.67, 0],
              [0.55, -0.29, 0],
            ],
            0.049,
            brass,
          )
        })
        break
      case 16:
        plate(0, -0.57, 0, 1.24, 0.51, 0.87)
        stack(0, 0.058, 0, 0.263, 1.02)
        shell(0, 0.66, 0, 0.663, 0.663, 0.663, silver)
        pair(() => {
          stack(0.51, -0.14, 0, 0.133, 0.6)
          wire(
            [
              [0, 0.72, 0.2],
              [0.34, 0.45, 0.236],
              [0.27, 0.34, 0.31],
              [0.53, 0.14, 0.11],
            ],
            0.03,
            light,
          )
        })
        break
      case 17:
        shell(0, 0, 0, 0.92, 0.78, 0.72)
        hub(0, 0, 0.25, 0.29)
        pair(() => {
          legs(3, true)
          spike(0.47, 0.413, 0, 0.13, 0.86, -0.74, brass)
          shell(0.76, 0.71, 0, 0.202, 0.202, 0.202, light)
        })
        break
      case 18:
        hub(0, 0, 0.08, 0.53, 7)
        for (let j = 0; j < 12; j++) {
          const a = (j * Math.PI) / 6
          spike(
            -0.593 * Math.sin(a),
            0.593 * Math.cos(a),
            0,
            0.16,
            0.52,
            a - 0.51,
            j % 2 ? silver : coat,
          )
        }
        break
      case 19:
        plate(0, -0.49, 0, 1.43, 0.65, 0.73)
        visor(0.73, -0.398)
        drill(0, 0.39, 0, 0.476, 1.21, 0.13)
        pair(() => stack(0.627, -0.21, 0, 0.14, 0.78))
        break
      case 20:
        shell(0, 0, 0, 1.16, 0.71, 0.85)
        visor(0.69)
        pair(() => legs(2))
        wire(
          [
            [0, 0, -0.29],
            [0.67, 0.61, -0.25],
            [0.29, 0.85, 0],
            [-0.34, 0.8, 0.13],
          ],
          0.118,
          brass,
        )
        drill(-0.52, 0.59, 0.124, 0.193, 0.78, 2.44)
        break
      case 21:
        gem(0, 0, 0, 1.01, 1.42, 0, coat)
        hub(0, 0, 0.37, 0.235)
        pair(() => {
          for (let j = 0; j < 3; j++) {
            plate(0.63 + j * 0.169, 0.26 - j * 0.213, 0, 0.128, 0.76, 0.22, steel, 0.37)
            line(0.63 + j * 0.169, 0.26 - j * 0.213, 0.12, 0.055, 0.58, 0.37)
          }
        })
        break
      case 22:
        plate(0, -0.72, 0, 1.25, 0.21, 0.62, steel)
        for (let j = -1; j <= 1; j++) {
          plate(j * 0.43, 0, 0, 0.369, 1.93 - 0.7 * Math.abs(j), 0.33, coat, -j * 0.24)
          line(j * 0.43, 0, 0.19, 0.04, 1.69 - 0.7 * Math.abs(j), -j * 0.24)
        }
        break
      case 23:
        for (let j = 0; j < 4; j++) {
          const a = (Math.PI * j) / 2 + 0.4
          gem(-Math.sin(a) * 0.581, Math.cos(a) * 0.581, 0, 0.43, 1.37, a + 0.475, j % 2 ? light : coat)
        }
        hub(0, 0, 0.109, 0.351, 6)
        break
      case 24:
        cyl(p, coat, 0, 0, 0, 0.35, 0.92)
        hub(0, 0, 0.269, 0.202)
        pair(() => {
          plate(0.78, 0, 0, 0.864, 0.642, 0.089, 0x1e3465)
          for (let i = 0; i < 5; i++) line(0.39 + i * 0.198, 0, 0.058, 0.015, 0.644, 0, silver)
        })
        break
      case 25:
        plate(0, -0.57, 0, 1.38, 0.51, 0.65)
        stack(0, -0.09, 0, 0.254, 0.61)
        cyl(p, coat, 0, 0.39, 0, 0.21, 0.553, 3.42, 24)
        spike(0, 0.65, 0, 0.1, 0.54, 0, brass)
        pair(() => hub(0.426, -0.559, 0.331, 0.184))
        break
      case 26:
        pair(() => {
          cyl(p, coat, 0.263, 0, 0, 0.21, 1.06)
          spike(0.263, 0.73, 0, 0.214, 0.47, 0, dark)
          spike(0.529, -0.29, 0, 0.141, 0.69, -0.39, steel)
          flame(0.263, -0.76, 0, 0.49, Math.PI)
        })
        visor(0.88)
        break
      case 27:
        hub(0, 0, 0, 0.51)
        pair(() => {
          for (let i = 0; i < 3; i++)
            gem(0.73 - i * 0.086, 0, -i * 0.15, 0.207, 1.82 - i * 0.4, 0.44, coat)
        })
        break
      case 28:
        plate(0, -0.57, 0, 1.34, 0.51, 0.58, dark)
        pair(() => {
          stack(0.44, 0, 0, 0.16, 1.19)
          spike(0.44, 0.69, 0, 0.203, 0.633, 0, coat)
        })
        gem(0, 0, 0.16, 0.59, 1.38, 0, light)
        break
      case 29:
        gem(0, 0, 0, 0.97, 1.58, 0, dark)
        visor(0.61)
        pair(() => {
          feathers(3, -0.76)
          spike(0.34, -0.38, 0.24, 0.143, 0.86, 2.84, coat)
          spike(0.16, 0.63, 0, 0.11, 0.69, -0.22, brass)
        })
    }
  }
  return { nozzles, patrol, pair, plate, shell, spike, gem, line, wire, flame, hub, drill, stack, coat }
}

export function bossBody(kit, level, phase, light) {
  const { pair, plate, shell, spike, gem, line, wire, flame, hub, drill, stack, coat } = kit
  switch (level) {
    case 0:
      shell(0, 0, 0, 1.76, 1.99, 1.66)
      pair(() => {
        for (let j = 0; j < 4; j++)
          spike(
            0.26 + j * 0.206,
            0.98 - j * 0.17,
            0,
            0.231,
            1.26,
            -0.32 - j * 0.25,
            j % 2 ? coat : silver,
          )
        for (let i = 0; i < 3; i++)
          spike(0.51 + i * 0.153, -0.774, 0.1, 0.103, 0.73, Math.PI - 0.22, brass)
      })
      break
    case 1:
      plate(0, 0, 0, 2.14, 2.19, 1.62, dark)
      stack(0, 1.078, 0, 0.41, 0.74)
      flame(0, 1.689, 0, 1.57, 0.12)
      pair(() => {
        stack(0.694, 0.788, 0, 0.234, 1.04)
        flame(0.72, 1.938, 0, 1.14, -0.12)
        flame(1.22, 1.714, 0, 0.878, -0.11)
        plate(0.898, -0.041, 0.77, 0.33, 1.62, 0.41)
        hub(0.925, -0.704, 0.925, 0.188)
        for (let i = 0; i < 4; i++) line(0.915, 0.51 - i * 0.218, 0.99, 0.219, 0.065, 0.3, hot)
      })
      break
    case 2:
      shell(0, 0, 0, 3.16, 1.34, 1.6)
      pair(() => {
        gem(0.822, 0.33, 0, 0.66, 1.66, -1.31, steel)
        wire(
          [
            [0.66, -0.3, 0.24],
            [0.83, -0.97, 0.27],
            [0.31, -1.29, 0.09],
            [0.69, -1.88, 0],
          ],
          0.065,
          light,
        )
      })
      spike(0, 0.642, 0, 0.28, 0.98, 0.22)
      break
    case 3:
      shell(0, 0, 0, 1.98, 1.82, 1.61)
      pair(() => {
        for (let j = 0; j < 5; j++)
          gem(
            0.61 + j * 0.109,
            0.83 - j * 0.27,
            0.38,
            0.48,
            1.7,
            -0.45 - j * 0.54,
            j % 2 ? 0x466683 : coat,
          )
        spike(0.27, -0.69, 0.81, 0.154, 0.89, 3.05, silver)
      })
      break
    case 4:
      shell(0, 0, 0, 1.84, 1.97, 1.65, 0x471830)
      for (let i = 0; i < 11; i++) {
        const a = (i * Math.PI * 2) / 11,
          x = -Math.sin(a),
          y = Math.cos(a)
        gem(x * 0.98, y * 0.98, 0.31, 0.59, 1.35, a + 0.36, i % 2 ? coat : 0x943147)
        shell(0.888 * x, 0.888 * y, 0.623, 0.275, 0.275, 0.251, brass)
      }
      break
    case 5:
      plate(0, 0, 0, 1.28, 1.83, 1.33, dark)
      pair(() => {
        stack(0.71, 0.2, 0, 0.22, 2)
        spike(0.5, -0.93, 0.17, 0.39, 1.55, 3.48)
        wire(
          [
            [0.22, 0.89, 0.31],
            [0.53, 1.58, 0.12],
            [0.83, 1.28, 0.18],
            [1.069, 1.71, 0.07],
          ],
          0.044,
          light,
        )
      })
      break
    case 6:
      plate(0, 0, 0, 2.28, 1.72, 1.57)
      drill(0, 1.22, 0.13, 0.71, 1.39, 0)
      pair(() => {
        stack(0.95, 0.06, 0.67, 0.19, 1.25)
        spike(0.74, -0.79, 0.709, 0.213, 0.92, 2.89, silver)
      })
      break
    case 7:
      gem(0, 0, 0, 2.79, 3.12, 0.04, coat)
      pair(() => {
        for (let i = 0; i < 3; i++)
          plate(0.43 + i * 0.14, 0, 0.185, 0.082, 2.63 - i * 0.21, 0.42, i % 2 ? light : silver, 0.786)
      })
      break
    case 8:
      plate(0, 0, 0, 1.91, 2.24, 1.38)
      pair(() => {
        stack(0.72, -0.31, 0.61, 0.192, 1.78)
        hub(0.66, 0.83, 0.62, 0.276, 7)
        flame(0.716, -1.54, 0.65, 0.87, Math.PI)
      })
      break
    case 9:
      shell(0, 0, 0, 2.19, 2.26, 1.67, dark)
      pair(() => {
        for (let j = 0; j < 3 + phase; j++)
          gem(
            0.36 + j * 0.22,
            0.939 - j * 0.32,
            0.35,
            0.32,
            1.61,
            -0.24 - j * 0.52,
            j % 2 ? light : brass,
          )
        spike(0.44, -0.78, 0.76, 0.15, 0.98, 2.83, light)
      })
  }
}
