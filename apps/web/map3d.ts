// The island map in 3D: the ground from island-shape.ts, a sea that moves, paths, the jetty and the Blender-made props
// (art/map_props.py), seen at a slant. Drag sideways to turn it a little. The place names stay HTML buttons over the
// canvas (world-map.tsx); this tells the page where on screen each place and each walking time now is.
import type { IslandId, LocationId } from '../../packages/shared/protocol.ts'
import type { BufferGeometry, Material, Object3D } from 'three'
import { biomes } from './island-art.tsx'
import { beach, extent, islandShape, props } from './island-shape.ts'
import type { Link, Prop } from './island-shape.ts'
import propsUrl from './assets/map-props.glb?url'

export type IslandView = { current: LocationId, moving: boolean, hillClosed: boolean }
/** Where each place's name and each walking time sit, in CSS pixels from the map's top left. */
export type Spots = { places: Partial<Record<LocationId, [number, number]>>, minutes: { key: string, x: number, y: number, text: string }[] }
export type IslandScene = { show: (view: IslandView) => void, dispose: () => void }

/** Places that are no ordinary land, as on the flat map. */
export const grounds: Partial<Record<IslandId, { land: string, shade: string, shore: string }>> = {
  baratie: { land: '#d9b484', shade: '#8f6039', shore: '#b98655' },
  impelDown: { land: '#8f8ba0', shade: '#57546a', shore: '#6d6a80' },
}
const seas: Record<string, { water: string, deep: string, sky: string }> = {
  default: { water: '#4f9fb0', deep: '#2c6878', sky: '#8fc1c9' },
  cloud: { water: '#eaf3fa', deep: '#bcd6e8', sky: '#a9cfe8' },
  dark: { water: '#3f5866', deep: '#26353f', sky: '#4e6472' },
  snow: { water: '#6aa3b6', deep: '#3b6f82', sky: '#9dbfce' },
}

type Kit = { THREE: typeof import('three'), shapes: Partial<Record<Prop | 'ship' | 'seaKing', BufferGeometry>> }
let kit: Promise<Kit> | undefined
/** Three.js and the props, loaded once and shared by every island and the sea chart. */
export function loadKit() {
  kit ??= (async () => {
    const [THREE, { GLTFLoader }] = await Promise.all([import('three'), import('three/addons/loaders/GLTFLoader.js')])
    const model = await new GLTFLoader().loadAsync(propsUrl)
    const shapes: Kit['shapes'] = {}
    for (const name of [...props, 'ship', 'seaKing'] as const) {
      const found = model.scene.getObjectByName(name)
      if (found instanceof THREE.Mesh) shapes[name] = found.geometry as BufferGeometry
    }
    return { THREE, shapes }
  })()
  kit.catch(() => { kit = undefined })
  return kit
}

export function webglWorks() {
  try {
    const probe = document.createElement('canvas')
    return !!(probe.getContext('webgl2') ?? probe.getContext('webgl'))
  } catch {
    return false
  }
}

/** Builds the island inside `host`, turning when `grip` is dragged. Undefined when WebGL or the props are missing. */
export async function islandScene(host: HTMLElement, grip: HTMLElement, island: IslandId, onSpots: (spots: Spots) => void, onLost: () => void): Promise<IslandScene | undefined> {
  if (!webglWorks()) return undefined
  const { THREE, shapes } = await loadKit()
  const shape = islandShape(island)
  const palette = grounds[island] ?? biomes[shape.biome]
  const sea = seas[shape.biome] ?? seas.default
  const owned: { dispose: () => void }[] = []
  const own = <T extends { dispose: () => void }>(thing: T) => { owned.push(thing); return thing }

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  host.append(renderer.domElement)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(sea.sky)
  scene.fog = new THREE.Fog(sea.sky, 22, 46)
  scene.add(new THREE.HemisphereLight(0xfff8e8, 0x5f7f86, 1.5))
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4)
  sun.position.set(-6, 12, 7)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 9, bottom: -9, near: 1, far: 40 })
  sun.shadow.bias = -.0008
  scene.add(sun)

  // The ground: one flat-shaded sheet, each facet coloured by how high and how steep it is.
  const ground = own(new THREE.PlaneGeometry(extent.x * 3.2, extent.z * 3.4, 120, 86)).toNonIndexed()
  ground.rotateX(-Math.PI / 2)
  const position = ground.getAttribute('position')
  for (let i = 0; i < position.count; i++) position.setY(i, shape.height(position.getX(i), position.getZ(i)))
  const colours = new Float32Array(position.count * 3)
  const [land, shade, shore, sand, deep] = [palette.land, palette.shade, palette.shore, '#d8cc9c', sea.deep].map(c => new THREE.Color(c))
  const colour = new THREE.Color()
  const jitter = (i: number) => Math.sin(i * 12.9898) * 43758.5453 % 1
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(position, i + k))
    const up = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize().y
    const y = (a.y + b.y + c.y) / 3
    if (y < 0) colour.copy(sand).lerp(deep, Math.min(1, -y / .9))
    else if (y < beach) colour.copy(shore)
    else colour.copy(land).lerp(shade, Math.min(1, (1 - Math.abs(up)) * 2.6 + Math.abs(jitter(i)) * .18))
    if (y > 1.25 && (shape.biome === 'snow' || shape.biome === 'stone' || shape.biome === 'green')) colour.lerp(new THREE.Color('#f4f6f2'), Math.min(1, (y - 1.25) * 2))
    for (let k = 0; k < 3; k++) colour.toArray(colours, (i + k) * 3)
  }
  ground.setAttribute('color', new THREE.BufferAttribute(colours, 3))
  const terrain = new THREE.Mesh(ground, own(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95 })))
  terrain.receiveShadow = true
  terrain.castShadow = true
  scene.add(terrain)

  // The sea: a low-poly sheet whose facets roll, see-through enough to show the shallows.
  const water = own(new THREE.PlaneGeometry(90, 90, 72, 72))
  water.rotateX(-Math.PI / 2)
  const waves = water.getAttribute('position')
  const sheet = new THREE.Mesh(water, own(new THREE.MeshStandardMaterial({ color: sea.water, transparent: true, opacity: shape.biome === 'cloud' ? .86 : .62, roughness: .2, metalness: .05, flatShading: true })))
  scene.add(sheet)
  const roll = (time: number) => {
    for (let i = 0; i < waves.count; i++) {
      const [x, z] = [waves.getX(i), waves.getZ(i)]
      waves.setY(i, .035 * Math.sin(x * 1.3 + time * 1.1) + .03 * Math.sin(z * 1.7 - time * .8) + .015 * Math.sin((x + z) * 3.1 + time * 1.9))
    }
    waves.needsUpdate = true
  }
  roll(0)

  // Props, many at a time from one shape each.
  const things = own(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .85, side: THREE.DoubleSide }))
  const kinds = new Map<Prop, typeof shape.scenery>()
  for (const thing of shape.scenery) kinds.set(thing.prop, [...kinds.get(thing.prop) ?? [], thing])
  const matrix = new THREE.Matrix4()
  const placeAt = (x: number, y: number, z: number, turn: number, size: number) =>
    matrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(size, size, size))
  for (const [prop, list] of kinds) {
    const geometry = shapes[prop]
    if (!geometry) continue
    const many = new THREE.InstancedMesh(geometry, things, list.length)
    list.forEach((thing, i) => many.setMatrixAt(i, placeAt(thing.x, thing.y, thing.z, thing.turn, thing.size * .62)))
    many.castShadow = true
    many.receiveShadow = true
    scene.add(many)
  }
  const single = (prop: Prop, x: number, y: number, z: number, turn: number, size: number) => {
    const geometry = shapes[prop]
    if (!geometry) return undefined
    const mesh = new THREE.Mesh(geometry, things)
    mesh.position.set(x, y, z)
    mesh.rotation.y = turn
    mesh.scale.setScalar(size)
    mesh.castShadow = true
    scene.add(mesh)
    return mesh
  }
  if (shape.jetty) single('jetty', shape.jetty.x, shape.jetty.y - .1, shape.jetty.z, shape.jetty.turn, 1.1)
  const flag = single('flag', 0, 0, 0, -.6, .75)

  // Level patches under the places; the one you stand on is gold.
  const patch = own(new THREE.CircleGeometry(.42, 24))
  patch.rotateX(-Math.PI / 2)
  const plain = own(new THREE.MeshStandardMaterial({ color: '#efe3bf', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }))
  const gold = own(new THREE.MeshStandardMaterial({ color: '#f5c95c', roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 }))
  const patches = new Map(shape.places.map(place => {
    const disc = new THREE.Mesh(patch, plain)
    disc.position.set(place.x, place.y + .02, place.z)
    disc.receiveShadow = true
    scene.add(disc)
    return [place.id, disc] as const
  }))

  // Paths: ribbons that follow the ground. The ones you can walk now stand out; a closed one is broken.
  const ribbon = (link: Link, width: number, lift: number, dashed: boolean) => {
    const corners: number[] = []
    const line = link.line
    for (let i = 0; i < line.length - 1; i++) {
      if (dashed && i % 3 === 2) continue
      const [[x1, , z1], [x2, , z2]] = [line[i], line[i + 1]]
      const [dx, dz] = [x2 - x1, z2 - z1]
      const length = Math.hypot(dx, dz) || 1
      const [nx, nz] = [-dz / length * width / 2, dx / length * width / 2]
      const at = (x: number, z: number) => [x, shape.height(x, z) + lift, z]
      const [a, b, c, d] = [at(x1 + nx, z1 + nz), at(x1 - nx, z1 - nz), at(x2 + nx, z2 + nz), at(x2 - nx, z2 - nz)]
      corners.push(...a, ...b, ...c, ...c, ...b, ...d)
    }
    const geometry = own(new THREE.BufferGeometry())
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3))
    geometry.computeVertexNormals()
    return geometry
  }
  const pathPaint = (colour: string) => own(new THREE.MeshStandardMaterial({ color: colour, roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }))
  const [dirt, walk, shut] = [pathPaint('#d6bb83'), pathPaint('#b4562a'), pathPaint('#8d8a7c')]
  const paths = shape.links.map(link => {
    const make = (geometry: BufferGeometry, material: Material) => {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.receiveShadow = true
      scene.add(mesh)
      return mesh
    }
    return { link, normal: make(ribbon(link, .15, .05, false), dirt), direct: make(ribbon(link, .21, .07, false), walk), closed: make(ribbon(link, .14, .05, true), shut) }
  })

  // The camera looks down at a slant; dragging turns the island a little either way.
  // A crowded island is seen more from above and with less perspective, so far places do not bunch up.
  const crowded = shape.places.length > 5
  const camera = new THREE.PerspectiveCamera(crowded ? 22 : 28, 1, .1, 160)
  const tilt = crowded ? 1.2 : 1
  let turn = 0
  let size = { w: 1, h: 1 }
  let view: IslandView | undefined
  const anchors = shape.places.map(place => new THREE.Vector3(place.x, place.y + .1, place.z))
  // The view frames the places and a little ground round each (the far coast may fall outside), with room above each
  // place for its name.
  const framed = anchors.flatMap(anchor => [[-.75, 0], [.75, 0], [0, -.9], [0, .9]].map(([x, z]) => anchor.clone().add(new THREE.Vector3(x, 0, z))))
  const frame = () => {
    camera.aspect = size.w / size.h
    let [distance, centre] = [26, new THREE.Vector3()]
    const room = { side: 18 / size.w * 2, top: 62 / size.h * 2, bottom: 18 / size.h * 2 }
    for (let round = 0; round < 8; round++) {
      camera.position.set(centre.x + Math.sin(turn) * Math.cos(tilt) * distance, centre.y + Math.sin(tilt) * distance, centre.z + Math.cos(turn) * Math.cos(tilt) * distance)
      camera.lookAt(centre)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      const seen = framed.map(point => point.clone().project(camera))
      const [left, right] = [Math.min(...seen.map(p => p.x)), Math.max(...seen.map(p => p.x))]
      const [low, high] = [Math.min(...seen.map(p => p.y)), Math.max(...seen.map(p => p.y))]
      const scale = Math.max((right - left) / (2 - 2 * room.side), (high - low) / (2 - room.top - room.bottom))
      distance *= scale
      // Move the centre so the island sits in the middle of the room left for it.
      const shiftX = (left + right) / 2
      const shiftY = (low + high) / 2 - (room.bottom - room.top) / 2
      const right3 = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
      const up3 = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
      const span = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(centre)
      centre.addScaledVector(right3, shiftX * span * camera.aspect).addScaledVector(up3, shiftY * span)
    }
    // The haze starts behind the island.
    const fog = scene.fog as InstanceType<typeof THREE.Fog>
    fog.near = distance + 8
    fog.far = distance + 40
  }
  const pixel = (point: InstanceType<typeof THREE.Vector3>): [number, number] => {
    const p = point.clone().project(camera)
    return [Math.round((p.x + 1) / 2 * size.w), Math.round((1 - p.y) / 2 * size.h)]
  }
  // Names float above their places. One near the edge moves in so it stays whole, and names that would overlap
  // nudge apart, measured as the page drew them.
  const labels = () => {
    const sizes = new Map([...grip.querySelectorAll<HTMLElement>('[data-place]')].map(li => [li.dataset.place, [li.offsetWidth || 96, li.offsetHeight || 42]]))
    const boxes = shape.places.map((place, i) => {
      const [x, y] = pixel(anchors[i])
      const [w, h] = sizes.get(place.id) ?? [96, 42]
      return { id: place.id, x, y: y - h / 2 - 7, w, h }
    })
    const keep = (box: typeof boxes[number]) => {
      box.x = Math.min(size.w - box.w / 2 - 2, Math.max(box.w / 2 + 2, box.x))
      box.y = Math.min(size.h - box.h / 2 - 2, Math.max(box.h / 2 + 2, box.y))
    }
    boxes.forEach(keep)
    for (let round = 0; round < 40; round++) {
      let moved = false
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]]
        const across = (a.w + b.w) / 2 + 4 - Math.abs(a.x - b.x)
        const down = (a.h + b.h) / 2 + 3 - Math.abs(a.y - b.y)
        if (across <= 0 || down <= 0) continue
        moved = true
        // Part them the short way: up and down unless they sit almost side by side.
        const [upper, lower] = a.y <= b.y ? [a, b] : [b, a]
        const [left, right] = a.x <= b.x ? [a, b] : [b, a]
        if (down <= across) { upper.y -= down / 2; lower.y += down / 2 } else { left.x -= across / 2; right.x += across / 2 }
        keep(a)
        keep(b)
      }
      if (!moved) break
    }
    return boxes
  }
  const tell = () => {
    if (!view) return
    const boxes = labels()
    // Only the long walks are worth a number, as on the flat map. It sits on its path, at the point nearest the middle
    // that no name covers, or is left out.
    const taken: { x: number, y: number, w: number, h: number }[] = boxes.map(({ x, y, w, h }) => ({ x, y, w, h }))
    const minutes = paths.filter(path => path.direct.visible && path.link.minutes > 6).flatMap(({ link }) => {
      for (const along of [.5, .4, .6, .3, .7, .22, .78]) {
        const point = link.line[Math.round(along * (link.line.length - 1))]
        const [x, y] = pixel(new THREE.Vector3(point[0], point[1] + .12, point[2]))
        const spot = { x, y, w: 40, h: 18 }
        const clear = x > 22 && x < size.w - 22 && y > 10 && y < size.h - 10
          && taken.every(box => Math.abs(box.x - x) > (box.w + spot.w) / 2 || Math.abs(box.y - y) > (box.h + spot.h) / 2)
        if (!clear) continue
        taken.push(spot)
        return [{ key: link.from + link.to, text: link.minutes + ' 分', x, y }]
      }
      return []
    })
    onSpots({ places: Object.fromEntries(boxes.map(box => [box.id, [Math.round(box.x), Math.round(box.y + box.h / 2 + 7)]])), minutes })
  }

  // Drawing: the sea keeps moving unless motion is turned down; nothing is drawn while the map is off screen.
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let [dirty, seen, last, raf] = [true, true, 0, 0]
  const draw = (now: number) => {
    raf = requestAnimationFrame(draw)
    if (!seen || document.hidden || now - last < 33) return
    if (!still) {
      roll(now / 1000)
      if (flag) flag.rotation.y = -.6 + Math.sin(now / 700) * .12
      dirty = true
    }
    if (!dirty) return
    last = now
    dirty = false
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(draw)
  const resize = () => {
    const box = { w: host.clientWidth, h: host.clientHeight }
    if (!box.w || !box.h) return
    size = box
    renderer.setSize(size.w, size.h, false)
    frame()
    dirty = true
    tell()
  }
  const sizer = new ResizeObserver(resize)
  sizer.observe(host)
  const watcher = new IntersectionObserver(entries => { seen = entries.some(entry => entry.isIntersecting) })
  watcher.observe(host)

  // Sideways drags turn the island; a drag never counts as a click on a place.
  let drag: { id: number, x: number, moved: number } | undefined
  const down = (event: PointerEvent) => { if (event.button === 0) drag = { id: event.pointerId, x: event.clientX, moved: 0 } }
  const move = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return
    const dx = event.clientX - drag.x
    drag.x = event.clientX
    drag.moved += Math.abs(dx)
    if (drag.moved < 6) return
    if (!grip.hasPointerCapture(event.pointerId)) grip.setPointerCapture(event.pointerId)
    turn = Math.max(-.5, Math.min(.5, turn - dx * .006))
    frame()
    dirty = true
    tell()
  }
  const up = (event: PointerEvent) => {
    if (drag?.id !== event.pointerId) return
    if (drag.moved >= 6) grip.addEventListener('click', swallow, { capture: true, once: true })
    drag = undefined
  }
  const swallow = (event: Event) => { event.stopPropagation(); event.preventDefault() }
  grip.addEventListener('pointerdown', down)
  grip.addEventListener('pointermove', move)
  grip.addEventListener('pointerup', up)
  grip.addEventListener('pointercancel', up)
  const lost = (event: Event) => { event.preventDefault(); onLost() }
  renderer.domElement.addEventListener('webglcontextlost', lost)

  return {
    show(next) {
      view = next
      for (const path of paths) {
        const closed = next.hillClosed && (path.link.from === 'hill' || path.link.to === 'hill')
        const direct = next.moving && !closed && (path.link.from === next.current || path.link.to === next.current)
        path.normal.visible = !closed && !direct
        path.direct.visible = direct
        path.closed.visible = closed
      }
      for (const [id, disc] of patches) disc.material = id === next.current ? gold : plain
      const here = shape.places.find(place => place.id === next.current)
      if (flag) {
        flag.visible = !!here
        if (here) flag.position.set(here.x + .22, here.y, here.z - .12)
      }
      resize()
    },
    dispose() {
      cancelAnimationFrame(raf)
      sizer.disconnect()
      watcher.disconnect()
      grip.removeEventListener('pointerdown', down)
      grip.removeEventListener('pointermove', move)
      grip.removeEventListener('pointerup', up)
      grip.removeEventListener('pointercancel', up)
      renderer.domElement.removeEventListener('webglcontextlost', lost)
      scene.traverse((object: Object3D) => { if (object instanceof THREE.InstancedMesh) object.dispose() })
      for (const thing of owned) thing.dispose()
      ground.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}
