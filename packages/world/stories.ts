// What the AI writes in the background, and the small stories the rules run around the party. The rules always settle
// everything first and leave a plain version behind; the AI's writing (a front page, a day in the log, a boss's lines,
// the story of a request) only dresses it up, whenever the AI is free. Nothing ever waits for it.
import type { IslandId, NpcId } from '../shared/protocol.ts'
import type { World } from './village.ts'

/** Moments in a boss fight that get a line: the first round over, half HP, a fifth left, and falling. */
export const banterCues = ['open', 'hurt', 'desperate', 'down'] as const
export type BanterCue = (typeof banterCues)[number]
export type Banter = { npc: NpcId, lines: Partial<Record<BanterCue, string>>, said: BanterCue[] }

export type RequestKind = 'hunt' | 'deliver' | 'fetch'
/** A small request from someone on an island: clear out ruffians, carry word to someone, or bring them supplies. */
export type Request = {
  id: string, island: IslandId, giver: NpcId, kind: RequestKind
  /** deliver: who the word goes to. fetch: what and how many. */
  to?: NpcId, item?: string, count?: number
  reward: { beli: number, xp: number }
  title: string, text: string
  since: number, until: number
  /** Who finished it, once it is done. */
  doneBy?: string
  /** The AI has written its story (otherwise the plain one stands). */
  written?: true
}

export type Chore =
  | { id: string, kind: 'paper', day: number, headlines: string[] }
  | { id: string, kind: 'journal', day: number, events: string[] }
  | { id: string, kind: 'banter', npc: NpcId, fight: number, facts: string, party: string[], moves: string[] }
  | { id: string, kind: 'request', request: string }
export type ChoreInput = Chore extends infer C ? C extends Chore ? Omit<C, 'id'> : never : never

/** Chores waiting at most: the oldest are dropped (their plain versions stand). */
const choresKept = 12

/** Queues writing for the AI. Failed or dropped chores cost nothing: the plain version is already in the game. */
export function queueChore(world: Pick<World, 'chores' | 'minute'>, chore: ChoreInput) {
  const list = (world.chores ??= [])
  list.push({ ...chore, id: chore.kind + ':' + world.minute + ':' + list.length + ':' + Math.random().toString(36).slice(2, 7) } as Chore)
  if (list.length > choresKept) list.splice(0, list.length - choresKept)
}

/** The day a minute belongs to, counting from the 06:00 paper (day 0 is the first morning). */
export const storyDay = (minute: number) => Math.floor((minute - 360) / 1440)
