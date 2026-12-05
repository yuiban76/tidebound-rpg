// What the story's people think of the party. Two things shape it:
//  - deeds: what the party did to this person or in front of them (attacked, beat, saved, talked a lot, came to buy),
//  - legend: what the world says about the party. Something done on an island is heard there at once; anything that made
//    the paper reaches everyone half a day after it is printed. The same news sways people by who they are: beating a
//    tyrant pleases townsfolk and earns a pirate's respect, beating Marines angers every Marine.
// The attitude follows from both and changes the rules a little (prices, recruiting, talking someone down) and how the
// narrator lets them speak (they mention what they remember and what they heard).
import { npcs } from '../shared/protocol.ts'
import type { IslandId, NpcId, TalkTone } from '../shared/protocol.ts'
import { npcProfiles } from './foes.ts'
import type { Faction } from './foes.ts'
import { islandAt } from './sea.ts'
import { npcPlace } from './village.ts'
import type { World } from './village.ts'

export type Deed = { minute: number, text: string, weight: number, kind?: string }
/** One thing the world says about the party, and how it sways each kind of person (`all` for anyone not named). */
export type Legend = { minute: number, island: IslandId, text: string, sway: Partial<Record<Faction | 'all', number>>, paper?: boolean }
export type Regard = { deeds: Deed[], /** When they last greeted the party on their own (so news is told once). */ greeted?: number,
  /** When they last came looking for the party on their own (rules/storyteller.ts); the day they last granted an ask. */ visited?: number, askedDay?: number,
  /** Kind words taken today (they build slowly). */ kindDay?: number, kindToday?: number }

export const attitudes = [
  { at: -60, label: '敵視', tone: '對你們懷著敵意：說話帶刺、可能出言威脅或不想多談，但不會無故動手' },
  { at: -20, label: '戒備', tone: '對你們有戒心：保持距離、話不多，提防你們' },
  { at: 20, label: '中立', tone: '對你們沒有特別的感覺，照平常的樣子說話' },
  { at: 60, label: '友好', tone: '對你們有好感：熱情、願意多說一些、會替你們著想' },
  { at: Infinity, label: '信賴', tone: '非常信任或崇拜你們：真心相待、主動提供幫助與消息' },
] as const
export type Attitude = (typeof attitudes)[number]['label']

const deedsKept = 10
const legendKept = 40
/** Half a day for a printed story to reach every island. */
const travel = 12 * 60

type RegardWorld = Pick<World, 'minute' | 'members'> & Partial<Pick<World, 'regard' | 'legend' | 'companions' | 'npcPlaces' | 'npcFacts'>>

const factionOf = (npc: NpcId): Faction => npcProfiles[npc]?.faction ?? 'civilian'
const homeIsland = (world: RegardWorld, npc: NpcId) => {
  const place = npcPlace(world as World, npc)
  return place ? islandAt(place) : undefined
}

/** Records something the party did to (or in front of) this person. Repeats of the same kind add up in one line, up to `cap`. */
export function addDeed(world: RegardWorld, npc: NpcId, text: string, weight: number, kind?: string, cap?: number) {
  const regard = ((world.regard ??= {})[npc] ??= { deeds: [] })
  const same = kind ? regard.deeds.find(deed => deed.kind === kind) : undefined
  if (same) {
    same.weight = cap === undefined ? same.weight + weight : Math.max(-Math.abs(cap), Math.min(Math.abs(cap), same.weight + weight))
    same.minute = world.minute
    same.text = text
    return
  }
  regard.deeds.push({ minute: world.minute, text, weight, ...(kind && { kind }) })
  if (regard.deeds.length > deedsKept) regard.deeds.splice(0, regard.deeds.length - deedsKept)
}

/** Adds to the party's legend: what people will hear. A printed story travels everywhere; the rest stays on its island. */
export function addLegend(world: RegardWorld, island: IslandId, text: string, sway: Legend['sway'], paper = false) {
  const list = (world.legend ??= [])
  list.push({ minute: world.minute, island, text, sway, ...(paper && { paper: true }) })
  if (list.length > legendKept) list.splice(0, list.length - legendKept)
}

/** What this person has heard about the party: things done on their island, and whatever the paper carried. */
export function heardBy(world: RegardWorld, npc: NpcId) {
  const island = homeIsland(world, npc)
  return (world.legend ?? []).filter(item => item.minute <= world.minute &&
    (item.island === island || (item.paper && item.minute + travel <= world.minute)))
}

/** A deed counts less as it grows old (down to half after two months). */
const fade = (world: RegardWorld, minute: number) => 1 - Math.min(.5, (world.minute - minute) / (60 * 1440))

/** The attitude score, from −100 (sworn enemy) to 100 (would give their life for the party). */
export function regardScore(world: RegardWorld, npc: NpcId) {
  if (world.companions?.[npc]) return 80
  const faction = factionOf(npc)
  const own = (world.regard?.[npc]?.deeds ?? []).reduce((sum, deed) => sum + deed.weight * fade(world, deed.minute), 0)
  const heard = heardBy(world, npc).reduce((sum, item) => sum + (item.sway[faction] ?? item.sway.all ?? 0) * (item.island === homeIsland(world, npc) ? 1 : .6), 0)
  // The party's bounty: the law hates it, outlaws respect it.
  const bounty = Math.max(0, ...world.members.map(m => m.character?.bounty ?? 0))
  const wanted = bounty >= 300_000_000 ? 3 : bounty >= 100_000_000 ? 2 : bounty > 0 ? 1 : 0
  const law = faction === 'marine' || faction === 'government' ? -10 * wanted : faction === 'pirate' || faction === 'bandit' ? 5 * wanted : 0
  return Math.round(Math.max(-100, Math.min(100, own + Math.max(-40, Math.min(40, heard)) + law)))
}

export const attitudeOf = (score: number) => attitudes.find(a => score < a.at) ?? attitudes[attitudes.length - 1]

/** What the narrator needs about this person's feelings: the attitude, what they remember, what they heard. */
export function regardView(world: RegardWorld, npc: NpcId, detail = false) {
  const score = regardScore(world, npc)
  const attitude = attitudeOf(score)
  const remembers = (world.regard?.[npc]?.deeds ?? []).slice(-(detail ? 4 : 2)).map(deed => deed.text)
  const heard = heardBy(world, npc).slice(-(detail ? 3 : 1)).map(item => item.text)
  return { attitude: attitude.label, score, tone: attitude.tone, ...(remembers.length && { remembers }), ...(heard.length && { heard }) }
}

/** A small edge the attitude gives on checks with this person (recruiting, talking someone down). */
export const regardCheck = (world: RegardWorld, npc: NpcId) => {
  const score = regardScore(world, npc)
  return score <= -60 ? -4 : score <= -20 ? -2 : score < 20 ? 0 : score < 60 ? 2 : 4
}
/** What a merchant asks of the party: dearer for those they distrust, cheaper for friends; enemies get nothing. */
export function regardPrice(world: RegardWorld, npc: NpcId): number | 'refuse' {
  const score = regardScore(world, npc)
  return score <= -60 ? 'refuse' : score <= -20 ? 1.15 : score < 20 ? 1 : score < 60 ? .95 : .9
}

/**
 * People on this spot who come up to the party on their own because something new happened since they last did:
 * one line each, from the newest thing they remember or heard. Marks them as having greeted.
 */
export function greetings(world: RegardWorld, here: NpcId[]) {
  const lines: string[] = []
  for (const npc of here) {
    if (world.companions?.[npc]) continue
    const score = regardScore(world, npc)
    if (Math.abs(score) < 20) continue
    const regard = ((world.regard ??= {})[npc] ??= { deeds: [] })
    const news = [...(regard.deeds ?? []).map(deed => ({ minute: deed.minute, text: deed.text })), ...heardBy(world, npc)]
      .filter(item => item.minute > (regard.greeted ?? -1)).sort((a, b) => a.minute - b.minute).at(-1)
    if (!news) continue
    regard.greeted = world.minute
    const who = npcs[npc]
    lines.push(score >= 60 ? who + '一看到你們就迎了上來，' + (news.text.startsWith('【') ? '手裡揮著報紙：' : '') + '「' + clip(news.text) + '」那件事，到現在還掛在嘴邊。'
      : score >= 20 ? who + '朝你們點頭打招呼，看來聽說了「' + clip(news.text) + '」。'
        : score > -60 ? who + '看到你們，臉色沉了下來，還記得「' + clip(news.text) + '」。'
          : who + '一見到你們就瞪了過來，「' + clip(news.text) + '」的帳顯然還沒算完。')
  }
  return lines
}
const clip = (text: string) => { const plain = text.replace(/^【[^】]*】/, ''); return plain.length > 36 ? plain.slice(0, 35) + '…' : plain }

/**
 * How the player's words change someone's mind. Kindness builds slowly (a few points a day at most), harsh words cut
 * fast; flattery means nothing to someone who already dislikes the party, and an apology only helps where there is a
 * grudge, and only so far. Returns a line when the attitude moves to another level.
 */
const toneWeight: Record<TalkTone, number> = { kind: 2, praise: 2, help: 3, apology: 5, flatter: 1, rude: -5, insult: -9, threat: -12 }
const toneText: Record<TalkTone, string> = {
  kind: '對%s說了貼心的話', praise: '真心稱讚了%s', help: '主動說要幫%s的忙', apology: '向%s道了歉', flatter: '對%s說了一堆好聽話',
  rude: '對%s很沒禮貌', insult: '辱罵了%s', threat: '威脅了%s',
}
/** Kind words a person takes from the party in one day, at most. */
const kindPerDay = 4
export function hearWords(world: RegardWorld, npc: NpcId, tone: TalkTone | undefined, speaker: string) {
  if (!tone || world.companions?.[npc]) return ''
  const before = regardScore(world, npc)
  const day = Math.floor(world.minute / 1440)
  const regard = ((world.regard ??= {})[npc] ??= { deeds: [] })
  let weight = toneWeight[tone]
  if (tone === 'flatter' && before <= -20) weight = 0
  if (tone === 'apology' && before >= 0) weight = 1
  if (weight > 0) {
    const today = regard.kindDay === day ? regard.kindToday ?? 0 : 0
    weight = Math.min(weight, Math.max(0, kindPerDay - today))
    regard.kindDay = day
    regard.kindToday = today + weight
  }
  if (!weight) return ''
  const text = speaker + toneText[tone].replace('%s', npcs[npc])
  if (tone === 'apology') addDeed(world, npc, text, weight, 'apology', 20)
  else addDeed(world, npc, text, weight, weight > 0 ? 'kindWords' : 'harshWords', weight > 0 ? 15 : 60)
  const after = attitudeOf(regardScore(world, npc))
  return after.label !== attitudeOf(before).label ? '（' + npcs[npc] + '對你們的態度變成「' + after.label + '」。）' : ''
}
