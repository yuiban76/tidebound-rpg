// What changed for a player between two looks at the world, and which of it is worth a card, a notice or a sound.
// Kept apart from the cards themselves (moments.tsx) so it can be tested without a page.
import type { IslandId, NpcId, Weapon } from '../../packages/shared/protocol.ts'
import { weapons } from '../../packages/shared/protocol.ts'
import { markName } from '../../packages/rules/chapters.ts'
import { artsAt, masteryArts, masteryRank } from '../../packages/world/mastery.ts'
import { maxHP, maxSTA, xpToNext } from '../../packages/rules/engine.ts'
import { chapters } from '../../packages/world/chapters.ts'
import { companionIds } from '../../packages/world/companions.ts'
import { forgedLabel } from '../../packages/world/forge.ts'
import type { Sea } from '../../packages/world/growth.ts'
import { islandAt } from '../../packages/world/sea.ts'
import { crewWithLuffy } from '../../packages/world/strawhat.ts'
import { weaponItems } from '../../packages/world/village.ts'
import type { Character, World } from '../../packages/world/village.ts'

export type Moment =
  | { kind: 'victory', xp: number, money: number, items: [string, number][] }
  | { kind: 'defeat' }
  | { kind: 'level', from: number, to: number, hp: [number, number], sta: [number, number] }
  | { kind: 'bounty', from: number, to: number }
  | { kind: 'join', npc: NpcId }
  | { kind: 'island', island: IslandId }
  | { kind: 'sea', sea: Sea }
  | { kind: 'chapter', island: IslandId, ending: string }
  | { kind: 'art', weapon: Weapon, name: string, text: string }
export type Notice = { text: string, icon: 'item' | 'forge' | 'flee' | 'team' | 'win' }

/** What the comparison looks at. */
export type Snapshot = {
  name: string, level: number, xp: number, money: number, bounty: number, hp: number, maxHp: number, maxSta: number,
  inventory: Record<string, number>, gear: NonNullable<Character['gear']>, mates: NpcId[], island: IslandId, frontier: Sea,
  endings: Record<string, string>, fighting: boolean, seq: number,
  /** Weapon arts learned (`sword:一閃`), requests this player finished, and the clues held in each island's chapter. */
  arts: string[], requests: string[], clues: Record<string, string[]>,
  /** The other players' levels and bounties, by name, so the party hears when one of them grows. */
  team: Record<string, { level: number, bounty: number }>,
}
type Seen = Pick<World, 'members' | 'frontier' | 'mode' | 'minute' | 'companions' | 'chapters'> & Partial<Pick<World, 'requests'>> & { combat?: { participants: string[] } }

export function snapshot(world: Seen, player: string, seq: number): Snapshot | undefined {
  const c = world.members.find(m => m.id === player)?.character
  if (!c) return undefined
  return {
    name: c.name, level: c.level, xp: c.xp, money: c.money, bounty: c.bounty, hp: c.hp, maxHp: maxHP(c), maxSta: maxSTA(c),
    inventory: { ...c.inventory }, gear: { ...c.gear }, island: islandAt(c.place), frontier: world.frontier ?? 'east',
    mates: world.mode === 'strawhat' ? crewWithLuffy(world) : companionIds(world),
    endings: Object.fromEntries(Object.entries(world.chapters ?? {}).map(([id, state]) => [id, state?.ending ?? ''])),
    fighting: !!world.combat?.participants.includes(player), seq,
    arts: weapons.flatMap(w => artsAt(w, masteryRank(c, w)).map(a => w + ':' + a.name)),
    requests: (world.requests ?? []).filter(request => request.doneBy === c.name).map(request => request.id),
    clues: Object.fromEntries(Object.entries(world.chapters ?? {}).map(([id, state]) => [id, [...state?.marks ?? []]])),
    team: Object.fromEntries(world.members.filter(m => m.id !== player && m.character && !m.pendingJoin)
      .map(m => [m.character!.name, { level: m.character!.level, bounty: m.character!.bounty }])),
  }
}

/** XP earned between two states, across any levels gained on the way. */
export function xpBetween(a: Pick<Snapshot, 'level' | 'xp'>, b: Pick<Snapshot, 'level' | 'xp'>) {
  if (b.level === a.level) return b.xp - a.xp
  let sum = xpToNext(a.level) - a.xp
  for (let level = a.level + 1; level < b.level; level++) sum += xpToNext(level)
  return sum + b.xp
}

const kindOfItem = Object.fromEntries(Object.entries(weaponItems).map(([kind, item]) => [item, kind as keyof typeof weaponItems]))
/** An item as the bag shows it: a weapon under the grade it has been forged to. */
const shown = (item: string, gear: Snapshot['gear']) => kindOfItem[item] ? forgedLabel(kindOfItem[item], gear[kindOfItem[item]] ?? 0, item) : item
const plainWeapon = (kind: string) => kind === 'fist' ? '徒手' : kind === 'kick' ? '腿技' : weaponItems[kind as keyof typeof weaponItems]

export type Change = {
  /** Cards, in the order they play. */
  moments: Moment[]
  notices: Notice[]
  money: number, xp: number
  /** The HP bar: hit outside the fight tray, or healed. */
  hp?: 'hurt' | 'heal'
  /** The one sound for the small things, when no card plays its own. */
  sound?: 'item' | 'gain' | 'spend' | 'xp'
}

/** Everything worth showing between two looks. `said` is the text of the results that came in between. */
export function compare(before: Snapshot, now: Snapshot, said: string, titles: Record<string, string> = {}): Change {
  const moments: Moment[] = []
  const notices: Notice[] = []
  const xp = Math.max(0, xpBetween(before, now))
  const money = now.money - before.money
  const items = Object.entries(now.inventory).filter(([item, n]) => n > (before.inventory[item] ?? 0))
    .map(([item, n]) => [shown(item, now.gear), n - (before.inventory[item] ?? 0)] as [string, number])

  // A fight that ended: won, lost, or got away from. One blow can start and finish a fight in the same action.
  const struck = said.split('\n').some(line => line.startsWith(now.name + '向') || line.startsWith(now.name + '對'))
  const fightEnded = !now.fighting && (before.fighting || (struck && /戰鬥結束/.test(said)))
  if (fightEnded) {
    // A fight worth a card: one that paid a fifth of a level or more, or dropped something. Everyday brawls get a line.
    const big = items.length > 0 || xp >= xpToNext(before.level) * .2
    if (/戰鬥結束/.test(said) && now.hp > 0 && big) moments.push({ kind: 'victory', xp, money: Math.max(0, money), items })
    else if (/戰鬥結束/.test(said) && now.hp > 0)
      notices.push({ text: '勝利！' + [xp > 0 && '經驗 +' + xp, money > 0 && '貝里 +' + money.toLocaleString('en-US')].filter(Boolean).join('、'), icon: 'win' })
    else if (now.hp <= 0) moments.push({ kind: 'defeat' })
    else if (/脫離/.test(said)) notices.push({ text: '脫離了戰鬥', icon: 'flee' })
  }
  if (now.level > before.level) moments.push({ kind: 'level', from: before.level, to: now.level, hp: [before.maxHp, now.maxHp], sta: [before.maxSta, now.maxSta] })
  if (now.bounty > before.bounty) moments.push({ kind: 'bounty', from: before.bounty, to: now.bounty })
  for (const [island, ending] of Object.entries(now.endings))
    if (ending && before.endings[island] !== ending && chapters[island as IslandId]?.endings[ending]) moments.push({ kind: 'chapter', island: island as IslandId, ending })
  for (const npc of now.mates.filter(npc => !before.mates.includes(npc)).slice(0, 3)) moments.push({ kind: 'join', npc })
  if (now.island !== before.island) moments.push({ kind: 'island', island: now.island })
  if (now.frontier !== before.frontier) moments.push({ kind: 'sea', sea: now.frontier })
  // A weapon art learned through mastery gets its own card (world/mastery.ts).
  for (const art of now.arts.filter(art => !before.arts.includes(art)).slice(0, 2)) {
    const [weapon, name] = art.split(':') as [Weapon, string]
    const found = masteryArts[weapon]?.find(a => a.name === name)
    if (found) moments.push({ kind: 'art', weapon, name, text: found.text })
  }

  // Items the victory card does not already list, and weapons the smith made better.
  if (!moments.some(m => m.kind === 'victory')) notices.push(...items.slice(0, 4).map(([item, n]) => ({ text: '獲得 ' + item + (n > 1 ? ' ×' + n : ''), icon: 'item' as const })))
  for (const [kind, tier] of Object.entries(now.gear) as [keyof Snapshot['gear'], number][])
    if (tier > (before.gear[kind] ?? 0)) notices.push({ text: '武器升級：' + forgedLabel(kind, tier, plainWeapon(kind)), icon: 'forge' })

  // Requests finished and clues found (rules/storyteller.ts): a line each, the money brings its own sound.
  for (const id of now.requests.filter(id => !before.requests.includes(id)).slice(0, 2))
    notices.push({ text: '委託完成：' + (titles[id] ?? '委託'), icon: 'win' })
  for (const [island, marks] of Object.entries(now.clues)) for (const mark of marks.filter(mark => !(before.clues[island] ?? []).includes(mark)).slice(0, 2)) {
    const chapter = chapters[island as IslandId]
    notices.push({ text: '得到線索：' + (chapter ? markName(chapter, mark) : mark), icon: 'item' })
  }
  // Teammates growing: a line each, not a card (their own screen celebrates it).
  for (const [name, mate] of Object.entries(now.team)) {
    const was = before.team[name]
    if (!was) continue
    if (mate.level > was.level) notices.push({ text: name + ' 升到 ' + mate.level + ' 級！', icon: 'team' })
    if (mate.bounty > was.bounty) notices.push({ text: name + ' 的懸賞金提高到 ' + mate.bounty.toLocaleString('en-US') + ' 貝里', icon: 'team' })
  }

  // A level raises HP with the cap, which is no healing to flash about.
  const levelled = now.level > before.level
  const hp = levelled ? undefined : now.hp < before.hp ? 'hurt' as const : now.hp > before.hp && !fightEnded ? 'heal' as const : undefined
  const sound = moments.length ? undefined : items.length ? 'item' as const : money > 0 ? 'gain' as const : money < 0 ? 'spend' as const : xp > 0 ? 'xp' as const : undefined
  return { moments, notices, money, xp, hp, sound }
}
