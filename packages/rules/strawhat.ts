// The Straw Hat mode (world/strawhat.ts): the players sail in Luffy's crew. Luffy decides where and when; the party
// follows him from island to island (whoever is left behind is brought back aboard), and the story holds while the
// island's chapter or a fight is unfinished, so everything canon after it happens later. This file also blocks what a
// crew member cannot do on their own (found a crew, buy ships, choose the route, recruit) and puts up the posters.
import { locations, npcs } from '../shared/protocol.ts'
import type { Intent, IslandId, LocationId, ShipPart } from '../shared/protocol.ts'
import { canonTimeline, minuteOf } from '../world/canon.ts'
import { hasFlag, setFlag } from '../world/flags.ts'
import { reunionMinute } from '../world/newworld.ts'
import { islandAt, islands } from '../world/sea.ts'
import { canonShipAt, crewWithLuffy, isStrawHat, luffyLeaves, luffyNextIsland, posters } from '../world/strawhat.ts'
import { advanceTimeline, eventTime } from '../world/timeline.ts'
import { npcPlace, party } from '../world/village.ts'
import type { Member, World } from '../world/village.ts'
import { chapterHere } from './chapters.ts'
import { castVote, dropBallots, waitingLine, withdrawVote } from './consensus.ts'
import { maxSTA } from './engine.ts'
import type { Result, Roll } from './engine.ts'
import { raiseCaps } from './gates.ts'
import { offerSeaEvent } from './sea-life.ts'
import { train } from './timeskip.ts'

const stop = (text: string): Result => ({ text, rejected: true })

/** The island the crew is at: where the ship lies (it follows Luffy), else where the first player stands. */
export function crewIsland(world: World): IslandId {
  const first = party(world)[0]?.character?.place
  return world.ship ? islandAt(world.ship.port) : islandAt(first ?? 'dock')
}

/**
 * While the island's chapter is unfinished (or a fight goes on), the story waits: the clock may not reach the moment
 * Luffy leaves the island, nor the canon event that settles it without the party. Returns the last minute allowed.
 */
export function storyHold(world: World): { limit: number, why: string } | undefined {
  if (!isStrawHat(world) || !world.started) return undefined
  const island = crewIsland(world)
  const here = chapterHere(world, island)
  const open = !!here && !here.state?.ending && !here.closed && !here.done && !here.waiting
  if (!open && !world.combat) return undefined
  const leaves = luffyLeaves(world, island, world.minute)
  const settles = canonTimeline.filter(event => event.island === island && !world.timeline?.[event.id] &&
    (event.id === here?.chapter.canon || event.effect?.close?.includes(island) || event.effect?.evacuate?.from === island)).map(event => eventTime(world, event))
  const limit = Math.min(...[...(leaves ? [minuteOf(leaves.at)] : []), ...settles]) - 1
  if (!Number.isFinite(limit)) return undefined
  return { limit, why: open ? '「' + here!.chapter.title + '」' : '這場戰鬥' }
}

/** Keeps the clock inside the hold after an action moved it. Returns a note the first time the story waits at a spot.
 * Even without a hold, one action never carries the crew past Luffy's next landing: a long wait stops at the next
 * island, so its story is never skipped. */
export function holdClock(world: World, before: number) {
  if (isStrawHat(world) && world.started) {
    const landing = luffyNextIsland(world, crewIsland(world), before)
    if (landing && world.minute > minuteOf(landing.at)) world.minute = Math.max(before, minuteOf(landing.at))
  }
  const hold = storyHold(world)
  if (!hold || world.minute <= hold.limit) return ''
  world.minute = Math.max(before, hold.limit)
  if (world.heldAt === hold.limit) return ''
  world.heldAt = hold.limit
  return '（原作的行程順延：' + hold.why + '結束之前，魯夫不會出航，島上的事也會等你們。）'
}

/**
 * Moves the clock after an action: it stays inside the story's hold, canon plays out, and the crew follows Luffy.
 * Returns the news to post (with their minutes) and the lines about the crew.
 */
export function passTime(world: World, minutes: number, roll: Roll) {
  const before = world.minute
  world.minute += minutes
  const held = holdClock(world, before)
  const news = advanceTimeline(world)
  const follow = followCaptain(world, roll)
  return { news: [...news, ...follow.news], lines: [...held ? [held] : [], ...follow.lines] }
}

/** The canon ship of the day, lying wherever Luffy is. A new ship comes out of the yard whole. */
function syncShip(world: World, port: LocationId) {
  const canon = canonShipAt(world.minute)
  const ship = world.ship ??= { owner: world.members[0].id, port, hull: 100, wood: 0, trips: 0 }
  ship.parts ??= {}
  if (ship.name !== canon.name || ship.model !== canon.model) Object.assign(ship, { name: canon.name, model: canon.model, parts: {}, hull: 100 })
  // The shipwrights keep improving her: canon parts are the least she has.
  for (const [part, level] of Object.entries(canon.parts)) ship.parts![part as ShipPart] = Math.max(ship.parts?.[part as ShipPart] ?? 0, level!)
  if (canon.coated) ship.coated = true
  ship.port = port
}

/** Sets a new room up as Luffy's crew on the morning he leaves Foosha Village. */
export function startStrawHat(world: World) {
  world.mode = 'strawhat'
  world.crew = true
  world.minute = 6 * 60
  ;(world.npcPlaces ??= {}).luffy = 'dock'
  Object.assign(world.npcFacts ??= {}, {
    luffy: '今天要出海。他說要找十個夥伴，第一個就是你們。',
    keeper: '魯夫今天要帶著你們出海了。她替大家包了便當，叮嚀你們別讓他餓肚子。',
    mayor: '魯夫那小子真的要出海當海賊了，還拉著你們一起去。他嘴上罵著，眼眶卻紅了。',
  })
  for (const member of party(world)) {
    member.character!.place = 'dock'
    member.character!.conversingWith = null
  }
  syncShip(world, 'dock')
  keepCrewTogether(world)
}
export const strawHatOpening = '天剛亮，風車村的港口邊，魯夫跳上一艘小船，回頭朝你們大喊：「喂——！你們也一起來吧！我要成為海賊王，你們就是我的夥伴！」' +
  '瑪琪諾在岸上揮手，村長一邊罵一邊偷偷抹眼淚。從今天起，你們就是草帽一夥的人了。船長是魯夫——航線和出航的時間，都由他決定。' +
  '在港口準備好了，就說「出航」。'

/** What happens once the clock moved: Luffy's route plays out, and the crew follows him wherever he goes. */
export function followCaptain(world: World, roll: Roll): { news: { minute: number, text: string }[], lines: string[] } {
  const news: { minute: number, text: string }[] = []
  const lines: string[] = []
  if (!isStrawHat(world) || !world.started) return { news, lines }
  for (let guard = 0; guard < 8; guard++) {
    const crew = party(world)
    if (!crew.length) break
    const from = crewIsland(world)
    const luffy = npcPlace(world, 'luffy')
    if (luffy) {
      const island = islandAt(luffy)
      // He went straight on to another island: the ship sailed with him, and so did the crew.
      if (island !== from) {
        sailTo(world, from, island, luffy, roll, lines, news)
        continue
      }
      const left = crew.filter(m => islandAt(m.character!.place) !== island)
      if (left.length) {
        for (const m of left) {
          m.character!.place = luffy
          m.character!.conversingWith = null
        }
        lines.push(left.map(m => m.character!.name).join('、') + '被魯夫叫回了船上，跟著來到' + locations[luffy] + '。')
      }
      syncShip(world, islands[island].port)
      break
    }
    // Luffy has set sail: the crew is aboard and goes where he goes next.
    const next = luffyNextIsland(world, from, world.minute)
    if (!next) break
    world.minute = Math.max(world.minute, minuteOf(next.at))
    news.push(...advanceTimeline(world))
  }
  keepCrewTogether(world)
  lines.push(...putUpPosters(world))
  return { news, lines }
}
/** The crew sails with Luffy from one island to the next: everyone aboard, the ship at the new port. */
function sailTo(world: World, from: IslandId, to: IslandId, place: LocationId, roll: Roll, lines: string[], news: { minute: number, text: string }[]) {
  const crossesTwoYears = (world.ship?.trips ?? 0) >= 0 && world.minute >= reunionMinute && !party(world).every(m => m.character!.haki?.trained)
  if (crossesTwoYears) lines.push(...twoYears(world, roll))
  if (world.ship) world.ship.trips += 1
  for (const m of party(world)) {
    const c = m.character!
    c.place = place
    c.conversingWith = null
    if (c.hp > 0) c.sta = maxSTA(c)
  }
  syncShip(world, islands[to].port)
  delete world.seaEvent
  lines.push('【出航】魯夫站在船頭大喊：「出發啦！」' + shipLabel(world) + '離開了' + islands[from].name + '。' +
    '第 ' + (Math.floor(world.minute / 1440) + 1) + ' 天，你們跟著他抵達' + islands[to].name + '的' + locations[place] + '。')
  news.push(...advanceTimeline(world))
  lines.push(...raiseCaps(world))
  const event = offerSeaEvent(world, to)
  if (event) lines.push(event.trim())
}
const shipLabel = (world: World) => world.ship?.name ? '「' + world.ship.name + '」' : '船'

/** Two years with Rayleigh beside Luffy on Rusukaina, then the reunion at Sabaody. */
function twoYears(world: World, roll: Roll) {
  const lines = ['頂上戰爭之後，魯夫在馬林福特敲響了十六聲鐘，手臂上寫著「3D2Y」。你們留在他身邊，跟著冥王雷利在無人島魯斯卡伊納修行。', '——兩年後——']
  for (const m of party(world)) lines.push(train(m.character!, roll))
  return lines
}

/** The Straw Hats at Luffy's side stand where he stands, so the players meet and talk to them there. */
export function keepCrewTogether(world: World) {
  const luffy = npcPlace(world, 'luffy')
  if (!luffy) return
  for (const npc of crewWithLuffy(world)) if (!world.companions?.[npc]) (world.npcPlaces ??= {})[npc] = luffy
}

/** Canon moments put the crew on new wanted posters: every player's bounty rises to at least the poster's. */
export function putUpPosters(world: World) {
  const lines: string[] = []
  for (const [event, bounty, text] of posters) {
    if (!world.timeline?.[event] || hasFlag(world, 'poster:' + event)) continue
    setFlag(world, 'poster:' + event)
    lines.push('【懸賞單】' + text)
    for (const m of party(world)) {
      const c = m.character!
      if (c.bounty >= bounty) continue
      c.bounty = bounty
      lines.push(c.name + '的懸賞金：' + bounty.toLocaleString('en-US') + ' 貝里。')
    }
  }
  return lines
}

/** 出航: tells Luffy the crew is ready, and the clock runs on to the moment he sets sail. */
export function setSail(world: World): Result {
  if (world.combat) return stop('戰鬥還沒結束，魯夫不會丟下大家出航。')
  const hold = storyHold(world)
  if (hold) return stop(hold.why + '還沒結束。魯夫說：「還有事沒做完啦！」打完島上的事，他才會出航。')
  const island = crewIsland(world)
  const leaves = luffyLeaves(world, island, world.minute)
  if (!leaves) return stop('魯夫還沒有下一站的打算。')
  const minutes = Math.max(1, minuteOf(leaves.at) - world.minute)
  return { text: '你們跟魯夫說準備好了。魯夫咧嘴一笑：「好！出航啦！」', minutes, announce: true }
}

export const sailKey = (world: World) => 'sail:' + crewIsland(world)

/**
 * 「出航」 in the Straw Hat mode is a vote (rules/consensus.ts): Luffy sets sail once most of the crew said they are
 * ready. 「取消出航準備」 takes a vote back.
 */
export function voteToSail(world: World, actor: Member, agree: boolean): Result {
  const c = actor.character!
  const key = sailKey(world)
  dropBallots(world, 'sail:', key)
  if (!agree) return withdrawVote(world, actor, key)
    ? { text: c.name + '說還沒準備好出航。', announce: true }
    : stop('你還沒說要出航。')
  // Check first, so nobody votes for a departure that cannot happen yet.
  const blocked = setSail(world)
  if (blocked.rejected) return blocked
  const vote = castVote(world, actor, key, 1)
  if (!vote.carried) return { text: waitingLine(c.name, '跟魯夫出航', vote, '其他人也說「出航」就算同意；說「取消出航準備」可以收回。'), announce: true }
  const crew = party(world).length
  return crew < 2 ? blocked : { ...blocked, text: '全隊 ' + vote.votes + '／' + crew + ' 人準備好了。' + blocked.text }
}

/** What a crew member cannot do on their own in the Straw Hat mode, or undefined. */
export function strawHatBlock(world: World, intent: Intent, actor?: Member): Result | undefined {
  if (!isStrawHat(world)) return undefined
  switch (intent.kind) {
    case 'crew': return stop('你們已經是草帽海賊團的人了。船長是魯夫。')
    case 'recruit': case 'dismiss': case 'handover':
      return stop('誰能上船是船長說了算。魯夫說：「' + (intent.kind === 'recruit' ? '夥伴我自己找！' : '我的夥伴一個也不能少！') + '」')
    case 'challenge': return stop('草帽一夥不用打守關的海賊團。想練功，就說「四處找架打」。')
    case 'sail':
      if (['vote', 'ready', 'depart'].includes(intent.order)) return actor ? voteToSail(world, actor, true) : setSail(world)
      if (intent.order === 'unready' && actor) return voteToSail(world, actor, false)
      if (intent.order === 'buy') return stop('船是魯夫的，草帽一夥不買別的船。')
      return undefined
    case 'ship':
      if (['store', 'take'].includes(intent.order)) return undefined
      return stop('船是草帽一夥的，要換船、改裝或鍍膜，都照船長和船匠的安排。你們可以幫忙修船。')
  }
  return undefined
}

/** The Straw Hats fighting beside the players: Luffy and whoever of his crew is with him on that island. */
export function strawHatAllies(world: World, place: string) {
  if (!isStrawHat(world)) return []
  const luffy = npcPlace(world, 'luffy')
  if (!luffy || islandAt(luffy) !== islandAt(place as never)) return []
  return ['luffy' as const, ...crewWithLuffy(world)]
}

/** For the narrator: how this room is played. */
export function crewContext(world: World) {
  if (!isStrawHat(world)) return undefined
  const hold = storyHold(world)
  return {
    crew: '玩家是草帽海賊團的船員，船長是魯夫。航線和出航時間由魯夫決定，玩家不能自己成立海賊團、買船或招募原作人物。',
    withLuffy: crewWithLuffy(world).map(npc => npcs[npc]),
    ...(hold && { waiting: hold.why + '打完之前，魯夫不會出航。' }),
  }
}
