import { templeFinish } from '../../src/surface.js'
import { expression, faceControls } from '../../src/expression.js'
import launch0 from '../../src/voice/launch0.mp3?url'
import launch1 from '../../src/voice/launch1.mp3?url'
import launch2 from '../../src/voice/launch2.mp3?url'
import { softwareRenderer } from './software.js'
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
    '踏步轉腰，讓肩膀帶動劍鋒。選「五連斬」看下劈、橫收、上挑、橫掃與重劈，按 ½× 可慢放。',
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
  surface = $('#surface'),
  statusPanel = $('#status'),
  retry = $('#retry'),
  mode = $('#mode'),
  poster = $('#poster')
function report(message, canRetry = false) {
  notice.textContent = message
  statusPanel.hidden = false
  retry.hidden = !canRetry
}
let render,
  compat = false,
  firstFrame = false,
  request = 0,
  watchdog
function gpuRenderer() {
  const canvas = $('#gpu')
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true })
  if (
    !context ||
    !(
      context.getExtension('EXT_color_buffer_float') ||
      context.getExtension('EXT_color_buffer_half_float')
    )
  )
    return null
  const render = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true })
  render.debug.onShaderError = () => {
    throw new Error('WebGL 著色器無法執行')
  }
  render.setPixelRatio(Math.min(devicePixelRatio, 1.5))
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
  return render
}
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(28, 1, 0.025, 50)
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
const controls = new OrbitControls(camera, surface)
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
  pose = 0,
  bones = false,
  view = 4
const voice = new Audio()
let speaking = false
function stopVoice() {
  speaking = false
  voice.pause()
  press($('#talk'), false)
}
voice.onended = () => {
  if (speaking) {
    setPlaying(false)
    dirty = true
  }
}
const slider = $('input')
const press = (el, value) => el.setAttribute('aria-pressed', String(value))
function reset(index) {
  view = index
  const close = index === 3
  const span = close ? 0.48 : pose ? (selected === 1 ? 3.22 : 2.69) : 2.35
  const width = close ? 0.41 : pose ? (selected === 1 ? 3.55 : 2.03) : 1.38
  const dist = (Math.max(span, width / camera.aspect) * 0.5) / Math.tan((camera.fov * Math.PI) / 360)
  const angle = [0, -Math.PI / 2, Math.PI, -0.42, -0.56][index]
  const height = close ? [1.73, 1.61, 1.68][selected] : pose ? (selected === 1 ? 1.3 : 1.06) : 0.94
  const shift = pose && selected === 1 && !close ? 0.27 : 0
  controls.target.set(0, height, shift)
  camera.position.set(dist * Math.sin(angle), height + dist * 0.045, shift + dist * Math.cos(angle))
  controls.update()
}
function size() {
  dirty = true
  const { clientWidth: w, clientHeight: h } = display
  if (!render || !w || !h) return
  render.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  reset(view)
}
function useCompatibility() {
  if (compat) return
  compat = true
  mode.hidden = false
  mode.textContent = '相容模式'
  mode.disabled = true
  $('#gpu').hidden = true
  $('#cpu').hidden = false
  render?.dispose?.()
  scene.environment?.dispose()
  scene.environment = null
  render = softwareRenderer($('#cpu'))
  size()
}
mode.onclick = useCompatibility
$('#gpu').addEventListener('webglcontextlost', useCompatibility)

function setPlaying(value) {
  playing = value
  if (speaking) {
    if (!playing) voice.pause()
    else
      voice.play().catch(() => {
        if (speaking && voice.paused) {
          stopVoice()
          dirty = true
        }
      })
  }
  $('#play').textContent = value ? 'Ⅱ' : '▶'
  $('#play').setAttribute('aria-label', value ? '暫停' : '播放')
}
function animate(skill) {
  if (!model) return
  stopVoice()
  pose = selected === 1 ? skill : Math.min(skill, 1)
  mixer.stopAllAction()
  const name = ['Idle', ['Charge', 'RisingCut', 'HoverFire'][selected], 'FiveCuts'][pose]
  const clip = model.animations.find((c) => c.name === name)
  current = mixer.clipAction(clip).reset().play()
  press($('#idle'), !pose)
  press($('#skill'), pose === 1)
  press($('#combo'), pose === 2)
  mixer.update(0)
  setPlaying(true)
  reset(skill && view === 4 ? 1 : view)
}
function skeleton() {
  press($('#bones'), bones)
  if (model) model.helper.visible = bones
}
async function modelBytes(name) {
  const embedded = document.getElementById('data-' + name)
  if (!embedded) {
    const response = await fetch('../../art/characters/' + name + '.glb')
    if (!response.ok) throw new Error('找不到模型檔')
    return new Uint8Array(await response.arrayBuffer())
  }
  const text = embedded.textContent
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(text)
  // Do not materialize a JS array of ten million one-character strings.
  const bytes = new Uint8Array(
    (text.length / 4) * 3 - (text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0),
  )
  for (let i = 0; i < text.length; i += 65536) {
    const chunk = atob(text.slice(i, i + 65536))
    const start = (i / 4) * 3
    for (let j = 0; j < chunk.length; j++) bytes[start + j] = chunk.charCodeAt(j)
  }
  return bytes
}
async function load(index) {
  const name = pilots[index][0]
  const loader = new GLTFLoader()
  const bytes = await modelBytes(name)
  if (bytes.length < 20 || new DataView(bytes.buffer).getUint32(8, true) !== bytes.length)
    throw new Error('模型檔不完整')
  const glb = await loader.parseAsync(bytes.buffer, '')
  const url = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }))
  let tris = 0,
    rig
  glb.scene.traverse((o) => {
    if (!o.isMesh) return
    if (o.material.name === 'Face') templeFinish(o)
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
  return {
    ...glb,
    speak: faceControls(glb.scene),
    url,
    helper,
    tris,
    count: rig.bones.length,
    mixer: new T.AnimationMixer(glb.scene),
  }
}
async function choose(index) {
  const ticket = ++request
  stopVoice()
  selected = index
  clearTimeout(watchdog)
  firstFrame = false
  poster.hidden = false
  $('#stats').textContent = ''
  report('正在解讀模型與貼圖…')
  watchdog = setTimeout(() => {
    if (ticket !== request || firstFrame) return
    report('模型載入逾時。請重試，或重新下載完整 ZIP。', true)
  }, 20000)
  const [name, title, action, desc, color] = pilots[index]
  document.documentElement.style.setProperty('--accent', color)
  document.querySelectorAll('nav button').forEach((el, i) => press(el, i === index))
  if (model) scene.remove(model.scene, model.helper)
  model = current = null
  $('#save').removeAttribute('href')
  $('h1').textContent = title
  $('p').textContent = desc
  $('#skill').textContent = action
  $('#combo').hidden = index !== 1

  try {
    const result = await (memo[index] ??= load(index))
    if (ticket !== request) return
    model = result
    $('#save').href = model.url
    $('#save').download = name + '.glb'
    $('#stats').textContent =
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
    report('正在繪製第一格…')
    dirty = true
  } catch (error) {
    if (ticket !== request) return
    clearTimeout(watchdog)
    current = null
    memo[index] = null
    report('模型讀取失敗。請重試或重新下載完整 ZIP。', true)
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
$('#skill').onclick = () => animate(1)
$('#idle').onclick = () => animate(0)
$('#combo').onclick = () => animate(2)
$('#talk').onclick = () => {
  if (!model) return
  animate(0)
  spin(false)
  reset(3)
  speaking = true
  press($('#talk'), true)
  press($('#idle'), false)
  voice.src = [launch0, launch1, launch2][selected]
  voice.playbackRate = slow ? 0.5 : 1
  setPlaying(true)
}
let slow = false
$('#slow').onclick = () => {
  slow = !slow
  voice.playbackRate = slow ? 0.5 : 1
  press($('#slow'), slow)
}
$('#bones').onclick = () => {
  bones = !bones
  skeleton()
}
$('#spin').onclick = () => spin(!controls.autoRotate)
slider.oninput = () => {
  if (!current) return
  setPlaying(false)
  if (speaking && Number.isFinite(voice.duration))
    voice.currentTime = (slider.value * voice.duration) / 1000
  current.time = Math.min(0.999999, slider.value / 1000) * current.getClip().duration
  mixer.update(0)
}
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
function frame() {
  const dt = Math.min(0.1, clock.getDelta())
  if (!current) return
  if (playing) mixer.update(dt * (slow ? 0.5 : 1))
  controls.update(dt)
  if (!playing && !controls.autoRotate && !dirty) return
  const time = speaking ? voice.currentTime : current.time
  const duration = speaking ? voice.duration : current.getClip().duration
  model.speak(speaking ? expression('launch' + selected, time) : undefined, time)
  slider.value = duration ? (1000 * time) / duration : 0
  $('output').textContent = time.toFixed(2) + 's'
  try {
    render.render(scene, camera)
  } catch (error) {
    if (compat) throw error
    console.warn('WebGL 無法繪製，改用相容模式', error)
    useCompatibility()
    return
  }
  dirty = false
  if (!firstFrame) {
    firstFrame = true
    clearTimeout(watchdog)
    notice.textContent = ''
    statusPanel.hidden = true
    poster.hidden = true
  }
}
function loop() {
  try {
    frame()
    requestAnimationFrame(loop)
  } catch (error) {
    clearTimeout(watchdog)
    poster.hidden = false
    report('無法繪製模型。請重新載入展示間。', true)
    console.error(error)
  }
}
try {
  report('正在啟動 3D 畫面…')
  try {
    render = gpuRenderer()
  } catch (error) {
    console.warn('WebGL 啟動失敗', error)
  }
  if (!render) useCompatibility()
  mode.hidden = false
  if (window.ResizeObserver) new ResizeObserver(size).observe(display)
  else window.addEventListener('resize', size)
  size()
  choose(0)
  clearTimeout(window.studioStartup)
  requestAnimationFrame(loop)
} catch (error) {
  clearTimeout(window.studioStartup)
  report('展示間啟動失敗。請使用最新的 Chrome 或 Edge 重新載入。', true)
  console.error(error)
}
