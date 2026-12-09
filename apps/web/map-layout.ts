// Where each place sits on its island's walking map (0-100 across and down) and which paths join them. The flat map
// (world-map.tsx) and the 3D island (island-shape.ts) both lay the island out from these.
import type { LocationId } from '../../packages/shared/protocol.ts'
import { canonIslands } from '../../packages/world/canon.ts'
import { addedSites, islandLayouts } from '../../packages/world/sites.ts'
import { paths } from '../../packages/world/village.ts'

// Canon islands without a sites.ts layout share one: port bottom-left, then the middle and the far corner.
const canonLayout: [number, number][] = [[20, 74], [50, 46], [80, 20]]
const canonPoints = Object.fromEntries(Object.values(canonIslands).flatMap(island =>
  island.places.map(([id], index) => [id, canonLayout[index]]))) as Record<string, [number, number]>
const layoutPoints = Object.assign({}, ...Object.values(islandLayouts).map(layout => layout!.at)) as Record<string, [number, number]>
const canonShort = Object.fromEntries([...Object.values(canonIslands).flatMap(island => island.places), ...addedSites]
  .map(([id, short]) => [id, short])) as Record<string, string>

export const points = {
  ...canonPoints,
  square: [49, 54], tavern: [18, 73], dock: [81, 78], road: [74, 36], hill: [50, 14], goa: [18, 26],
  shellsPort: [20, 74], shellsTown: [50, 50], marineBase: [78, 20],
  orangePort: [20, 74], orangeStreet: [50, 44], petShop: [80, 66],
  ...layoutPoints,
} as Record<LocationId, [number, number]>
export const shortNames = {
  ...canonShort,
  square: '廣場', tavern: '酒吧', dock: '港口', road: '小路', hill: '科爾波山', goa: '哥亞',
  shellsPort: '港口', shellsTown: '大街', marineBase: '海軍基地',
  orangePort: '港口', orangeStreet: '大街', petShop: '寵物店',
} as Record<LocationId, string>
export const sites = Object.keys(points) as LocationId[]
export const roads = sites.flatMap((from, index) => paths[from].filter(to => sites.indexOf(to) > index)
  .map(to => [from, to] as const))

/** How far a point lies from a straight path. */
export function distance([x, y]: number[], [x1, y1]: number[], [x2, y2]: number[]) {
  const length = (x2 - x1) ** 2 + (y2 - y1) ** 2
  const t = length ? Math.min(1, Math.max(0, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / length)) : 0
  return Math.hypot(x - x1 - t * (x2 - x1), y - y1 - t * (y2 - y1))
}
