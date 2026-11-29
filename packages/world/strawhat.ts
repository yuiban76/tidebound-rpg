// The Straw Hat mode: the players are members of Luffy's crew from Day 1. Luffy is the captain: he decides where the
// ship goes and when, the crew follows his canon route, and the canon ships carry them. This file holds the data
// and the pure helpers; the rules (following the captain, holding the story, fights) are in rules/strawhat.ts.
import type { IslandId, NpcId, ShipModel, ShipPart } from '../shared/protocol.ts'
import { luffyRoute, minuteOf } from './canon.ts'
import { hasFlag } from './flags.ts'
import { islandAt } from './sea.ts'
import type { World } from './village.ts'

type Day = [number, number]
export type Mode = 'free' | 'strawhat'
export const modeLabels: Record<Mode, string> = { free: '自由冒險', strawhat: '草帽一夥的夥伴' }
export const modeAbout: Record<Mode, string> = {
  free: '你們是一群老朋友，自己成立海賊團、自己選船長、自己決定航線。原作照自己的時間進行。',
  strawhat: '第 1 天和魯夫一起從風車村出海，成為草帽一夥的夥伴。船長是魯夫：航線、出航時間和船都跟著原作；你們打完島上的章節，他才會出航。',
}
export const isStrawHat = (world: Pick<World, 'mode'>) => world.mode === 'strawhat'

/** Times the canon crew is not at Luffy's side, so they cannot fight beside the players. */
const away: [NpcId[], Day, Day][] = [
  [['vivi'], [27, 8], [99_999, 0]],
  [['usopp'], [44, 22], [53, 8]],
  [['robin'], [46, 20], [48, 12]],
  // Bartholomew Kuma sends every one of them flying; the two years follow.
  [['zoro', 'nami', 'usopp', 'sanji', 'chopper', 'robin', 'franky', 'brook'], [59, 12], [803, 8]],
  // Dressrosa: the Sunny sails ahead to Zou with half the crew.
  [['nami', 'chopper', 'sanji', 'brook'], [813, 8], [823, 10]],
  // Sanji is taken to his wedding; Luffy goes after him while the others go on to Wano.
  [['sanji'], [819, 18], [831, 18]],
  [['zoro', 'usopp', 'robin', 'franky'], [824, 12], [834, 10]],
]

/** Everyone Luffy has won over by now (canon), in the order they joined. */
export const crewJoined = (world: Pick<World, 'minute'>): NpcId[] =>
  luffyRoute.filter(stop => stop.joins && minuteOf(stop.at) <= world.minute).map(stop => stop.joins!)
/** Whether a Straw Hat is away from Luffy's side right now, and when they come back (undefined: for good). */
export function crewAway(world: Pick<World, 'minute'>, npc: NpcId) {
  const gone = away.find(([who, from, until]) => who.includes(npc) && world.minute >= minuteOf(from) && world.minute < minuteOf(until))
  return gone && { until: gone[2][0] > 9_000 ? undefined : minuteOf(gone[2]) }
}
/** The Straw Hats at Luffy's side right now: everyone who has joined by now (canon) and is not away. */
export function crewWithLuffy(world: Pick<World, 'minute'>): NpcId[] {
  return crewJoined(world).filter(npc => !crewAway(world, npc))
}

/** How Luffy fights beside the players (the others use their companion profiles in companions.ts). */
export const luffyFight = { hp: 90, def: 16, attr: 4, skill: 6, die: 8, bonus: 4, move: '橡膠火箭砲' }

/** The canon ships, by the day they carry the crew. */
export const canonShips: { from: Day, name: string, model: ShipModel, parts: Partial<Record<ShipPart, number>>, coated?: boolean }[] = [
  { from: [1, 0], name: '魯夫的小船', model: 'boat', parts: {} },
  { from: [4, 12], name: '前進梅利號', model: 'caravel', parts: { cannon: 1, cabin: 1 } },
  { from: [48, 14], name: '卡雷拉公司借來的船', model: 'caravel', parts: { cannon: 1 } },
  { from: [53, 8], name: '千陽號', model: 'adam', parts: { cannon: 2, armor: 2, sail: 2, cabin: 2, lookout: 1 } },
  { from: [803, 8], name: '千陽號', model: 'adam', parts: { cannon: 3, armor: 3, sail: 3, cabin: 3, lookout: 2 }, coated: true },
]
export const canonShipAt = (minute: number) => canonShips.findLast(ship => minuteOf(ship.from) <= minute)!

/** Canon moments when the world puts up new wanted posters, and each player's bounty from then on (at least). */
export const posters: [event: string, bounty: number, text: string][] = [
  ['arlong', 5_000_000, '可可亞西村的事傳開了，海軍貼出了草帽一夥的懸賞單，你們的臉也在上面。'],
  ['alabasta', 20_000_000, '打倒七武海的消息傳遍了偉大航路，草帽一夥的懸賞金跟著翻了好幾倍。'],
  ['enies', 60_000_000, '向世界政府宣戰之後，草帽一夥的每個人都被貼上了新的懸賞單。'],
  ['fishman', 100_000_000, '兩年後的草帽一夥重新出現，新的懸賞單貼滿了夏波帝。'],
  ['dressrosa', 200_000_000, '扳倒唐吉訶德家族之後，海軍把草帽一夥列為最危險的海賊之一。'],
  ['wanoDawn', 500_000_000, '四皇凱多倒下，草帽一夥的船長成了新的四皇，你們的懸賞金也跟著飛漲。'],
]

/** Luffy's next stop that takes him off this island (to sea or elsewhere), after `after`. */
export function luffyLeaves(world: Pick<World, 'members' | 'flags' | 'islandTasks' | 'defeated' | 'companions' | 'crew' | 'minute'>, island: IslandId, after: number) {
  return luffyRoute.find(stop => minuteOf(stop.at) > after && !(stop.unlessFlag && hasFlag(world, stop.unlessFlag)) &&
    (!stop.place || islandAt(stop.place) !== island))
}
/** Luffy's next stop on another island, after `after`. */
export function luffyNextIsland(world: Pick<World, 'members' | 'flags' | 'islandTasks' | 'defeated' | 'companions' | 'crew' | 'minute'>, island: IslandId, after: number) {
  return luffyRoute.find(stop => minuteOf(stop.at) > after && !!stop.place && islandAt(stop.place) !== island &&
    !(stop.unlessFlag && hasFlag(world, stop.unlessFlag)))
}
