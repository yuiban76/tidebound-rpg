// The 3D sea chart's shape, worked out without Three.js so tests can check it; sea3d.ts turns it into meshes.
//
// The flat chart (seachart.ts: 2700 × 1250 units, y pointing south) shrinks tenfold into 3D units: x stays x, the
// chart's y becomes z, and y is up. The islands are the island map's own (island-shape.ts) made small, the Red Line a
// ragged wall of rock with Reverse Mountain rising where it crosses the Grand Line, and each sea lane runs over the
// water from one island's coast to the other's.
import type { IslandId } from '../../packages/shared/protocol.ts'
import { bands, chartIslands, chartLanes, newWorldEnd, redLine, reversePeak, seeded } from '../../packages/world/seachart.ts'
import { extent } from './island-shape.ts'

/** 3D units per chart unit. */
export const scale = .1
/** How much smaller an island is here than on the island map, and how much taller its hills are drawn. */
export const islandScale = .6
export const steepen = 2.4
/** The sea chart's islands are rounder and more ragged than the island map's. */
export const chartCoast = { power: 2.3, rough: .24 }
/** Half an island's width and depth around its chart spot, coast included. */
export const footprint = { x: extent.x * islandScale * .97, z: extent.z * islandScale * .97 }
/** Skypiea floats on its clouds; everything else sits on the sea. */
export const baseOf = (island: IslandId) => island === 'skypiea' ? 5 : 0

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const smooth = (from: number, to: number, n: number) => {
  const t = clamp((n - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Where an island's middle lies in 3D (x, z). */
export const islandAt = (island: IslandId): [number, number] => [chartIslands[island].at[0] * scale, chartIslands[island].at[1] * scale]
/** How far (x, z) lies from the island's middle, 1 being its coast. */
export const reach = (island: IslandId, x: number, z: number) => {
  const [cx, cz] = islandAt(island)
  return Math.hypot((x - cx) / footprint.x, (z - cz) / footprint.z)
}

// The Red Line: a wall about six units thick and seven high, its edges and top wandering, running past both ends of
// the chart. Where the far one meets Fish-Man Island it dips under the sea, the way through ten thousand metres down.
const fishmanGap = chartIslands.fishmanIsland.at[1] * scale
const ridges = [redLine.reverse, redLine.far].map(at => {
  const random = seeded('ridge3d' + at)
  return { x: at * scale, edge: Array.from({ length: 142 }, () => random()), top: Array.from({ length: 142 }, () => random()), gap: at === redLine.far }
})
/** A slow wiggle along the wall: knots four units apart from z = -220. */
const along = (knots: number[], z: number) => {
  const t = clamp((z + 220) / 4, 0, knots.length - 1.001)
  const i = Math.floor(t)
  const f = smooth(0, 1, t - i)
  return knots[i] * (1 - f) + knots[i + 1] * f
}
const [peakX, peakZ] = [reversePeak[0] * scale, reversePeak[1] * scale]
/** How far Reverse Mountain's slopes reach from its peak. */
export const mountainReach = 9

/** How high the Red Line and Reverse Mountain stand at (x, z); below 0 means open sea. */
export function cliff(x: number, z: number) {
  let y = -3
  for (const ridge of ridges) {
    const off = Math.abs(x - ridge.x)
    if (off > 8) continue
    const half = redLine.half * scale * (.85 + .3 * along(ridge.edge, z))
    const top = 6 + 2.2 * along(ridge.top, z)
    const gap = ridge.gap ? smooth(6.8, 4.6, Math.abs(z - fishmanGap)) : 0
    const wall = off > half ? -.6 - (off - half) : top * smooth(half, half * .4, off) * (1 - gap) - gap * 1.6
    y = Math.max(y, wall)
  }
  const fromPeak = Math.hypot(x - peakX, z - peakZ)
  if (fromPeak < mountainReach) y = Math.max(y, 15.5 * (1 - fromPeak / mountainReach) ** 1.35 - .4)
  return y
}

/** Points along an SVG path of the chart (absolute M, L, Q and C only), about `step` chart units apart. */
export function sample(path: string, step = 4): [number, number][] {
  const tokens = path.match(/[MLQC]|-?\d*\.?\d+/g) ?? []
  const points: [number, number][] = []
  let [x, y] = [0, 0]
  let command = 'M'
  const take = (n: number) => tokens.splice(0, n).map(Number)
  const curve = (at: (t: number) => [number, number], rough: number) => {
    const count = Math.max(2, Math.ceil(rough / step))
    for (let i = 1; i <= count; i++) points.push(at(i / count))
  }
  while (tokens.length) {
    if (/[MLQC]/.test(tokens[0]!)) command = tokens.shift()!
    if (command === 'M') {
      [x, y] = take(2)
      points.push([x, y])
      command = 'L'
    } else if (command === 'L') {
      const [x1, y1] = take(2)
      const [x0, y0] = [x, y]
      curve(t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], Math.hypot(x1 - x0, y1 - y0));
      [x, y] = [x1, y1]
    } else if (command === 'Q') {
      const [cx, cy, x1, y1] = take(4)
      const [x0, y0] = [x, y]
      curve(t => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t ** 2 * y1],
        Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy));
      [x, y] = [x1, y1]
    } else {
      const [c1x, c1y, c2x, c2y, x1, y1] = take(6)
      const [x0, y0] = [x, y]
      const at = (a: number, b: number, c: number, d: number, t: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d
      curve(t => [at(x0, c1x, c2x, x1, t), at(y0, c1y, c2y, y1, t)],
        Math.hypot(c1x - x0, c1y - y0) + Math.hypot(c2x - c1x, c2y - c1y) + Math.hypot(x1 - c2x, y1 - c2y));
      [x, y] = [x1, y1]
    }
  }
  return points
}

/** Each sea lane in 3D (x, z), from just off one island's coast to just off the other's. */
export function laneLines() {
  return chartLanes.map(lane => {
    const line = sample(lane.shape).map(([x, y]) => [x * scale, y * scale] as [number, number])
      .filter(([x, z]) => lane.ends.every(end => reach(end, x, z) > 1.12))
    return { id: lane.id, oneWay: !!lane.oneWay, ends: lane.ends, line }
  })
}

const [px, py] = reversePeak
/** The four canals up Reverse Mountain from the four Blues, and the one down into the Grand Line (chart paths). */
export const canals = {
  up: [
    `M${px + 20} ${bands.blueNorth[1]}Q${px + 6} ${py - 120} ${px} ${py - 30}`, `M${px - 20} ${bands.blueNorth[1]}Q${px - 6} ${py - 120} ${px} ${py - 30}`,
    `M${px - 20} ${bands.blueSouth[0]}Q${px - 10} ${py + 130} ${px} ${py - 30}`, `M${px + 20} ${bands.blueSouth[0]}Q${px + 10} ${py + 130} ${px} ${py - 30}`,
  ],
  down: `M${px} ${py - 30}Q${px + 6} ${py + 6} ${px + 66} ${py + 12}`,
}

/** The sea at a chart point: how much of it is Grand Line and Calm Belt, how far it lies beyond the story so far. */
export function seaAt(x: number, y: number) {
  const inside = (from: number, to: number) => smooth(from - 14, from + 14, y) * (1 - smooth(to - 14, to + 14, y))
  const grand = inside(...bands.grandLine)
  const calm = inside(...bands.calmNorth) + inside(...bands.calmSouth)
  const far = redLine.far + redLine.half
  const south = y > bands.blueSouth[0]
  let haze = 0
  if (x < redLine.reverse || x > newWorldEnd) haze = .5
  else if (x > far && (y < bands.calmNorth[0] || south)) haze = .42
  else if (x > redLine.reverse && x < redLine.far && south) haze = .42
  return { grand, calm, blue: Math.max(0, 1 - grand - calm), haze }
}

/** The names written on the water, as on the flat chart (centre, letter size in chart units). */
export const seaNames: { text: string, x: number, y: number, size: number, kind: 'sea' | 'band' | 'small' }[] = [
  { text: '東海', x: 930, y: 46, size: 46, kind: 'sea' }, { text: '南海', x: 1060, y: 1124, size: 46, kind: 'sea' },
  { text: '北海', x: 165, y: 199, size: 46, kind: 'sea' }, { text: '西海', x: 165, y: 1104, size: 46, kind: 'sea' },
  { text: '偉　大　航　路', x: 800, y: 524, size: 32, kind: 'band' }, { text: '新世界', x: 168, y: 679, size: 32, kind: 'band' },
  { text: '新　　世　　界', x: 2100, y: 524, size: 32, kind: 'band' },
  { text: '北海', x: 2100, y: 207, size: 22, kind: 'small' }, { text: '西海', x: 2100, y: 1112, size: 22, kind: 'small' },
  ...[[2100, 450], [2100, 911], [960, 450], [690, 911]].map(([x, y]) => ({ text: '無　風　帶', x, y, size: 22, kind: 'small' as const })),
]

/** Sea kings asleep in the Calm Belts (chart x, y, which way they face). */
export const seaKings = [[600, 455, 1], [1270, 450, -1], [860, 915, -1], [520, 925, 1], [1600, 915, 1], [120, 450, 1], [1900, 450, -1], [2300, 920, 1]] as const
