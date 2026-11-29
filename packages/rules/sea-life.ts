// The living sea in play: an event waiting for the crew's choice when they land, the bounty board in every port, the
// hunters a bounty brings at sea, and the paper's wanted posters (data in world/sea-life.ts).
import { locations } from '../shared/protocol.ts'
import { stat } from '../world/races.ts'
import { queuePaper } from '../world/flags.ts'
import { levelFoe } from '../world/foes.ts'
import type { Foe } from '../world/foes.ts'
import { seaOf } from '../world/gates.ts'
import { seaPay } from '../world/growth.ts'
import { addLegend } from '../world/regard.ts'
import { islandAt, islands } from '../world/sea.ts'
import { boardFor, bountyMarks, hunters, seaEvents, wantedTier } from '../world/sea-life.ts'
import type { SeaOption } from '../world/sea-life.ts'
import { rankOf } from '../world/talents.ts'
import { party } from '../world/village.ts'
import type { Character, Combat, Member, World } from '../world/village.ts'
import { beginFight } from './combat.ts'
import { grantXp, levelXp } from './engine.ts'
import type { Result, Roll } from './engine.ts'

const stop = (text: string): Result => ({ text, rejected: true })
const partyLevel = (world: Pick<World, 'members'>) => Math.max(1, Math.round(party(world).reduce((sum, m) => sum + m.character!.level, 0) / Math.max(1, party(world).length)))
const mostWanted = (world: World) => Math.max(0, ...party(world).map(m => m.character!.bounty))
const names = (world: World) => party(world).map(m => m.character!.name).join('、')

/** What a won event pays each winner, and what the world hears of it. */
export type Reward = NonNullable<Combat['reward']>

/** Pays a reward to everyone who earned it; returns the lines. */
export function payReward(world: World, winners: Character[], reward: Reward, island: string) {
  const lines: string[] = []
  const pay = seaPay[seaOf(island)]
  for (const c of winners) {
    const money = Math.round((reward.beli ?? 0) * 1_000 * c.level * pay)
    if (money) c.money += money
    if (reward.item) c.inventory[reward.item[0]] = (c.inventory[reward.item[0]] ?? 0) + reward.item[1]
    const xp = reward.xp ? grantXp(c, levelXp(c, reward.xp)) : ''
    lines.push(c.name + (money ? '得到 ' + money.toLocaleString('en-US') + ' 貝里' : '') + (reward.item ? (money ? '、' : '得到') + reward.item[0] + ' × ' + reward.item[1] : '') + (money || reward.item ? '。' : '') + xp)
  }
  if (reward.legend) addLegend(world, islandAt(winners[0]?.place ?? 'dock') as never, names(world) + '一行人' + reward.legend[0], reward.legend[1], true)
  return lines.filter(Boolean)
}

/**
 * On landing, now and then something happened on the way that waits for the crew's choice. It is the same for the
 * same voyage (no dice here), and a wanted crew can meet the Marines' inspection.
 */
export function offerSeaEvent(world: World, island: string) {
  if (world.calmSeas) return ''
  let seed = world.minute + (world.ship?.trips ?? 0) * 37
  for (const char of island) seed = (seed * 31 + char.codePointAt(0)!) >>> 0
  if (seed % 100 >= 40) return ''
  const open = seaEvents.filter(event => !event.wanted || mostWanted(world) > 0)
  const event = open[(seed >>> 3) % open.length]
  world.seaEvent = { id: event.id, island: island as never, since: world.minute }
  return '\n【航海途中】' + event.text + '\n' + event.options.map((option, i) => (i + 1) + '. ' + option.label).join('　') + '\n（輸入「選擇 1」等，或按地圖分頁的按鈕。）'
}

/** The crew answers the sea event waiting for them. Whoever is best at it rolls; a fight starts at once. */
export function chooseSeaEvent(world: World, actor: Member, choice: number, roll: Roll): Result {
  const pending = world.seaEvent
  if (!pending) return stop('現在沒有等著你們決定的海上事件。')
  if (world.combat) return stop('戰鬥還在進行中。')
  const event = seaEvents.find(item => item.id === pending.id)!
  const option = event.options[choice - 1]
  if (!option) return stop('只有 ' + event.options.length + ' 個選擇：' + event.options.map((o, i) => (i + 1) + '. ' + o.label).join('、') + '。')
  delete world.seaEvent
  const crew = party(world).filter(m => m.character!.hp > 0).map(m => m.character!)
  const island = pending.island
  const reward: Reward = { xp: option.xp, beli: option.beli, item: option.item, legend: option.legend }
  if (option.fight) {
    const level = partyLevel(world)
    const sea = seaOf(island)
    const foes: Foe[] = [
      ...(option.fight.lead ? [levelFoe('event:lead', option.fight.lead, level + 1, 'captain', sea, option.fight.faction, { xp: 30 * level })] : []),
      ...Array.from({ length: option.fight.count + Math.max(0, crew.length - 1) }, (_, i) =>
        levelFoe('event:' + i, option.fight!.name + (option.fight!.count > 1 || crew.length > 1 ? ' ' + '甲乙丙丁戊'[i] : ''), level, option.fight!.lead ? 'grunt' : 'captain', sea, option.fight!.faction, { xp: 10 * level })),
    ]
    beginFight(world, actor.character!.place, foes, { reward })
    return { text: option.label + '：' + option.win + '\n對手：' + foes.map(foe => foe.name).join('、') + '。', minutes: 10, announce: true }
  }
  if (option.check) {
    const best = crew.reduce((a, b) => score(b, option) > score(a, option) ? b : a)
    const natural = roll(20)
    const total = natural + score(best, option)
    const won = natural === 20 || (natural !== 1 && total >= option.check.dc)
    const line = best.name + '試著' + option.label + '：D20 ' + natural + '，合計 ' + total + '／' + option.check.dc + '，' + (won ? '成功。' : '失敗。')
    if (!won) {
      if (option.hull && world.ship) world.ship.hull = Math.max(1, world.ship.hull - option.hull)
      return { text: line + (option.lose ?? '') + (option.hull && world.ship ? '船體 −' + option.hull + '。' : ''), minutes: 20, announce: true }
    }
    return { text: line + option.win + '\n' + payReward(world, crew, reward, island).join('\n'), minutes: 20, announce: true }
  }
  if (option.fine) for (const c of crew) c.money -= Math.floor(c.money * option.fine)
  if (option.legend) addLegend(world, island, names(world) + '一行人' + option.legend[0], option.legend[1], true)
  return { text: option.label + '：' + option.win + (option.fine ? '每個人交出了身上一成的貝里。' : ''), minutes: 5, announce: true }
}
const score = (c: Character, option: SeaOption) => stat(c, option.check!.attr) + (option.check!.skill ? rankOf(c, option.check!.skill) : 0)

/** The wanted people on this port's board today, minus the ones already brought in. */
export function boardTargets(world: Pick<World, 'minute' | 'members' | 'boardDone'>, island: string) {
  const day = Math.floor(world.minute / 1440)
  const pay = seaPay[seaOf(island)]
  return boardFor(island as never, day, partyLevel(world)).map(target => ({ ...target, reward: 30_000 * target.level * pay }))
    .filter(target => !world.boardDone?.includes(target.id))
}
const night = (minute: number) => { const hour = Math.floor(minute % 1440 / 60); return hour >= 18 || hour < 6 }

/** 「看任務板」 lists today's wanted; 「接下懸賞 名字」 tracks one down at once. Only at an island's port. */
export function resolveBoard(world: World, actor: Member, wanted?: string): Result {
  const c = actor.character!
  const island = islandAt(c.place)
  if (islands[island].port !== c.place) return stop('賞金任務板貼在港口。先到' + locations[islands[island].port] + '。')
  if (world.combat) return stop('戰鬥還在進行中。')
  const targets = boardTargets(world, island)
  if (!wanted) {
    if (!targets.length) return { text: '任務板上今天的懸賞都被領走了，明天會貼新的。', directReply: true }
    return { text: '【賞金任務板】\n' + targets.map(t => t.name + '（' + t.level + ' 級）' + t.crime + '，賞金 ' + t.reward.toLocaleString('en-US') + ' 貝里' +
      (t.rule === 'alive' ? '，要活捉（用交涉讓他收手才算）' : t.rule === 'night' ? '，只在晚上 18:00～06:00 出沒' : '')).join('\n') + '\n（輸入「接下懸賞 名字」。）', directReply: true }
  }
  const target = targets.find(t => t.name.includes(wanted) || wanted.includes(t.name.replace(/「.*」/, '')))
  if (!target) return stop('任務板上沒有「' + wanted + '」。今天有：' + (targets.map(t => t.name).join('、') || '沒有') + '。')
  if (target.rule === 'night' && !night(world.minute)) return stop(target.name + '只在晚上出沒，18:00 以後再來。')
  const sea = seaOf(island)
  const crew = party(world).filter(m => m.character!.place === c.place && m.character!.hp > 0)
  const lead = levelFoe('board:' + target.id, target.name, target.level, 'captain', sea, target.faction, { xp: 40 * target.level })
  if (crew.length > 1) { lead.maxHp = lead.hp = Math.round(lead.maxHp * (1 + crew.length) / 2); lead.strikes = crew.length }
  const foes = [lead, ...Array.from({ length: crew.length }, (_, i) => levelFoe('board:' + i, target.name + '的手下 ' + '甲乙丙丁'[i], Math.max(1, target.level - 2), 'grunt', sea, target.faction, { xp: 8 * target.level }))]
  beginFight(world, c.place, foes, { board: { id: target.id, rule: target.rule, reward: target.reward, name: target.name } })
  return { text: '你們照著任務板的線索找到了' + target.name + '——' + target.crime + '的那個人。' + (target.rule === 'alive' ? '這次要活捉，記得用交涉逼他收手。' : '') +
    '\n對手：' + foes.map(foe => foe.name).join('、') + '。', minutes: 30, announce: true }
}

/** When a board fight is won: the reward (half if the one to be caught alive went down instead), and it comes off the board. */
export function settleBoard(world: World, combat: Combat, winners: Character[]) {
  const board = combat.board
  if (!board) return []
  ;(world.boardDone ??= []).push(board.id)
  const target = combat.foes.find(foe => foe.id === 'board:' + board.id)
  const alive = board.rule !== 'alive' || !!target?.surrendered
  const each = Math.floor(board.reward * (alive ? 1 : .5) / Math.max(1, winners.length))
  for (const c of winners) c.money += each
  addLegend(world, islandAt(combat.place), names(world) + '一行人抓到了懸賞犯' + board.name, { civilian: 8, marine: 4, all: 2 }, false)
  return [(alive ? '懸賞犯' + board.name + '落網，' : board.name + '被打倒了，但這張懸賞要活捉，只領到一半，') + '每人領到 ' + each.toLocaleString('en-US') + ' 貝里。']
}

/** At sea, a wanted crew is hunted: the higher the bounty, the likelier and the stronger. Returns the fight, if any. */
export function huntedAtSea(world: World, roll: Roll) {
  const tier = wantedTier(mostWanted(world))
  if (!tier || world.calmSeas || roll(100) > 12 * tier) return undefined
  const pick = hunters[tier][roll(hunters[tier].length) - 1]
  const level = partyLevel(world) + tier
  const sea = seaOf(islandAt(world.ship!.port))
  const crew = party(world).length
  const lead = levelFoe('hunter:lead', pick.lead, level, 'captain', sea, pick.faction, { xp: 40 * level, loot: 3_000 * level * seaPay[sea] })
  if (crew > 1) { lead.maxHp = lead.hp = Math.round(lead.maxHp * (1 + crew) / 2); lead.strikes = crew }
  return { text: pick.text, foes: [lead, ...Array.from({ length: crew }, (_, i) => levelFoe('hunter:' + i, pick.crew + ' ' + '甲乙丙丁'[i], level - 1, 'grunt', sea, pick.faction, { xp: 10 * level }))] }
}

/** A bounty that crosses a mark makes the paper with a wanted poster; the Marines and pirates both take note. */
export function bountyNews(world: World, c: Character, before: number) {
  const mark = [...bountyMarks].reverse().find(m => before < m && c.bounty >= m)
  if (!mark) return
  queuePaper(world, '【懸賞令】' + c.name + '的懸賞金提高到 ' + c.bounty.toLocaleString('en-US') + ' 貝里，海軍呼籲民眾提供行蹤。', world.minute + 6 * 60)
  addLegend(world, islandAt(c.place), c.name + '的懸賞金漲到了 ' + c.bounty.toLocaleString('en-US') + ' 貝里', { marine: -8, government: -6, pirate: 8, bandit: 6, civilian: -2 }, true)
}
