import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const pilots = [
  [
    'ray',
    '蓄能臂砲',
    '蓄力開砲',
    '右前臂的圓筒砲與肘部活塞相連。切到右側，暫停在開火瞬間，觀察砲管後坐與軀幹回正。',
    '#64deff',
  ],
  [
    'edge',
    '碧光劍',
    '上挑斬',
    '從身後收劍，轉腰向前上挑。轉到背面，觀察分節脊柱與肩甲如何跟著劍臂移動。',
    '#ffa895',
  ],
  [
    'kite',
    '雙脈衝槍',
    '懸停射擊',
    '右側碳黑、左側緋紅。小腿噴口隨膝關節改變方向，兩手錯開高度交替射擊。',
    '#ff838a',
  ],
]
const $ = (s) => document.querySelector(s)
const display = $('main'),
  notice = $('#notice'),
  canvas = $('canvas')
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(28, 1, 0.025, 50)
const render = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
render.setPixelRatio(Math.min(devicePixelRatio, 2))
render.toneMapping = T.ACESFilmicToneMapping
render.toneMappingExposure = 0.97
render.shadowMap.enabled = true
render.shadowMap.type = T.PCFSoftShadowMap
const room = new RoomEnvironment()
const pmrem = new T.PMREMGenerator(render)
scene.environment = pmrem.fromScene(room, 0.05).texture
room.dispose()
pmrem.dispose()
scene.environmentIntensity = 0.55
const key = new T.DirectionalLight(0xffedd7, 2.04)
key.position.set(-3, 5, 4)
key.castShadow = true
key.shadow.mapSize.set(1024, 1024)
Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -2, near: 0.1, far: 14 })
key.shadow.camera.updateProjectionMatrix()
key.shadow.normalBias = 0.003
key.shadow.bias = -0.00025
const rim = new T.DirectionalLight(0xc9deff, 3.1)
rim.position.set(3, 4, -3)
const fill = new T.DirectionalLight(0xe2f1ff, 0.73)
fill.position.set(3, 1, 4)
const floor = new T.Mesh(new T.PlaneGeometry(20, 20), new T.ShadowMaterial({ opacity: 0.22 }))
floor.rotation.x = -Math.PI / 2
floor.receiveShadow = true
scene.add(key, rim, fill, floor)
const controls = new OrbitControls(camera, canvas)
controls.minDistance = 0.45
controls.maxDistance = 10
controls.autoRotateSpeed = 1.4
controls.maxPolarAngle = Math.PI * 0.93
let dirty = true
const memo = []
let model,
  mixer,
  current,
  selected = 0,
  playing = true,
  pose = false,
  bones = false,
  view = 4
const slider = $('input')
const press = (el, value) => el.setAttribute('aria-pressed', String(value))
function reset(index) {
  view = index
  const close = index === 3
  const span = close ? 0.74 : pose ? (selected === 1 ? 3.04 : 2.69) : 2.35
  const width = close ? 0.69 : pose ? (selected === 1 ? 2.88 : 2.03) : 1.38
  const dist = (Math.max(span, width / camera.aspect) * 0.5) / Math.tan((camera.fov * Math.PI) / 360)
  const angle = [0, -Math.PI / 2, Math.PI, -0.42, -0.56][index]
  const height = close ? [1.66, 1.54, 1.61][selected] : pose ? (selected === 1 ? 1.18 : 1.06) : 0.94
  controls.target.set(0, height, 0)
  camera.position.set(dist * Math.sin(angle), height + dist * 0.045, dist * Math.cos(angle))
  controls.update()
}
function size() {
  dirty = true
  const { clientWidth: w, clientHeight: h } = display
  render.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  reset(view)
}
new ResizeObserver(size).observe(display)
size()
function setPlaying(value) {
  playing = value
  $('#play').textContent = value ? 'Ⅱ' : '▶'
  $('#play').setAttribute('aria-label', value ? '暫停' : '播放')
}
function animate(skill) {
  if (!model) return
  pose = skill
  mixer.stopAllAction()
  const clip = model.animations.find((c) => (c.name !== 'Idle') === skill)
  current = mixer.clipAction(clip).reset().play()
  press($('#idle'), !pose)
  press($('#skill'), pose)
  mixer.update(0)
  setPlaying(true)
  reset(skill && view === 4 ? 1 : view)
}
function skeleton() {
  press($('#bones'), bones)
  if (model) model.helper.visible = bones
}
async function load(index) {
  const name = pilots[index][0]
  const loader = new GLTFLoader()
  const bytes = window.crew
    ? Uint8Array.from(atob(window.crew[name]), (v) => v.charCodeAt(0))
    : new Uint8Array(await (await fetch('../../art/characters/' + name + '.glb')).arrayBuffer())
  const url = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }))
  const glb = await loader.parseAsync(bytes.buffer, '')
  let tris = 0,
    rig
  glb.scene.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = true
    o.receiveShadow = true
    o.frustumCulled = false
    tris += o.geometry.index.count / 3
    rig = o.skeleton
  })
  const helper = new T.SkeletonHelper(glb.scene)
  helper.material.depthTest = false
  helper.material.depthWrite = false
  helper.renderOrder = 5
  helper.material.vertexColors = false
  helper.material.color.setHex(0x00ebff)
  helper.material.toneMapped = false
  return { ...glb, url, helper, tris, count: rig.bones.length, mixer: new T.AnimationMixer(glb.scene) }
}
async function choose(index) {
  selected = index
  notice.hidden = false
  const [name, title, action, desc, color] = pilots[index]
  document.documentElement.style.setProperty('--accent', color)
  document.querySelectorAll('nav button').forEach((el, i) => press(el, i === index))
  if (model) scene.remove(model.scene, model.helper)
  model = current = null
  $('#save').removeAttribute('href')
  $('h1').textContent = title
  $('p').textContent = desc
  $('#skill').textContent = action
  notice.textContent = '載入模型中…'
  try {
    const result = await (memo[index] ??= load(index))
    if (index !== selected) return
    model = result
    $('#save').href = model.url
    $('#save').download = name + '.glb'
    $('#meta').textContent =
      name.toUpperCase() +
      '   /   ' +
      model.count +
      ' BONES   /   ' +
      model.tris.toLocaleString('en-US') +
      ' TRIS'
    scene.add(model.scene, model.helper)
    mixer = model.mixer
    skeleton()
    animate(pose)
    notice.hidden = true
  } catch (error) {
    memo[index] = null
    notice.textContent = '模型讀取失敗，請重新選擇角色。'
    console.error(error)
  }
}
function spin(value) {
  controls.autoRotate = value
  press($('#spin'), value)
}
document.querySelectorAll('nav button').forEach((el, i) => (el.onclick = () => choose(i)))
document.querySelectorAll('#views button').forEach(
  (el, i) =>
    (el.onclick = () => {
      spin(false)
      reset(i)
    }),
)
$('#play').onclick = () => setPlaying(!playing)
$('#skill').onclick = () => animate(true)
$('#idle').onclick = () => animate(false)
$('#bones').onclick = () => {
  bones = !bones
  skeleton()
}
$('#spin').onclick = () => spin(!controls.autoRotate)
slider.oninput = () => {
  if (!current) return
  setPlaying(false)
  current.time = Math.min(0.999999, slider.value / 1000) * current.getClip().duration
  mixer.update(0)
}
choose(0)
controls.addEventListener('change', () => {
  dirty = true
})
display.addEventListener('pointerdown', () => {
  dirty = true
})
document.addEventListener('click', () => {
  dirty = true
})
slider.addEventListener('input', () => {
  dirty = true
})
const clock = new T.Clock()
render.setAnimationLoop(() => {
  const dt = Math.min(0.08, clock.getDelta())
  if (!current) return
  if (playing) mixer.update(dt)
  controls.update(dt)
  slider.value = (1000 * current.time) / current.getClip().duration
  $('output').textContent = current.time.toFixed(2) + 's'
  if (playing || controls.autoRotate || dirty) {
    render.render(scene, camera)
    dirty = false
  }
})
