// The sea chart in 3D, built from sea-shape.ts: water that rolls (and lies still in the Calm Belts), the Red Line and
// Reverse Mountain with its canals, the island map's islands made small, the sea lanes, sleeping sea kings, the names
// of the seas written on the water and the party's ship. The props come from art/map_props.py (Blender).
//
// The world is built once and shared by every view of it, the panel preview and the full chart; each view has its own
// canvas and camera, and only the newest one draws. Island names stay HTML over the canvas: after each frame the
// elements in the overlay with data-island (an island id) or data-at ("chart x, chart y, height") move to their spot.
import type { IslandId } from '../../packages/shared/protocol.ts'
import type { BufferGeometry, Color, Fog, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { chartIslands } from '../../packages/world/seachart.ts'
import { biomes } from './island-art.tsx'
import { beach, islandShape } from './island-shape.ts'
import type { Prop } from './island-shape.ts'
import { grounds, loadKit, webglWorks } from './map3d.ts'
import { baseOf, canals, chartCoast, cliff, footprint, islandAt, islandScale, laneLines, reach, sample, scale, seaAt, seaKings, seaNames, steepen } from './sea-shape.ts'

/** The chart point in the middle of the view, and how many chart units fit across it. */
export type SeaFrame = { x: number, y: number, across: number }
/** What the chart shows about the party: where it is, the picked island, open and planned lanes, unvisited and ruined islands. */
export type SeaMarks = { here: IslandId, selected?: IslandId, ship?: IslandId, open: string[], trip: string[], fresh: IslandId[], ruined: IslandId[] }
export type SeaView = { frame: (frame: SeaFrame) => void, marks: (marks: SeaMarks) => void, pick: (x: number, y: number) => IslandId | undefined, dispose: () => void }

type World = {
  THREE: typeof import('three'), scene: import('three').Scene, sun: import('three').DirectionalLight,
  anchors: Map<IslandId, Vector3>, apply: (marks: SeaMarks) => void, tick: (time: number) => void, owner?: object,
}

const ids = Object.keys(chartIslands) as IslandId[]
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const smooth = (from: number, to: number, n: number) => {
  const t = clamp((n - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}
const jitter = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1)

let built: Promise<World> | undefined
function loadWorld() {
  built ??= build()
  built.catch(() => { built = undefined })
  return built
}

async function build(): Promise<World> {
  const [{ THREE, shapes }] = await Promise.all([loadKit(), document.fonts?.ready])
  const scene = new THREE.Scene()
  const sky = '#d5e5e1'
  scene.background = new THREE.Color(sky)
  scene.fog = new THREE.Fog(sky, 100, 300)
  scene.add(new THREE.HemisphereLight(0xfff8e8, 0x5f7f86, 1.55))
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.3)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -.0006
  scene.add(sun, sun.target)
  const time = { value: 0 }

  /** A flat-shaded sheet over a box, each facet coloured by `paint`; facets wholly lower than `drop` are left out. */
  const sheet = (x0: number, x1: number, z0: number, z1: number, columns: number, rows: number, height: (x: number, z: number) => number,
    paint: (y: number, up: number, i: number) => Color, drop: number) => {
    const [dx, dz] = [(x1 - x0) / columns, (z1 - z0) / rows]
    const heights = new Float32Array((columns + 1) * (rows + 1))
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) heights[r * (columns + 1) + c] = height(x0 + c * dx, z0 + r * dz)
    const at = (c: number, r: number) => [x0 + c * dx, heights[r * (columns + 1) + c], z0 + r * dz]
    const positions: number[] = []
    const colours: number[] = []
    const [ab, ac, normal] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    const triangle = (a: number[], b: number[], c: number[]) => {
      if (Math.max(a[1], b[1], c[1]) < drop) return
      ab.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      ac.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])
      normal.crossVectors(ab, ac)
      if (normal.y < 0) [b, c] = [c, b]
      const colour = paint((a[1] + b[1] + c[1]) / 3, Math.abs(normal.normalize().y), positions.length)
      for (const p of [a, b, c]) {
        positions.push(p[0], p[1], p[2])
        colours.push(colour.r, colour.g, colour.b)
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      triangle(at(c, r), at(c, r + 1), at(c + 1, r))
      triangle(at(c + 1, r), at(c, r + 1), at(c + 1, r + 1))
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3))
    geometry.computeVertexNormals()
    return geometry
  }
  const solid = (geometry: BufferGeometry, material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95 })) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }

  // The sea: one sheet coloured by the band it lies in, paler near the coasts and in the haze beyond the story,
  // its waves worked out on the graphics card and calmer near land and in the Calm Belts.
  // It reaches far past the chart's edges, so even the whole-world view never sees where it ends.
  const water = new THREE.PlaneGeometry(800, 540, 400, 270)
  water.rotateX(-Math.PI / 2)
  water.translate(135, 0, 62.5)
  const position = water.getAttribute('position')
  const [blue, grand, calm, haze, shallow] = ['#93cdd0', '#5ea5b7', '#b7d8c2', '#e1e7db', '#b2e6dd'].map(c => new THREE.Color(c))
  const tones = new Float32Array(position.count * 3)
  const swell = new Float32Array(position.count)
  const tone = new THREE.Color()
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)]
    const sea = seaAt(x / scale, z / scale)
    tone.setRGB(blue.r * sea.blue + grand.r * sea.grand + calm.r * sea.calm, blue.g * sea.blue + grand.g * sea.grand + calm.g * sea.calm,
      blue.b * sea.blue + grand.b * sea.grand + calm.b * sea.calm)
    let near = 9
    if (x > -10 && x < 280 && z > -10 && z < 135) for (const id of ids) if (baseOf(id) === 0) near = Math.min(near, reach(id, x, z))
    tone.lerp(shallow, (1 - smooth(1.05, 1.75, near)) * .7).lerp(haze, sea.haze * 1.1)
    tone.toArray(tones, i * 3)
    swell[i] = (sea.blue + sea.grand * 1.15 + sea.calm * .06) * (.25 + .75 * smooth(1.1, 2, near))
  }
  water.setAttribute('color', new THREE.BufferAttribute(tones, 3))
  water.setAttribute('swell', new THREE.BufferAttribute(swell, 1))
  const waves = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .45, metalness: .02 })
  waves.onBeforeCompile = shader => {
    shader.uniforms.time = time
    shader.vertexShader = 'uniform float time;\nattribute float swell;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y += swell * (.1 * sin(position.x * .8 + time * 1.1) + .08 * sin(position.z * 1.1 - time * .8) + .05 * sin((position.x + position.z) * 1.9 + time * 1.7));`)
  }
  waves.customProgramCacheKey = () => 'sea3d-waves'
  const sea = new THREE.Mesh(water, waves)
  sea.receiveShadow = true
  scene.add(sea)

  // The Red Line and Reverse Mountain: red rock, paler on top, darker where steep, snow on the peak.
  const rock = ['#8c4a35', '#b0644a', '#d08d68', '#7a3b29', '#f4f1ea'].map(c => new THREE.Color(c))
  const rocky = (y: number, up: number, i: number) => {
    const colour = rock[1].clone().lerp(rock[2], smooth(3, 7.5, y)).lerp(rock[3], Math.min(1, (1 - up) * 1.3 + jitter(i) * .15))
    if (y < .5) colour.lerp(rock[0], .6)
    return y > 10.5 ? colour.lerp(rock[4], smooth(10.5, 12, y)) : colour
  }
  for (const [x0, x1, columns] of [[24, 50, 52], [147, 159, 24]]) solid(sheet(x0, x1, -210, 335, columns, 560, cliff, rocky, -.4))

  /** A ribbon along `points` (x, y, z), `width` wide, broken into dashes when `dash` is given. */
  const ribbon = (points: number[][], width: number, dash = 0, gap = 0) => {
    const positions: number[] = []
    let run = 0
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]]
      const length = Math.hypot(b[0] - a[0], b[2] - a[2])
      const middle = run + length / 2
      run += length
      if (dash && middle % (dash + gap) > dash) continue
      const [sx, sz] = [-(b[2] - a[2]) / (length || 1) * width / 2, (b[0] - a[0]) / (length || 1) * width / 2]
      positions.push(a[0] - sx, a[1], a[2] - sz, a[0] + sx, a[1], a[2] + sz, b[0] - sx, b[1], b[2] - sz,
        b[0] - sx, b[1], b[2] - sz, a[0] + sx, a[1], a[2] + sz, b[0] + sx, b[1], b[2] + sz)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    return geometry
  }
  /** Points along a 3D line closer together, so ribbons bend smoothly and dashes come out even. */
  const densify = (line: [number, number][], step: number) => line.flatMap((point, i) => {
    if (i === 0) return [point]
    const before = line[i - 1]
    const count = Math.max(1, Math.ceil(Math.hypot(point[0] - before[0], point[1] - before[1]) / step))
    return Array.from({ length: count }, (_, k) => [before[0] + (point[0] - before[0]) * (k + 1) / count, before[1] + (point[1] - before[1]) * (k + 1) / count] as [number, number])
  })
  const onGround = (line: [number, number][], above: number) => densify(line, .12).map(([x, z]) => [x, Math.max(.34, cliff(x, z) + above), z])
  const flat = (colour: string, opacity = 1) => new THREE.MeshBasicMaterial({ color: colour, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide })

  // Canals up Reverse Mountain from the four Blues, and down into the Grand Line.
  const chartLine = (path: string) => sample(path, 2).map(([x, y]) => [x * scale, y * scale] as [number, number])
  for (const path of canals.up) scene.add(new THREE.Mesh(ribbon(onGround(chartLine(path), .22), .7), flat('#8fd0de')))
  scene.add(new THREE.Mesh(ribbon(onGround(chartLine(canals.down), .22), 1.1), flat('#b7e6ee')))

  // The islands: the island map's ground made small, its props fewer and a little larger so they read from afar.
  const matrix = new THREE.Matrix4()
  const placed = (x: number, y: number, z: number, turn: number, size: number, sx = size) =>
    matrix.clone().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(sx, size, sx))
  const crowd = new Map<Prop, { at: Matrix4, island: IslandId }[]>()
  const add = (prop: Prop, island: IslandId, at: Matrix4) => crowd.set(prop, [...crowd.get(prop) ?? [], { at, island }])
  const anchors = new Map<IslandId, Vector3>()
  const lands = new Map<IslandId, MeshStandardMaterial>()
  const moorings = new Map<IslandId, { x: number, y: number, z: number, turn: number }>()
  const sand = new THREE.Color('#d8cc9c')
  for (const id of ids) {
    const shape = islandShape(id, chartCoast)
    const palette = grounds[id] ?? biomes[shape.biome]
    const [land, shade, shore] = [palette.land, palette.shade, palette.shore].map(c => new THREE.Color(c))
    const [cx, cz] = islandAt(id)
    const base = baseOf(id)
    const up = islandScale * steepen
    const height = (x: number, z: number) => base + shape.height((x - cx) / islandScale, (z - cz) / islandScale) * up
    const paint = (y: number, slope: number, i: number) => {
      const local = (y - base) / up
      if (local < 0) return sand.clone()
      if (local < beach) return shore.clone()
      const colour = land.clone().lerp(shade, Math.min(1, (1 - slope) * 2.4 + jitter(i) * .18))
      return local > 1.25 && ['snow', 'stone', 'green'].includes(shape.biome) ? colour.lerp(new THREE.Color('#f4f6f2'), Math.min(1, (local - 1.25) * 2)) : colour
    }
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95 })
    lands.set(id, material)
    solid(sheet(cx - footprint.x * 1.1, cx + footprint.x * 1.1, cz - footprint.z * 1.12, cz + footprint.z * 1.12, 46, 34, height, paint, base ? base - .02 : -.4), material)
    anchors.set(id, new THREE.Vector3(cx, base + Math.max(...shape.places.map(place => place.y)) * up + .45, cz))
    shape.scenery.filter((_, i) => i % 2 === 0).forEach(thing =>
      add(thing.prop, id, placed(cx + thing.x * islandScale, base + thing.y * up, cz + thing.z * islandScale, thing.turn, thing.size * .62 * islandScale * 2.1)))
    if (shape.jetty) {
      const { x, z, turn } = shape.jetty
      add('jetty', id, placed(cx + x * islandScale, base + beach * up, cz + z * islandScale, turn, 1.1 * islandScale * 1.3))
      moorings.set(id, { x: cx + x * islandScale, y: base, z: cz + z * islandScale, turn })
    }
  }
  // Skypiea rests on a bank of cloud; Fish-Man Island lies under its bubble in the gap in the Red Line.
  {
    const [cx, cz] = islandAt('skypiea')
    const base = baseOf('skypiea')
    const puffs = seededPuffs()
    for (const [angle, out, drop, size] of puffs)
      add('cloud', 'skypiea', placed(cx + Math.cos(angle) * footprint.x * out, base - drop, cz + Math.sin(angle) * footprint.z * out, angle, size, size * 1.4))
  }
  {
    const [cx, cz] = islandAt('fishmanIsland')
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#c8eef6', transparent: true, opacity: .3, roughness: .08, metalness: .1, depthWrite: false }))
    bubble.scale.set(footprint.x * 1.06, 2.7, footprint.z * 1.2)
    bubble.position.set(cx, -.05, cz)
    scene.add(bubble)
    anchors.get('fishmanIsland')!.y = 3.1
  }
  const things = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .85, side: THREE.DoubleSide })
  const white = new THREE.Color('#ffffff')
  const herds: { mesh: InstancedMesh, islands: IslandId[] }[] = []
  for (const [prop, list] of crowd) {
    const geometry = shapes[prop]
    if (!geometry) continue
    const mesh = new THREE.InstancedMesh(geometry, things, list.length)
    list.forEach((one, i) => {
      mesh.setMatrixAt(i, one.at)
      mesh.setColorAt(i, white)
    })
    mesh.castShadow = true
    mesh.receiveShadow = true
    scene.add(mesh)
    herds.push({ mesh, islands: list.map(one => one.island) })
  }

  // Sea kings asleep in the Calm Belts, half under water.
  const kings = shapes.seaKing ? new THREE.InstancedMesh(shapes.seaKing, things, seaKings.length) : undefined
  const kingAt = (i: number, rise: number) => {
    const [x, y, side] = seaKings[i]
    return placed(x * scale, -.35 + rise, y * scale, side * Math.PI / 2, 3.4)
  }
  if (kings) {
    seaKings.forEach((_, i) => kings.setMatrixAt(i, kingAt(i, 0)))
    kings.castShadow = true
    scene.add(kings)
  }

  // The names of the seas, written on the water as on the paper chart.
  const looks = { sea: ['#2b5763', .5, .3], band: ['#173f4d', .55, .08], small: ['#42685c', .75, .1] } as const
  for (const name of seaNames) {
    const [colour, opacity, spacing] = looks[name.kind]
    const px = 96
    const canvas = document.createElement('canvas')
    const pen = canvas.getContext('2d')
    if (!pen) break
    const font = `800 ${px}px "Noto Serif TC", "Songti TC", PMingLiU, serif`
    pen.font = font
    if ('letterSpacing' in pen) pen.letterSpacing = px * spacing + 'px'
    canvas.width = Math.ceil(pen.measureText(name.text).width + px * .6)
    canvas.height = Math.ceil(px * 1.4)
    pen.font = font
    if ('letterSpacing' in pen) pen.letterSpacing = px * spacing + 'px'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.fillStyle = colour
    pen.fillText(name.text, canvas.width / 2, canvas.height / 2)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    const size = name.size * scale
    const label = new THREE.Mesh(new THREE.PlaneGeometry(canvas.width / px * size, canvas.height / px * size),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity, depthWrite: false }))
    label.rotation.x = -Math.PI / 2
    label.position.set(name.x * scale, .42, name.y * scale)
    scene.add(label)
  }

  // The sea lanes: dotted when out of reach, dashed when the party can sail them now or has planned to.
  const quiet = flat('#27424c', .55)
  const [open, trip] = [flat('#9a4a1c'), flat('#8a1f1f')]
  const arrowShape = new THREE.BufferGeometry()
  arrowShape.setAttribute('position', new THREE.Float32BufferAttribute([.7, 0, 0, -.45, 0, -.5, -.45, 0, .5], 3))
  const lanes = laneLines().map(lane => {
    const points = onGround(lane.line, .16)
    const dotted = new THREE.Mesh(ribbon(points, .2, .22, .6), quiet)
    const bold = new THREE.Mesh(ribbon(points, .36, 1, .7), open)
    scene.add(dotted, bold)
    let arrow: Mesh | undefined
    if (lane.oneWay && points.length > 4) {
      const middle = Math.floor(points.length / 2)
      const [a, b] = [points[middle - 2], points[middle + 2]]
      arrow = new THREE.Mesh(arrowShape, quiet)
      arrow.position.set(points[middle][0], points[middle][1] + .03, points[middle][2])
      arrow.rotation.y = Math.atan2(-(b[2] - a[2]), b[0] - a[0])
      scene.add(arrow)
    }
    return { id: lane.id, dotted, bold, arrow }
  })

  // Where the party is (a gold ring that breathes), the island picked on the chart (a red dashed ring), the ship.
  const ring = (inner: number, dashes: number) => {
    const positions: number[] = []
    const pieces = dashes || 64
    for (let i = 0; i < pieces; i++) {
      if (dashes && i % 2) continue
      const [a, b] = [i / pieces * Math.PI * 2, (i + 1) / pieces * Math.PI * 2]
      const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]
      positions.push(ca * inner, 0, sa * inner, ca, 0, sa, cb, 0, sb, cb, 0, sb, cb * inner, 0, sb * inner, ca * inner, 0, sa * inner)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    return geometry
  }
  const here = new THREE.Group()
  const glow = flat('#f5d68c', .3)
  here.add(new THREE.Mesh(ring(0, 0), glow), new THREE.Mesh(ring(.9, 0), flat('#b07a1c', .9)))
  const picked = new THREE.Mesh(ring(.9, 36), flat('#8a1f1f', .95))
  scene.add(here, picked)
  const ship = shapes.ship ? new THREE.Mesh(shapes.ship, things) : undefined
  if (ship) {
    ship.castShadow = true
    ship.scale.setScalar(1.9)
    scene.add(ship)
  }
  const ringAround = (mark: import('three').Object3D, island: IslandId) => {
    const [cx, cz] = islandAt(island)
    mark.position.set(cx, baseOf(island) + .3, cz)
    mark.scale.set(footprint.x * 1.3, 1, footprint.z * 1.36)
  }
  let shipAt: { x: number, y: number, z: number, turn: number } | undefined

  const apply = (marks: SeaMarks) => {
    for (const lane of lanes) {
      const [isOpen, onTrip] = [marks.open.includes(lane.id), marks.trip.includes(lane.id)]
      lane.dotted.visible = !isOpen && !onTrip
      lane.bold.visible = isOpen || onTrip
      lane.bold.material = onTrip ? trip : open
      if (lane.arrow) lane.arrow.material = onTrip ? trip : isOpen ? open : quiet
    }
    const tint = (island: IslandId) => marks.ruined.includes(island) ? '#6f6f74' : marks.fresh.includes(island) ? '#c4ccd0' : '#ffffff'
    for (const [island, material] of lands) {
      material.color.set(tint(island))
      material.emissive.set(marks.fresh.includes(island) && !marks.ruined.includes(island) ? '#1c2427' : '#000000')
    }
    for (const herd of herds) {
      herd.islands.forEach((island, i) => herd.mesh.setColorAt(i, tone.set(tint(island))))
      if (herd.mesh.instanceColor) herd.mesh.instanceColor.needsUpdate = true
    }
    ringAround(here, marks.here)
    picked.visible = !!marks.selected && marks.selected !== marks.here
    if (marks.selected) ringAround(picked, marks.selected)
    // The ship lies off its island's jetty, side on to the shore.
    shipAt = undefined
    if (ship) ship.visible = false
    if (ship && marks.ship) {
      const [cx, cz] = islandAt(marks.ship)
      const mooring = moorings.get(marks.ship) ?? { x: cx + footprint.x, y: 0, z: cz, turn: 0 }
      const [dx, dz] = [mooring.x - cx, mooring.z - cz].map(n => n / (Math.hypot(mooring.x - cx, mooring.z - cz) || 1))
      shipAt = { x: mooring.x + dx * 1.4 - dz * .6, y: baseOf(marks.ship), z: mooring.z + dz * 1.4 + dx * .6, turn: Math.atan2(dx, dz) + Math.PI / 2 }
      ship.visible = true
      ship.position.set(shipAt.x, shipAt.y, shipAt.z)
      ship.rotation.set(0, shipAt.turn, 0)
    }
  }
  const tick = (now: number) => {
    time.value = now
    const breath = 1 + .05 * Math.sin(now * 2.4)
    here.children[0].scale.setScalar(breath)
    glow.opacity = .22 + .12 * Math.sin(now * 2.4)
    if (ship && shipAt) {
      ship.position.y = shipAt.y + .04 * Math.sin(now * 1.4)
      ship.rotation.z = .04 * Math.sin(now * 1.1)
    }
    if (kings) {
      seaKings.forEach((_, i) => kings.setMatrixAt(i, kingAt(i, .1 * Math.sin(now * .6 + i * 1.7))))
      kings.instanceMatrix.needsUpdate = true
    }
  }
  return { THREE, scene, sun, anchors, apply, tick }
}

/** The cloud bank under Skypiea: a ring of big puffs and a few underneath (angle, how far out, how low, size). */
function seededPuffs() {
  const puffs: [number, number, number, number][] = []
  for (let i = 0; i < 9; i++) puffs.push([i / 9 * Math.PI * 2, .78 + (i % 3) * .1, .5 + (i % 2) * .5, 2.6 + (i % 3) * .45])
  for (let i = 0; i < 4; i++) puffs.push([i / 4 * Math.PI * 2 + .4, .3, 1.5, 3.2])
  return puffs
}

/** The views alive now. Only one draws: the highest ranked (the full chart over the panel's preview), else the newest. */
const views: { rank: number }[] = []
const drawing = () => views.reduce((best, view) => view.rank >= best.rank ? view : best, views[0])

/**
 * Draws the chart inside `host`, moving the names in `overlay()` along. Resolves once the first frame is drawn, or
 * undefined without WebGL.
 */
export async function seaView(host: HTMLElement, overlay: () => HTMLElement | null, start: { frame: SeaFrame, marks: SeaMarks, rank: number }, onLost: () => void): Promise<SeaView | undefined> {
  if (!webglWorks()) return undefined
  const world = await loadWorld()
  const { THREE, scene, sun, anchors } = world
  const me = { rank: start.rank }
  views.push(me)
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  host.append(renderer.domElement)
  let gone = false
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    if (!gone) onLost()
  })

  const camera = new THREE.PerspectiveCamera(32, 1, .5, 900)
  const pitch = .9
  let frame = start.frame
  let marks = start.marks
  let size = { w: 1, h: 1 }
  let dirty = true
  let ready = false
  const measure = () => {
    const box = { w: host.clientWidth, h: host.clientHeight }
    if (!box.w || !box.h || (box.w === size.w && box.h === size.h)) return
    size = box
    renderer.setSize(size.w, size.h, false)
    dirty = true
    // A resized canvas comes up blank, so the drawing view fills it again before the page shows it.
    if (ready && drawing() === me) draw()
  }
  // The camera looks north and down at the frame's middle, far enough back that `across` fills the width there.
  const place = () => {
    camera.aspect = size.w / size.h
    const [x, z] = [frame.x * scale, frame.y * scale]
    const distance = frame.across * scale / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect)
    camera.position.set(x, Math.sin(pitch) * distance, z + Math.cos(pitch) * distance)
    camera.lookAt(x, 0, z)
    camera.near = distance * .15
    camera.far = distance * 6
    camera.updateProjectionMatrix()
    // The views share the sun and the haze, so each sets them for itself before it draws.
    const fog = scene.fog as Fog
    fog.near = distance * .95
    fog.far = distance * 2.3
    const reachOfSun = Math.max(20, frame.across * scale * .8)
    sun.position.set(x - 40, 90, z + 36)
    sun.target.position.set(x, 0, z)
    sun.target.updateMatrixWorld()
    Object.assign(sun.shadow.camera, { left: -reachOfSun, right: reachOfSun, top: reachOfSun, bottom: -reachOfSun, near: 10, far: 240 })
    sun.shadow.camera.updateProjectionMatrix()
  }
  const spot = new THREE.Vector3()
  const pin = () => {
    const layer = overlay()
    if (!layer) return
    for (const element of layer.querySelectorAll<HTMLElement>('[data-island], [data-at]')) {
      const island = element.dataset.island as IslandId | undefined
      if (island) spot.copy(anchors.get(island)!)
      else {
        const [x, y, h] = element.dataset.at!.split(' ').map(Number)
        spot.set(x * scale, h, y * scale)
      }
      spot.project(camera)
      const shown = spot.z < 1 && Math.abs(spot.x) < 1.2 && Math.abs(spot.y) < 1.2
      element.style.transform = `translate(${((spot.x + 1) / 2 * size.w).toFixed(1)}px, ${((1 - spot.y) / 2 * size.h).toFixed(1)}px) translate(-50%, ${element.dataset.pin === 'middle' ? -50 : -100}%)`
      element.style.visibility = shown ? 'visible' : 'hidden'
    }
  }
  const draw = () => {
    if (world.owner !== me) {
      world.apply(marks)
      world.owner = me
    }
    place()
    renderer.render(scene, camera)
    dirty = false
  }

  // Drawing: the sea moves about thirty times a second unless motion is turned down; nothing is drawn while the
  // view is off screen, the page hidden or a newer view open.
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let seen = true
  let last = 0
  let loop = 0
  const step = (now: number) => {
    loop = requestAnimationFrame(step)
    if (!seen || document.hidden || drawing() !== me) return
    if (still ? dirty || world.owner !== me : now - last > 32) {
      last = now
      if (!still) world.tick(now / 1000)
      draw()
    }
    pin()
  }
  const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting })
  watch.observe(host)
  const resize = new ResizeObserver(measure)
  resize.observe(host)
  measure()
  world.owner = undefined
  draw()
  ready = true
  loop = requestAnimationFrame(step)

  const ray = new THREE.Raycaster()
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  return {
    frame: next => {
      frame = next
      dirty = true
    },
    marks: next => {
      marks = next
      world.owner = undefined
      dirty = true
    },
    pick: (x, y) => {
      place()
      ray.setFromCamera(new THREE.Vector2(x / size.w * 2 - 1, 1 - y / size.h * 2), camera)
      let best: IslandId | undefined
      let nearest = 1.3
      for (const id of ids) {
        floor.constant = -(baseOf(id) + .4)
        const hit = ray.ray.intersectPlane(floor, spot)
        const off = hit ? reach(id, hit.x, hit.z) : Infinity
        if (off < nearest) [best, nearest] = [id, off]
      }
      return best
    },
    dispose: () => {
      gone = true
      cancelAnimationFrame(loop)
      watch.disconnect()
      resize.disconnect()
      views.splice(views.indexOf(me), 1)
      if (world.owner === me) world.owner = undefined
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    },
  }
}

