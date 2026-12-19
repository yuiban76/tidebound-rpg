// The 3D island's shape, worked out without Three.js so tests can check it: how high the ground is anywhere, where the
// places, paths and jetty go, and which props stand where. map3d.ts turns it into meshes.
//
// The island lies in the x-z plane (x to the right, z towards the viewer, y up), its walking-map layout (map-layout.ts,
// 0-100 across and down) stretched over `extent`. The coast follows the same seeded bumps as the flat map's coastline
// (seachart.ts), so each island keeps its outline.
import { locations } from '../../packages/shared/protocol.ts'
import type { IslandId, LocationId } from '../../packages/shared/protocol.ts'
import { islandAt, islands } from '../../packages/world/sea.ts'
import { chartIslands, seeded } from '../../packages/world/seachart.ts'
import type { Biome } from '../../packages/world/seachart.ts'
import { walkMinutes } from '../../packages/world/village.ts'
import { points, roads } from './map-layout.ts'

/** Half the island's width and depth in 3D units. */
export const extent = { x: 7, z: 5 }
/** Where the coast sits, as a share of `extent`. */
const coastAt = .92
/** Ground this high is dry land; lower is beach or sea. */
export const beach = .12

export const toWorld = ([x, y]: readonly [number, number]): [number, number] => [(x - 50) / 50 * extent.x, (y - 50) / 50 * extent.z]

export const props = ['tree', 'pine', 'snowPine', 'palm', 'house', 'rock', 'cactus', 'deadTree', 'cloud', 'barrel', 'jetty', 'flag'] as const
export type Prop = typeof props[number]

/** What grows on each kind of island, the first most often. */
const growth: Record<Biome, Prop[]> = {
  green: ['tree', 'tree', 'pine', 'rock'], town: ['house', 'house', 'tree', 'house'], desert: ['cactus', 'rock', 'cactus'],
  snow: ['snowPine', 'snowPine', 'rock'], jungle: ['palm', 'palm', 'tree'], stone: ['rock', 'rock', 'pine'],
  dark: ['deadTree', 'deadTree', 'rock'], cloud: ['cloud'], sea: ['barrel', 'rock'],
}
const growthOf: Partial<Record<IslandId, Prop[]>> = { baratie: ['barrel'], impelDown: ['rock'] }
/** How tall the land rises inland. */
const relief: Record<Biome, number> = { green: .9, town: .5, desert: .45, snow: 1.3, jungle: 1, stone: 1.15, dark: .9, cloud: .3, sea: .25 }

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))
const smooth = (from: number, to: number, n: number) => {
  const t = clamp01((n - from) / (to - from))
  return t * t * (3 - 2 * t)
}

export type Place = { id: LocationId, x: number, z: number, y: number }
export type Link = { from: LocationId, to: LocationId, minutes: number, line: [number, number, number][], middle: [number, number, number] }
export type Thing = { prop: Prop, x: number, y: number, z: number, size: number, turn: number }
export type Shape = {
  island: IslandId, biome: Biome,
  /** Ground height at (x, z); below 0 is under the sea. */
  height: (x: number, z: number) => number,
  places: Place[], links: Link[], scenery: Thing[],
  jetty?: { x: number, y: number, z: number, turn: number },
}

/**
 * The island's shape. On the island map its coast is boxy, to leave room for the places; the sea chart asks for a
 * rounder, more ragged one (`power` 2 is an ellipse, `rough` how far the shore wanders in and out).
 */
export function islandShape(island: IslandId, { power = 3.4, rough = .09 } = {}): Shape {
  const { biome } = chartIslands[island]
  const random = seeded(island + 'land')
  const bumps = Array.from({ length: 22 }, () => 1 - rough / 2 + random() * rough)
  const box = (angle: number) => 1 / (Math.abs(Math.cos(angle)) ** power + Math.abs(Math.sin(angle)) ** power) ** (1 / power)
  const coast = (angle: number) => {
    const t = ((angle / (Math.PI * 2)) % 1 + 1) % 1 * bumps.length
    const i = Math.floor(t)
    const f = t - i
    const p = (k: number) => bumps[(i + k + bumps.length) % bumps.length]
    const bump = .5 * (2 * p(0) + (p(1) - p(-1)) * f + (2 * p(-1) - 5 * p(0) + 4 * p(1) - p(2)) * f ** 2 + (3 * p(0) - p(-1) - 3 * p(1) + p(2)) * f ** 3)
    return bump * box(angle) * coastAt
  }
  const lumps = seeded(island + 'relief')
  const grid = Array.from({ length: 9 * 7 }, () => lumps())
  const noise = (u: number, v: number) => {
    const [gx, gy] = [clamp01((u + 1) / 2) * 7.999, clamp01((v + 1) / 2) * 5.999]
    const [ix, iy] = [Math.floor(gx), Math.floor(gy)]
    const [fx, fy] = [smooth(0, 1, gx - ix), smooth(0, 1, gy - iy)]
    const at = (x: number, y: number) => grid[y * 9 + x]
    return (at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy
  }
  const spots = islands[island].places.map(id => {
    const [x, z] = toWorld(points[id])
    return { id, x, z }
  })
  // Mountains rise where a place is named for one.
  const peaks = spots.filter(spot => locations[spot.id].includes('山'))
  const raw = (x: number, z: number) => {
    const [u, v] = [x / extent.x, z / extent.z]
    const inland = 1 - Math.hypot(u, v) / coast(Math.atan2(v, u))
    if (inland < 0) return -.1 - 1.1 * smooth(0, .3, -inland)
    let y = beach * smooth(0, .07, inland) + relief[biome] * smooth(.06, .6, inland) * (.4 + .6 * noise(u, v))
    for (const peak of peaks) y += 1.2 * Math.exp(-((x - peak.x) ** 2 + (z - peak.z) ** 2) / 1.3) * smooth(0, .1, inland)
    return y
  }
  // Each place stands on a level patch of dry ground.
  const levels = spots.map(spot => Math.max(raw(spot.x, spot.z), beach + .04))
  const height = (x: number, z: number) => {
    let y = raw(x, z)
    spots.forEach((spot, i) => {
      const flat = smooth(.75, .38, Math.hypot(x - spot.x, z - spot.z))
      if (flat > 0) y = y * (1 - flat) + levels[i] * flat
    })
    return y
  }
  const places = spots.map((spot, i) => ({ ...spot, y: levels[i] }))

  // Paths: the same gentle bends as the flat map's.
  const links = roads.filter(([from]) => islandAt(from) === island).map(([from, to]) => {
    const [[x1, y1], [x2, y2]] = [points[from], points[to]]
    const bend = (seeded(from + to)() - .5) * .22
    const control = [(x1 + x2) / 2 - (y2 - y1) * bend, (y1 + y2) / 2 + (x2 - x1) * bend]
    const at = (t: number) => {
      const [x, z] = toWorld([(1 - t) ** 2 * x1 + 2 * (1 - t) * t * control[0] + t ** 2 * x2, (1 - t) ** 2 * y1 + 2 * (1 - t) * t * control[1] + t ** 2 * y2])
      return [x, height(x, z), z] as [number, number, number]
    }
    return { from, to, minutes: walkMinutes(from, to), line: Array.from({ length: 33 }, (_, i) => at(i / 32)), middle: at(.5) }
  })

  // Props keep clear of the places, the paths and each other; the jetty runs from the port out to sea.
  const pick = seeded(island + 'scenery')
  const kinds = growthOf[island] ?? growth[biome]
  const scenery: Thing[] = []
  const nearPath = (x: number, z: number) => links.some(link => link.line.some(([px, , pz]) => Math.hypot(px - x, pz - z) < .45))
  for (let i = 0; i < 500 && scenery.length < 64; i++) {
    const [x, z] = toWorld([4 + pick() * 92, 4 + pick() * 92])
    const [size, turn, kind] = [.85 + pick() * .4, pick() * Math.PI * 2, kinds[Math.floor(pick() * kinds.length)]]
    const y = height(x, z)
    if (y < beach + .05 || places.some(place => Math.abs(place.x - x) < 1.25 && Math.abs(place.z - z) < .8) ||
      scenery.some(thing => Math.hypot(thing.x - x, thing.z - z) < .62) || nearPath(x, z)) continue
    scenery.push({ prop: kind, x, y: kind === 'cloud' ? y + .15 : y, z, size, turn })
  }
  const port = places.find(place => place.id === islands[island].port)
  let jetty: Shape['jetty']
  if (port) {
    const [dx, dz] = [port.x, port.z].map(n => n / (Math.hypot(port.x, port.z) || 1))
    let step = 0
    while (step < 6 && height(port.x + dx * step, port.z + dz * step) > 0) step += .05
    jetty = { x: port.x + dx * (step - .25), y: beach, z: port.z + dz * (step - .25), turn: Math.atan2(dx, dz) }
  }
  return { island, biome, height, places, links, scenery, jetty }
}
