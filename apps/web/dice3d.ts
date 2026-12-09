// The 3D die: the model art/d20.py builds in Blender, drawn with Three.js. One small WebGL canvas, kept off the page,
// draws every die in turn and each die copies its picture onto its own canvas, so a round with a dozen dice still uses a
// single WebGL context. Three.js and the model load in the background the first time the story page asks; until they
// are ready, where WebGL is missing, or when the player turns it off, the flat dice in dice.tsx roll instead.
import { dieFill } from './d20.ts'
import type { Quat } from './d20.ts'
import modelUrl from './assets/d20.glb?url'

/** Draws the die onto `ctx` (already scaled to CSS pixels). False when it could not, so the flat die is drawn instead. */
export type Paint3d = (ctx: CanvasRenderingContext2D, size: number, q: Quat, lift: number, shift: number, colour: [number, number, number], gold: boolean) => boolean

const key = 'tide-dice-3d'
export function wants3d() {
  try { return localStorage.getItem(key) !== 'off' } catch { return true }
}
export function setWants3d(on: boolean) {
  try { localStorage.setItem(key, on ? 'on' : 'off') } catch { /* The choice just lasts for this visit. */ }
  wanted = on
  if (on) void loadDice3d()
}

let wanted = typeof window === 'undefined' ? false : wants3d()
let painter: Paint3d | undefined
let loading: Promise<unknown> | undefined

/** The 3D painter, if it is wanted and ready. Never waits: a die that starts before the model is loaded rolls flat. */
export const dice3d = () => wanted ? painter : undefined

export function loadDice3d() {
  loading ??= build().then(made => { painter = made }, () => undefined)
  return loading
}

async function build(): Promise<Paint3d | undefined> {
  const probe = document.createElement('canvas')
  if (!probe.getContext('webgl2') && !probe.getContext('webgl')) return undefined
  const [THREE, { GLTFLoader }, { RoomEnvironment }] = await Promise.all([
    import('three'), import('three/addons/loaders/GLTFLoader.js'), import('three/addons/environments/RoomEnvironment.js')])
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(1)
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  let lost = false
  renderer.domElement.addEventListener('webglcontextlost', () => { lost = true; painter = undefined })

  const scene = new THREE.Scene()
  const environment = new THREE.PMREMGenerator(renderer)
  scene.environment = environment.fromScene(new RoomEnvironment(), .04).texture
  environment.dispose()
  scene.environmentIntensity = .7
  // The same light as the flat dice: from the upper left, in front.
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2)
  sun.position.set(-.4, .7, .9).multiplyScalar(6)
  scene.add(sun)

  const model = await new GLTFLoader().loadAsync(modelUrl)
  let mesh: InstanceType<typeof THREE.Mesh> | undefined
  model.scene.traverse(object => { if (!mesh && object instanceof THREE.Mesh) mesh = object })
  if (!mesh) return undefined
  // The model's texture holds the numbers, white on black: they glow cream and sit a little into the face.
  const numbers = (mesh.material as InstanceType<typeof THREE.MeshStandardMaterial>).emissiveMap
  if (!numbers) return undefined
  numbers.anisotropy = renderer.capabilities.getMaxAnisotropy()
  const material = new THREE.MeshPhysicalMaterial({
    roughness: .42, metalness: 0, clearcoat: 1, clearcoatRoughness: .16,
    emissive: new THREE.Color('#fff0c4'), emissiveMap: numbers, emissiveIntensity: .95, bumpMap: numbers, bumpScale: -3,
  })
  const die = new THREE.Mesh(mesh.geometry, material)
  scene.add(die)

  // The flat dice fill the same share of the canvas, centred a little above the middle; the camera matches that
  // (a little further back than the die's own size, since perspective makes its near corners look bigger).
  const reach = .53 / dieFill
  const camera = new THREE.PerspectiveCamera(28, 1, .1, 30)
  camera.position.set(0, 0, reach / Math.tan(THREE.MathUtils.degToRad(14)))
  let room = 0
  return (ctx, size, q, lift, shift, colour, gold) => {
    if (lost) return false
    try {
      const pixels = ctx.canvas.width
      if (pixels > room) { room = pixels; renderer.setSize(room, room, false) }
      renderer.setViewport(0, 0, pixels, pixels)
      const r = size * dieFill
      die.quaternion.set(q[1], q[2], q[3], q[0])
      die.position.set(shift / r, (lift + size * .02) / r, 0)
      material.color.setRGB(colour[0] / 255, colour[1] / 255, colour[2] / 255, THREE.SRGBColorSpace)
      material.metalness = gold ? .55 : 0
      material.roughness = gold ? .3 : .42
      renderer.render(scene, camera)
      // WebGL counts rows from the bottom: the picture sits in the bottom-left corner of the shared canvas.
      ctx.drawImage(renderer.domElement, 0, room - pixels, pixels, pixels, 0, 0, size, size)
      return true
    } catch {
      return false
    }
  }
}
