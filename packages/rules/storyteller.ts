// The small stories the rules run around the party, so the world does not only wait to be visited:
//  - asks: while talking, the player tries to get something out of someone (what they know, a better price, a favour);
//  - requests: now and then someone on an island asks the party for help (ruffians, a message, supplies);
//  - visits: people who love or hate the party come looking for them;
//  - boss lines: a boss shouts at the turning points of a fight;
//  - the paper and the journal: what the AI writes up when it is free.
// The rules settle every number here; the AI only writes words around them (world/stories.ts chores).
import { locations, npcs } from '../shared/protocol.ts'
import type { IslandId, NpcId, TalkAsk } from '../shared/protocol.ts'
import { partyLevel } from '../world/companions.ts'
import { hasFlag } from '../world/flags.ts'
import { npcFoe, npcProfiles } from '../world/foes.ts'
import type { Foe } from '../world/foes.ts'
import { seaOf } from '../world/gates.ts'
import { seaPay } from '../world/growth.ts'
import { specials } from '../world/market.ts'
import { stat } from '../world/races.ts'
import { addDeed, addLegend, regardCheck, regardScore } from '../world/regard.ts'
import { beli } from '../world/scale.ts'
import { islandAt, islands } from '../world/sea.ts'
import { queueChore, storyDay } from '../world/stories.ts'
import type { BanterCue, ChoreInput, Request, RequestKind } from '../world/stories.ts'
import { fxOf, rankOf } from '../world/talents.ts'
import { isTrader } from '../world/traders.ts'
import { goods, npcFacts, npcPlace, npcRole, party, people } from '../world/village.ts'
import type { Character, Combat, Member, World } from '../world/village.ts'
import { chapterHere, markName } from './chapters.ts'
import { beginFight } from './combat.ts'
import { grantXp, levelXp } from './engine.ts'
import type { Roll } from './engine.ts'

const dayOf = (world: Pick<World, 'minute'>) => Math.floor(world.minute / 1440)
const down = (world: World, npc: NpcId) => (world.npcDown?.[npc] ?? 0) > world.minute
/** Everyone the story placed on this island right now (not the party's companions, not knocked out). */
function islanders(world: World, island: IslandId) {
  return (Object.keys(people) as NpcId[]).filter(npc => {
    const place = npcPlace(world, npc)
    return place && islandAt(place) === island && !world.companions?.[npc] && !down(world, npc)
  })
}
/** A small present that fits who gives it: food or bandages from townsfolk and Marines, money from outlaws. */
function present(world: World, c: Character, npc: NpcId, roll: Roll) {
  const faction = npcProfiles[npc]?.faction ?? 'civilian'
  if (['pirate', 'bandit', 'tyrant'].includes(faction)) {
    const money = 300 * partyLevel(world) * seaPay[seaOf(islandAt(c.place))]
    c.money += money
    return beli(money)
  }
  const [item, count] = faction === 'marine' || faction === 'government' ? [goods.bandage.label, 2] : roll(2) === 1 ? [specials.meat.label, 2] : [goods.bandage.label, 1]
  c.inventory[item] = (c.inventory[item] ?? 0) + count
  return item + ' ×' + count
}

// ── Asks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A clue the chapter here would use (a mark that makes one of the scene's choices easier) that the party lacks. */
function chapterClue(world: World, island: IslandId) {
  const here = chapterHere(world, island)
  if (!here?.scene || here.done || here.closed || here.waiting) return undefined
  const carried = (here.chapter.carry ?? []).filter(([flag]) => hasFlag(world, flag)).map(([, mark]) => mark)
  const held = world.chapters?.[island]?.marks ?? carried
  const mark = here.scene.choices.flatMap(choice => (choice.easier ?? []).map(([m]) => m)).find(m => !held.includes(m))
  return mark ? { mark, name: markName(here.chapter, mark), start: here.chapter.start, carried } : undefined
}
/** A rumor of this island the party may hear (something that has not happened yet). */
const rumorOf = (world: World, island: IslandId) => (world.news ?? [])
  .filter(item => (item.kind === 'rumor' || item.kind === 'warning') && item.island === island && item.event && !world.timeline?.[item.event]).at(-1)

const refusals: Record<TalkAsk, string> = {
  secret: '含糊帶過，什麼也沒透露。', discount: '搖搖頭，說價錢就是價錢。', favor: '面有難色，說這次幫不上忙。',
}
/** How far a merchant goes down when talked into it, and for how long. */
export const bargain = { pct: 15, minutes: 1440 }

/**
 * The player tries to get something out of the person they are talking to. Someone who trusts the party (60 or more)
 * says yes, someone who hates them (−60 or less) says no, anyone else takes a 說服 check (WIL + 說服, the attitude helps).
 * One granted ask per person a day. Returns the line to add to the talk, or '' when there is nothing to settle.
 */
export function settleAsk(world: World, actor: Member, npc: NpcId, ask: TalkAsk, roll: Roll): string {
  const c = actor.character!
  const who = npcs[npc]
  if (world.companions?.[npc]) return ''
  const regard = ((world.regard ??= {})[npc] ??= { deeds: [] })
  if (regard.askedDay === dayOf(world)) return '\n（' + who + '今天已經幫過你們一次了，明天再開口吧。）'
  if (ask === 'discount' && !isTrader(npc)) return '\n（' + who + '不做買賣，談不上算便宜。）'
  const island = islandAt(c.place)
  // What there is to give, before any dice: nothing to tell or nothing to give costs no roll.
  const clue = ask === 'secret' ? chapterClue(world, island) : undefined
  const rumor = ask === 'secret' && !clue ? rumorOf(world, island) : undefined
  if (ask === 'secret' && !clue && !rumor) return '\n（' + who + '知道的，都已經告訴你們了。）'
  const score = regardScore(world, npc)
  const tier = npcProfiles[npc]?.tier ?? 0
  const dc = 10 + 2 * tier + (ask === 'discount' ? 2 : ask === 'favor' ? 1 : 0)
  let line: string
  let granted: boolean
  if (score <= -60) { granted = false; line = who + '冷冷地拒絕了，根本不想幫你們。' }
  else if (score >= 60) { granted = true; line = who + '很信任你們，' }
  else {
    const natural = roll(20)
    const total = natural + stat(c, 'WIL') + rankOf(c, '說服') + fxOf(c, 'persuade') + regardCheck(world, npc)
    granted = natural === 20 || (natural !== 1 && total >= dc)
    line = '說服判定 D20 ' + natural + '，合計 ' + total + '／' + dc + '，' + (granted ? '成功。' : '失敗。') + (granted ? '' : who + refusals[ask])
  }
  if (!granted) {
    addDeed(world, npc, c.name + '纏著' + who + '開口要東西', -1, 'pester', 6)
    return '\n' + line
  }
  regard.askedDay = dayOf(world)
  if (ask === 'secret' && clue) {
    const state = ((world.chapters ??= {})[island] ??= { scene: clue.start, marks: [...clue.carried], log: [] })
    state.marks.push(clue.mark)
    state.log.push('從' + who + '口中得知了' + clue.name + '。')
    return '\n' + line + who + '壓低聲音，把知道的事告訴了你們。【章節線索】得到「' + clue.name + '」。'
  }
  if (ask === 'secret') return '\n' + line + who + '說了一個傳聞：「' + rumor!.text.replace(/^【[^】]*】/, '') + '」'
  if (ask === 'discount') {
    ;(world.discounts ??= {})[npc] = { until: world.minute + bargain.minutes, pct: bargain.pct }
    return '\n' + line + who + '答應今天賣給你們的東西便宜 ' + bargain.pct + '%。'
  }
  return '\n' + line + who + '送了你們' + present(world, c, npc, roll) + '。'
}

/** The price cut a merchant agreed to, still good now (0 when none). */
export const discountOf = (world: Pick<World, 'discounts' | 'minute'>, npc: NpcId | undefined) => {
  const deal = npc && world.discounts?.[npc]
  return deal && deal.until > world.minute ? deal.pct : 0
}

// ── Requests ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Days a request stays open. */
export const requestDays = 2
/** What a fetch request may ask for, and what one costs (the reward pays it back with a little more). */
const wanted: [string, number][] = [[goods.bandage.label, goods.bandage.price], [goods.tonic.label, goods.tonic.price], [specials.meat.label, specials.meat.price]]

export const openRequests = (world: Pick<World, 'requests' | 'minute'>, island?: IslandId) =>
  (world.requests ?? []).filter(request => !request.doneBy && request.until > world.minute && (!island || request.island === island))

/**
 * Once a day on each island, someone there may ask the party for help: clear out ruffians (win a 四處找架打 fight
 * there), carry a word to someone, or bring supplies. Returns the line that says so, or undefined.
 */
export function offerRequest(world: World, actor: Member, roll: Roll): string | undefined {
  const c = actor.character!
  if (world.combat || c.hp <= 0 || world.calmStories) return undefined
  const island = islandAt(c.place)
  if ((world.requestDay?.[island] ?? -1) === dayOf(world) || openRequests(world, island).length) return undefined
  ;(world.requestDay ??= {})[island] = dayOf(world)
  const locals = islanders(world, island).filter(npc => !isTrader(npc) && regardScore(world, npc) > -20)
  const givers = locals.filter(npc => (npcProfiles[npc]?.faction ?? 'civilian') === 'civilian')
  if (!givers.length) return undefined
  const giver = givers[roll(givers.length) - 1]
  const others = locals.filter(npc => npc !== giver && npcPlace(world, npc) !== npcPlace(world, giver))
  const kinds: RequestKind[] = ['hunt', 'fetch', ...(others.length ? ['deliver' as const] : [])]
  const kind = kinds[roll(kinds.length) - 1]
  const level = partyLevel(world)
  const pay = seaPay[seaOf(island)]
  const name = npcs[giver]
  const base = { id: 'request:' + island + ':' + world.minute, island, giver, kind, since: world.minute, until: world.minute + requestDays * 1440 }
  let request: Request
  if (kind === 'hunt') {
    request = { ...base, reward: { beli: 1000 * level * pay, xp: .25 }, title: '趕走鬧事的惡棍',
      text: name + '說最近' + islands[island].name + '有惡棍鬧事，希望有人去教訓他們。（在島上說「四處找架打」打贏一場）' }
  } else if (kind === 'deliver') {
    const to = others[roll(others.length) - 1]
    request = { ...base, to, reward: { beli: 400 * level * pay, xp: .12 }, title: '替' + name + '帶話',
      text: name + '想請你們帶句話給' + npcs[to] + '（在' + locations[npcPlace(world, to)!] + '）。（找' + npcs[to] + '聊聊就算帶到）' }
  } else {
    const [item, price] = wanted[roll(wanted.length) - 1]
    const count = 1 + roll(3)
    request = { ...base, item, count, reward: { beli: Math.round(price * count * 1.6), xp: .1 }, title: '送' + item + '來',
      text: name + '需要 ' + count + ' 個' + item + '。（帶著東西找' + name + '聊聊就能交給他）' }
  }
  const list = (world.requests ??= [])
  list.push(request)
  if (list.length > 20) list.splice(0, list.length - 20)
  queueChore(world, { kind: 'request', request: request.id })
  return '【委託】' + name + '有事想拜託你們：「' + request.title + '」。（地圖分頁的委託卡片）'
}

/** Pays whoever finished a request: money, a little XP, the giver's gratitude and a word around the island. */
function finish(world: World, c: Character, request: Request) {
  request.doneBy = c.name
  c.money += request.reward.beli
  const xp = levelXp(c, request.reward.xp, 10)
  const levels = grantXp(c, xp, request.id)
  addDeed(world, request.giver, c.name + '幫' + npcs[request.giver] + '完成了「' + request.title + '」', 12, 'request', 30)
  addLegend(world, request.island, c.name + '幫' + npcs[request.giver] + '解決了麻煩', { civilian: 3 })
  return '【委託完成】「' + request.title + '」：' + c.name + '得到 ' + beli(request.reward.beli) + '、經驗 ' + xp + '。' + (levels ? levels : '')
}

/** Talking to someone may finish a request: the word is carried, or the supplies are handed over. */
export function requestOnTalk(world: World, actor: Member, npc: NpcId): string {
  const c = actor.character!
  const lines: string[] = []
  for (const request of openRequests(world, islandAt(c.place))) {
    if (request.kind === 'deliver' && request.to === npc) lines.push(finish(world, c, request))
    if (request.kind === 'fetch' && request.giver === npc) {
      const have = c.inventory[request.item!] ?? 0
      if (have < request.count!) { lines.push('（' + npcs[npc] + '還在等 ' + request.count + ' 個' + request.item + '，你身上只有 ' + have + ' 個。）'); continue }
      c.inventory[request.item!] = have - request.count!
      if (!c.inventory[request.item!]) delete c.inventory[request.item!]
      lines.push(finish(world, c, request))
    }
  }
  return lines.length ? '\n' + lines.join('\n') : ''
}

/** A training fight won on an island finishes its ruffian request, for the first winner. */
export function requestOnHunt(world: World, combat: Combat, winners: Member[]): string[] {
  if (!combat.hunt || !winners.length) return []
  return openRequests(world, islandAt(combat.place)).filter(request => request.kind === 'hunt')
    .map(request => finish(world, winners[0].character!, request))
}

// ── Visits ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The same person comes at most every three days, and somebody at most once a day. */
const visitGap = 3 * 1440
const anyVisitGap = 1440
/** Chance after an action that someone comes looking, when anyone could. */
export const visitChance = 15

/**
 * People on the island who love or hate the party (|attitude| 60 or more) sometimes come looking for them: friends bring
 * a present, enemies with a fighter's strength come for a fight, and townsfolk who hate them badmouth them instead.
 */
export function npcVisit(world: World, actor: Member, roll: Roll): string | undefined {
  const c = actor.character!
  if (world.combat || c.hp <= 0 || world.calmStories) return undefined
  if (world.lastVisit !== undefined && world.minute - world.lastVisit < anyVisitGap) return undefined
  const island = islandAt(c.place)
  const callers = islanders(world, island).filter(npc => npcPlace(world, npc) !== c.place && world.regard?.[npc]?.deeds.length &&
    (world.regard[npc]!.visited === undefined || world.minute - world.regard[npc]!.visited! >= visitGap))
    .map(npc => ({ npc, score: regardScore(world, npc) })).filter(({ score }) => Math.abs(score) >= 60)
    .sort((a, b) => Math.abs(b.score) - Math.abs(a.score))
  if (!callers.length || roll(100) > visitChance) return undefined
  const { npc, score } = callers[0]
  world.regard![npc]!.visited = world.minute
  world.lastVisit = world.minute
  const who = npcs[npc]
  const memory = world.regard![npc]!.deeds.at(-1)!.text
  if (score > 0) return '【來訪】' + who + '特地找到你們，說一直記得「' + memory + '」，送上' + present(world, c, npc, roll) + '。'
  if ((npcProfiles[npc]?.tier ?? 0) >= 1 && npcProfiles[npc]?.faction !== 'civilian') {
    beginFight(world, c.place, [npcFoe(npc, world.minute)], {})
    return '【尋仇】' + who + '帶著怒氣找上門來了，還記得「' + memory + '」！戰鬥開始。'
  }
  addLegend(world, island, who + '到處說' + c.name + '一行人的壞話', { civilian: -3 })
  return '【閒話】' + who + '在' + islands[island].name + '到處說你們的壞話，還提到「' + memory + '」。'
}

// ── Boss lines ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The fight's boss: the strongest named foe of officer strength or more. */
export const bossOf = (combat: Pick<Combat, 'foes'>): Foe | undefined =>
  combat.foes.filter(foe => foe.npc && foe.tier >= 3).sort((a, b) => b.tier - a.tier)[0]

/** When a boss fight starts, asks the AI for the boss's lines (the fight goes on without them until they come). */
export function banterChore(world: World): ChoreInput | undefined {
  const combat = world.combat
  if (!combat || combat.banter) return undefined
  const boss = bossOf(combat)
  if (!boss?.npc) return undefined
  combat.began ??= world.minute
  combat.banter = { npc: boss.npc, lines: {}, said: [] }
  const fighters = world.members.filter(m => combat.participants.includes(m.id)).map(m => m.character!)
  return {
    kind: 'banter', npc: boss.npc, fight: combat.began,
    facts: npcRole(world, boss.npc) + '。' + npcFacts(world, boss.npc).slice(0, 200),
    party: fighters.map(f => f.name), moves: [...new Set(fighters.flatMap(f => f.techniques.map(move => move.name)))].slice(0, 6),
  }
}

/** The boss's line for the moment the fight has reached, said once each; the worse moment wins when several come at once. */
export function banterLines(combat: Combat): string[] {
  const banter = combat.banter
  const boss = banter && combat.foes.find(foe => foe.npc === banter.npc)
  if (!banter || !boss) return []
  const reached: BanterCue[] = [
    ...(combat.round >= 2 ? ['open' as const] : []),
    ...(boss.hp <= boss.maxHp / 2 ? ['hurt' as const] : []),
    ...(boss.hp <= boss.maxHp / 5 ? ['desperate' as const] : []),
    ...(boss.down ? ['down' as const] : []),
  ].filter(cue => !banter.said.includes(cue))
  const cue = [...reached].reverse().find(at => banter.lines[at])
  if (!cue) return []
  banter.said.push(...reached.slice(0, reached.indexOf(cue) + 1))
  return ['【' + npcs[banter.npc] + '】「' + banter.lines[cue] + '」']
}

// ── The journal ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** The day the log should write up now (the last full day), once; undefined when there is none yet. */
export function journalDue(world: World): number | undefined {
  const today = storyDay(world.minute)
  if (world.journalDay === undefined) { world.journalDay = today; return undefined }
  if (today <= world.journalDay) return undefined
  world.journalDay = today
  return today - 1
}

/** The party's names, for the AI's writing. */
export const partyNames = (world: World) => party(world).map(m => m.character!.name)
