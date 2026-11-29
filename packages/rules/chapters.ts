// Playing an island chapter (data in world/chapters.ts): where the party is in it, a choice, the fights that continue it,
// and the ending. Marks, regard and legend carry the consequences; a peaceful ending counts as the island's quest done.
import { locations, npcs } from '../shared/protocol.ts'
import type { IslandId } from '../shared/protocol.ts'
import { chapters } from '../world/chapters.ts'
import type { Chapter, ChapterChoice, ChapterOutcome } from '../world/chapters.ts'
import { hasFlag, setFlag } from '../world/flags.ts'
import { levelFoe, npcFoe } from '../world/foes.ts'
import { minuteOf } from '../world/canon.ts'
import { seaOf } from '../world/gates.ts'
import { seaPay } from '../world/growth.ts'
import { stat } from '../world/races.ts'
import { addDeed, addLegend } from '../world/regard.ts'
import { islandAt, islands } from '../world/sea.ts'
import { rankOf } from '../world/talents.ts'
import { party } from '../world/village.ts'
import type { Character, Combat, Member, World } from '../world/village.ts'
import { beginFight } from './combat.ts'
import { castVote, dropBallots, waitingLine } from './consensus.ts'
import { grantXp, levelXp } from './engine.ts'
import type { Result, Roll } from './engine.ts'

const stop = (text: string): Result => ({ text, rejected: true })
export type ChapterState = NonNullable<NonNullable<World['chapters']>[IslandId]>

/** The chapter on this island, whether it can be played, and the scene the party is at. */
export function chapterHere(world: Pick<World, 'chapters' | 'islandTasks' | 'minute' | 'timeline'>, island: IslandId) {
  const chapter = chapters[island]
  if (!chapter) return undefined
  const state = world.chapters?.[island]
  const stage = world.islandTasks?.[island]?.stage
  // Before the party starts it: the story got there first (the canon resolution closed the island's quest), the old
  // three-step quest was already done (an old save), or the trouble has not begun yet. Once started, it plays out.
  const closed = !state && (stage === 'closed' || (!!chapter.canon && !!world.timeline?.[chapter.canon]))
  const done = !state && stage === 'done'
  const opens = chapter.from ? minuteOf(chapter.from) : 0
  const waiting = !state && !closed && !done && world.minute < opens ? opens : undefined
  return { chapter, state, closed, done, waiting, scene: state?.ending || closed || done || waiting ? undefined : chapter.scenes[state?.scene ?? chapter.start] }
}
/** "第 N 天 H 點" for when a chapter begins. */
export const opensText = (minute: number) => '第 ' + (Math.floor(minute / 1440) + 1) + ' 天 ' + Math.floor(minute % 1440 / 60) + ' 點'

/** How hard a check is with the marks the party holds. */
export const difficulty = (choice: ChapterChoice, marks: string[]) =>
  (choice.check?.dc ?? 0) - (choice.easier ?? []).filter(([mark]) => marks.includes(mark)).reduce((sum, [, less]) => sum + less, 0)

/** Why a choice cannot be picked right now, or undefined. */
export function choiceBlock(world: Pick<World, 'npcDown' | 'minute'>, c: Pick<Character, 'money'>, choice: ChapterChoice, chapter: Chapter, state?: ChapterState) {
  if (choice.needs && !state?.marks.includes(choice.needs)) return '還沒有' + markName(chapter, choice.needs) + '。'
  if (choice.cost && c.money < choice.cost) return '要 ' + choice.cost.toLocaleString('en-US') + ' 貝里。'
  if (choice.fight?.npc && world.npcDown?.[choice.fight.npc] && world.npcDown[choice.fight.npc]! > world.minute) return npcs[choice.fight.npc] + '已經倒下了。'
}
export const markName = (chapter: Chapter, mark: string) => chapter.marks[mark] ?? mark

/** The chapter is over, however it ended, or the story settled it before the party came: the lanes onward open.
 * `forJoining`: only a good ending counts, since the people the island's quest would have won over were not won over. */
export function chapterSettled(world: Pick<World, 'chapters' | 'islandTasks' | 'minute' | 'timeline'>, island: IslandId, forJoining = false) {
  const ending = world.chapters?.[island]?.ending
  if (ending) return !(forJoining && chapters[island]?.endings[ending]?.lost)
  return !forJoining && !!chapterHere(world, island)?.closed
}

/** Why this character cannot pick (or vote for) choice `pick` of the scene here right now, or undefined. */
function choiceProblem(world: World, c: Character, pick: number, payer = true): string | undefined {
  const here = chapterHere(world, islandAt(c.place))
  if (!here) return '現在沒有等著你們決定的事。'
  if (here.closed) return '「' + here.chapter.title + '」已經由別人了結了。'
  if (here.done) return '「' + here.chapter.title + '」的事，你們已經辦完了。'
  if (here.waiting) return '「' + here.chapter.title + '」還沒開始：' + opensText(here.waiting) + '以後，島上才會出事。'
  if (!here.scene) return '「' + here.chapter.title + '」已經結束了。'
  if (world.combat) return '戰鬥還在進行中。'
  if (c.place !== here.scene.place) return '「' + here.scene.title + '」在' + locations[here.scene.place] + '。先到那裡。'
  const choice = here.scene.choices[pick - 1]
  if (!choice) return '這一幕只有 ' + here.scene.choices.length + ' 個選擇。'
  // Before the first choice the chapter starts with the marks carried in from earlier islands.
  const state = world.chapters?.[islandAt(c.place)] ?? {
    scene: here.chapter.start, marks: (here.chapter.carry ?? []).filter(([flag]) => hasFlag(world, flag)).map(([, mark]) => mark), log: [],
  }
  // Only the one who makes the choice pays its cost; someone agreeing with them need not carry the money.
  return choiceBlock(world, payer ? c : { money: Infinity }, choice, here.chapter, state)
}

export const chapterKey = (island: IslandId, scene: string) => 'chapter:' + island + ':' + scene

/**
 * 「選擇 N」 in a chapter is a vote (rules/consensus.ts): the choice is made once most of the party picked it, by whoever
 * first picked it. A party of one decides at once.
 */
export function voteInChapter(world: World, actor: Member, pick: number, roll: Roll): Result {
  const c = actor.character!
  const island = islandAt(c.place)
  const here = chapterHere(world, island)
  const key = here && chapterKey(island, world.chapters?.[island]?.scene ?? here.chapter.start)
  const first = key ? world.choiceVotes?.[key]?.first[pick] : undefined
  const problem = choiceProblem(world, c, pick, !first || first === actor.id)
  if (problem || !here || !key) return stop(problem ?? '現在沒有等著你們決定的事。')
  dropBallots(world, 'chapter:' + island + ':', key)
  const scene = here.scene!
  const vote = castVote(world, actor, key, pick)
  if (!vote.carried) return { text: '【' + here.chapter.title + '・' + scene.title + '】' + waitingLine(c.name, '選擇「' + scene.choices[pick - 1].label + '」', vote), announce: true }
  // The one who first picked it makes the choice, if they are still at the scene.
  const maker = vote.by.character?.place === scene.place ? vote.by : actor
  const result = chooseInChapter(world, maker, pick, roll)
  const crew = party(world).length
  return result.rejected || crew < 2 ? result : { ...result, text: '全隊 ' + vote.votes + '／' + crew + ' 人同意。\n' + result.text }
}

/** The party makes a choice in the chapter of the island they are on (after the vote, when there is a party). */
export function chooseInChapter(world: World, actor: Member, pick: number, roll: Roll): Result {
  const c = actor.character!
  const island = islandAt(c.place)
  const problem = choiceProblem(world, c, pick)
  if (problem) return stop(problem)
  const here = chapterHere(world, island)!
  const scene = here.scene!
  const choice = scene.choices[pick - 1]
  const state = (world.chapters ??= {})[island] ??= {
    scene: here.chapter.start, marks: (here.chapter.carry ?? []).filter(([flag]) => hasFlag(world, flag)).map(([, mark]) => mark), log: [],
  }
  if (choice.cost) c.money -= choice.cost
  if (choice.fight) {
    const crew = party(world).filter(m => m.character!.place === c.place && m.character!.hp > 0)
    const level = Math.max(1, Math.round(crew.reduce((sum, m) => sum + m.character!.level, 0) / crew.length))
    const sea = seaOf(island)
    const foes = choice.fight.npc ? [npcFoe(choice.fight.npc, world.minute)] : [
      ...(choice.fight.lead ? [levelFoe('chapter:lead', choice.fight.lead, level + 1, 'captain', sea, choice.fight.faction ?? 'bandit', { xp: 30 * level })] : []),
      ...Array.from({ length: (choice.fight.count ?? 1) + crew.length - 1 }, (_, i) =>
        levelFoe('chapter:' + i, choice.fight!.name! + ' ' + '甲乙丙丁戊'[i], level, 'grunt', sea, choice.fight!.faction ?? 'bandit', { xp: 10 * level })),
    ]
    if (choice.fight.npc && crew.length > 1) for (const foe of foes) { foe.maxHp = foe.hp = Math.round(foe.maxHp * (1 + crew.length) / 2); foe.strikes = crew.length }
    beginFight(world, c.place, foes, { chapter: { island, scene: state.scene, pick } })
    return { text: '【' + here.chapter.title + '・' + scene.title + '】' + c.name + '選擇' + choice.label + '。\n對手：' + foes.map(foe => foe.name).join('、') + '。', minutes: 10, announce: true }
  }
  let won = true
  let line = ''
  if (choice.check) {
    const crew = party(world).filter(m => m.character!.place === c.place && m.character!.hp > 0).map(m => m.character!)
    const best = crew.reduce((a, b) => score(b, choice) > score(a, choice) ? b : a, c)
    const dc = difficulty(choice, state.marks)
    const natural = roll(20)
    const total = natural + score(best, choice)
    won = natural === 20 || (natural !== 1 && total >= dc)
    line = best.name + '・' + choice.how + ' D20 ' + natural + '，合計 ' + total + '／' + dc + (dc < choice.check.dc ? '（' + (choice.easier ?? []).filter(([m]) => state.marks.includes(m)).map(([m]) => markName(here.chapter, m)).join('、') + '讓事情變容易）' : '') + '，' + (won ? '成功。' : '失敗。') + '\n'
  }
  const outcome = won ? choice.win : choice.lose ?? choice.win
  return { text: '【' + here.chapter.title + '・' + scene.title + '】' + c.name + '選擇' + choice.label + '。\n' + line + follow(world, here.chapter, state, outcome, island), minutes: 30, announce: true }
}
const score = (c: Character, choice: ChapterChoice) => stat(c, choice.check!.attr) + (choice.check!.skill ? rankOf(c, choice.check!.skill) : 0)

/** Applies an outcome: marks, regard, legend, then the next scene or the ending. Returns the text. */
function follow(world: World, chapter: Chapter, state: ChapterState, outcome: ChapterOutcome, island: IslandId) {
  const crewNames = party(world).filter(m => islandAt(m.character!.place) === island).map(m => m.character!.name).join('、')
  if (outcome.mark && !state.marks.includes(outcome.mark)) state.marks.push(outcome.mark)
  for (const flag of outcome.flags ?? []) setFlag(world, flag)
  for (const [npc, weight, text] of outcome.regard ?? []) addDeed(world, npc, crewNames + '：' + text, weight)
  if (outcome.legend) addLegend(world, island, crewNames + '一行人' + outcome.legend[0], outcome.legend[1], !!outcome.legend[2])
  state.log.push(outcome.text)
  const lines = [outcome.text]
  if (outcome.mark) lines.push('（獲得：' + markName(chapter, outcome.mark) + '）')
  if (outcome.next) {
    state.scene = outcome.next
    const next = chapter.scenes[outcome.next]
    lines.push('下一幕：「' + next.title + '」在' + locations[next.place] + '。')
  }
  if (outcome.ending) lines.push(...endChapter(world, chapter, state, outcome.ending, island))
  return lines.join('\n')
}

/** The chapter ends: the world hears it, people remember it, everyone on the island is rewarded. */
function endChapter(world: World, chapter: Chapter, state: ChapterState, id: string, island: IslandId) {
  const ending = chapter.endings[id]
  state.ending = id
  const crew = party(world).filter(m => islandAt(m.character!.place) === island).map(m => m.character!)
  const crewNames = crew.map(c => c.name).join('、')
  addLegend(world, island, crewNames + '一行人' + ending.legend[0], ending.legend[1], true)
  for (const [npc, weight, text] of ending.regard ?? []) addDeed(world, npc, crewNames + '一行人' + text, weight)
  if (ending.questDone) { (world.islandTasks ??= {})[island] = { stage: 'done' }; setFlag(world, 'task:' + island) }
  setFlag(world, 'chapter:' + island + ':' + id)
  for (const flag of ending.flags ?? []) setFlag(world, flag)
  const lines = ['【結局：' + ending.title + '】' + ending.text]
  for (const c of crew) {
    const money = Math.round(ending.beli * 1_000 * c.level * seaPay[seaOf(island)])
    c.money += money
    lines.push(c.name + (money ? '得到 ' + money.toLocaleString('en-US') + ' 貝里。' : '') + grantXp(c, levelXp(c, ending.xp)))
  }
  return lines
}

/** A chapter fight ended: the choice's win or lose outcome follows. */
export function settleChapterFight(world: World, combat: Combat, won: boolean) {
  const at = combat.chapter
  if (!at) return []
  const chapter = chapters[at.island]!
  const state = world.chapters?.[at.island]
  const choice = chapter.scenes[at.scene]?.choices[at.pick - 1]
  if (!state || !choice || state.ending) return []
  return ['【' + chapter.title + '】' + follow(world, chapter, state, won ? choice.win : choice.lose ?? choice.win, at.island)]
}

/** What the party hears on arriving at a chapter island: where the story waits for them, or when it begins. */
export function chapterNews(world: World, island: IslandId) {
  const here = chapterHere(world, island)
  if (here?.waiting) return '\n島上的章節：「' + here.chapter.title + '」' + opensText(here.waiting) + '以後才會開始。'
  if (!here?.scene) return ''
  return '\n島上的章節：「' + here.chapter.title + '」・' + here.scene.title + '（在' + locations[here.scene.place] + '）。看地圖分頁的章節卡片。'
}

/** For the narrator and the classifier: the chapter scene waiting on this island. */
export function chapterContext(world: World, island: IslandId) {
  const here = chapterHere(world, island)
  if (!here?.scene) return undefined
  return { title: here.chapter.title, scene: here.scene.title, at: locations[here.scene.place], text: here.scene.text,
    options: here.scene.choices.map((choice, i) => (i + 1) + '. ' + choice.label + '（' + choice.how + '）') }
}
export const islandName = (island: IslandId) => islands[island].name
