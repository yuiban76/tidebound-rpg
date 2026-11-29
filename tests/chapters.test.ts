// 島嶼章節: every island's story as scenes with choices that branch, carry marks forward, and end in different ways.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeCharacter, maxHP, resolve } from '../packages/rules/engine.ts'
import { chapterHere, chapterSettled, choiceBlock } from '../packages/rules/chapters.ts'
import { chapters } from '../packages/world/chapters.ts'
import type { Chapter, ChapterOutcome } from '../packages/world/chapters.ts'
import { minuteOf } from '../packages/world/canon.ts'
import { islands } from '../packages/world/sea.ts'
import { regardView } from '../packages/world/regard.ts'
import { newWorld } from '../packages/world/village.ts'
import type { Member, World } from '../packages/world/village.ts'
import type { LocationId } from '../packages/shared/protocol.ts'
import { allGates, character } from './fixtures.ts'

const dice = (...script: number[]) => (sides: number) => Math.min(sides, script.length ? script.shift()! : sides)
function crew(place: LocationId, level = 35) {
  const world = newWorld('CHAPTER001', 'host')
  world.started = true
  world.calmSeas = true
  world.gates = allGates()
  world.minute = 21 * 1440
  const member = world.members[0] as Member
  member.character = { ...makeCharacter(character('阿浪')), level, place }
  member.character.hp = maxHP(member.character)
  member.character.sta = 999
  member.character.money = 10_000_000
  return { world, member, c: member.character }
}
const act = (world: World, member: Member, intent: Parameters<typeof resolve>[2], roll = dice()) => resolve(world, member, intent, '', roll, new Set(['host']))
const pick = (world: World, member: Member, option: number, roll = dice(20)) => act(world, member, { kind: 'seaChoice', option }, roll)
function win(world: World, member: Member) {
  for (let i = 0; i < 80 && world.combat; i++) { member.character!.hp = 1_000_000; act(world, member, { kind: 'attack' }, dice(...Array(40).fill(20))) }
}

test('阿拉巴斯坦章節：追查傳言拿到線索，線索讓潛入變容易，帶著帳本見國王就和平落幕', () => {
  const { world, member, c } = crew('rainbase')
  assert.equal(chapterHere(world, 'alabasta')!.scene!.title, '那諾哈娜的傳言')
  assert.match(pick(world, member, 1).text, /在那諾哈娜。先到那裡/)
  c.place = 'nanohana'
  const first = pick(world, member, 1)
  assert.match(first.text, /舞粉[\s\S]*獲得：舞粉的線索[\s\S]*下一幕：「雨地的賭場」/)
  c.place = 'rainbase'
  const sneak = pick(world, member, 1, dice(15))
  assert.match(sneak.text, /合計 \d+／13（舞粉的線索讓事情變容易）/)
  assert.match(sneak.text, /帳本/)
  c.place = 'alubarna'
  const money = c.money
  const end = pick(world, member, 1)
  assert.match(end.text, /【結局：雨與和平】/)
  assert.equal(world.islandTasks?.alabasta?.stage, 'done', '算是完成了島上的委託，原作時間線跟著改寫')
  assert.equal(world.chapters?.alabasta?.ending, 'peace')
  assert.ok(c.money > money)
  assert.ok(['友好', '信賴'].includes(regardView(world, 'cobra').attitude), '國王記得你們')
  assert.ok(world.legend?.some(item => item.paper && item.text.includes('內戰爆發前')))
  assert.match(pick(world, member, 1).text, /已經結束了/)
})

test('沒有帳本就不能直接見國王交帳本；舊的三步驟委託改由章節取代', () => {
  const { world, member, c } = crew('nanohana')
  pick(world, member, 2)
  assert.equal(world.chapters?.alabasta?.scene, 'palace')
  c.place = 'alubarna'
  assert.match(pick(world, member, 1).text, /還沒有巴洛克工作社的帳本/)
  assert.match(act(world, member, { kind: 'islandTask', step: 'accept' }).text, /改成了章節/)
})

test('在雨地正面挑戰克洛克達爾：是真正的一戰，打贏就是「沙鱷倒下」的結局；打輸也會往下走', () => {
  const { world, member, c } = crew('nanohana', 60)
  c.inventory['海樓石十手'] = 1
  pick(world, member, 1)
  c.place = 'rainbase'
  pick(world, member, 3)
  assert.equal(world.combat?.foes[0].npc, 'crocodile')
  assert.ok(world.combat?.chapter)
  win(world, member)
  assert.equal(world.chapters?.alabasta?.ending, 'sandFalls')
  assert.ok(world.defeated?.includes('crocodile'))

  const lost = crew('nanohana', 1)
  pick(lost.world, lost.member, 1, dice(1))
  lost.c.place = 'rainbase'
  pick(lost.world, lost.member, 3)
  // Running from the fight counts as losing it.
  act(lost.world, lost.member, { kind: 'flee' })
  assert.equal(lost.world.combat, undefined)
  assert.equal(lost.world.chapters?.alabasta?.scene, 'palace', '輸了被沙暴捲出賭場，故事往王宮走')
  assert.ok(lost.world.chapters?.alabasta?.marks.includes('beaten'))
})

test('決戰失敗就是戰火的結局；原作先了結的話，章節就落幕了', () => {
  const { world, member, c } = crew('nanohana')
  pick(world, member, 2)
  c.place = 'alubarna'
  pick(world, member, 2, dice(1))
  assert.equal(world.chapters?.alabasta?.scene, 'battle')
  assert.match(pick(world, member, 2, dice(1)).text, /【結局：戰火】/)

  const late = crew('nanohana')
  late.world.islandTasks = { alabasta: { stage: 'closed' } }
  assert.ok(chapterHere(late.world, 'alabasta')!.closed)
  assert.match(pick(late.world, late.member, 1).text, /由別人了結了/)
})

const allChapters = Object.values(chapters)
const outcomesOf = (chapter: Chapter) => Object.values(chapter.scenes).flatMap(scene => scene.choices.flatMap(choice => [choice.win, ...choice.lose ? [choice.lose] : []]))

test('二十一座島都有章節：地點都在島上、每一幕都走得到、每個結果都通往下一幕或結局、要的線索都拿得到', () => {
  assert.equal(allChapters.length, 21)
  for (const chapter of allChapters) {
    const name = chapter.title
    assert.ok(chapter.scenes[chapter.start], name)
    const reached = new Set([chapter.start])
    for (let changed = true; changed;) {
      changed = false
      for (const id of [...reached]) for (const choice of chapter.scenes[id].choices) for (const outcome of [choice.win, choice.lose]) {
        if (outcome?.next && !reached.has(outcome.next)) { reached.add(outcome.next); changed = true }
      }
    }
    assert.deepEqual([...reached].sort(), Object.keys(chapter.scenes).sort(), name + '：每一幕都走得到')
    const gained = new Set([...outcomesOf(chapter).map(outcome => outcome.mark), ...(chapter.carry ?? []).map(([, mark]) => mark)])
    for (const [id, scene] of Object.entries(chapter.scenes)) {
      assert.ok(islands[chapter.island].places.includes(scene.place), name + '・' + id + '：地點在島上')
      assert.ok(scene.choices.some(choice => !choice.needs && !choice.cost), name + '・' + id + '：總有一個不用條件的選擇')
      for (const choice of scene.choices) {
        for (const outcome of [choice.win, choice.lose].filter(Boolean) as ChapterOutcome[]) {
          assert.ok(outcome.next || outcome.ending, name + '・' + choice.label + '：要往下走')
          assert.ok(!outcome.next || chapter.scenes[outcome.next], name + '・' + choice.label + '：下一幕存在')
          assert.ok(!outcome.ending || chapter.endings[outcome.ending], name + '・' + choice.label + '：結局存在')
          assert.notEqual(outcome.next, id, name + '・' + choice.label + '：不會原地打轉')
          assert.ok(!outcome.mark || chapter.marks[outcome.mark], name + '：線索有名字')
        }
        for (const mark of [choice.needs, ...(choice.easier ?? []).map(([m]) => m)].filter(Boolean) as string[])
          assert.ok(chapter.marks[mark] && gained.has(mark), name + '・' + choice.label + '：' + mark + ' 拿得到')
        if (choice.check || choice.fight) assert.ok(choice.lose || choice.fight, name + '・' + choice.label + '：失敗也有結果')
      }
    }
    assert.ok(Object.values(chapter.endings).some(ending => ending.questDone), name + '：至少一個結局算完成島上的事')
  }
})

/** Plays a chapter from its start: `pick` chooses among the choices that can be taken, `luck` is every die. */
function playThrough(chapter: Chapter, mode: 'win' | 'lose') {
  const level = mode === 'win' ? 100 : 1
  const { world, member, c } = crew(chapter.scenes[chapter.start].place, level)
  world.minute = Math.max(world.minute, chapter.from ? minuteOf(chapter.from) : 0)
  if (mode === 'win') c.inventory['海樓石十手'] = 1
  for (let step = 0; step < 12; step++) {
    const here = chapterHere(world, chapter.island)!
    if (!here.scene) break
    c.place = here.scene.place
    c.hp = maxHP(c)
    const open = here.scene.choices.map((choice, i) => ({ choice, i })).filter(({ choice }) => !choiceBlock(world, c, choice, chapter, here.state))
    // Winning: the first open choice. Losing: a check if there is one (it fails), else a fight (fled), else whatever is left.
    const { choice, i } = mode === 'win' ? open[0] : open.find(({ choice }) => choice.check) ?? open.find(({ choice }) => choice.fight) ?? open[0]
    const result = pick(world, member, i + 1, dice(mode === 'win' ? 20 : 1))
    assert.ok(!result.rejected, chapter.title + '：' + result.text)
    if (choice.fight) {
      // This is about where the story goes, not balance: a bare character without talents cannot hit an emperor's last phase.
      if (mode === 'win') for (let n = 0; n < 400 && world.combat; n++) {
        c.hp = 1_000_000
        for (const foe of world.combat.foes) foe.def = 0
        act(world, member, { kind: 'attack' }, dice(...Array(40).fill(20)))
      }
      else act(world, member, { kind: 'flee' }, dice(20))
      assert.equal(world.combat, undefined, chapter.title + '：' + choice.label + ' 打完了')
    }
  }
  return { world, ending: world.chapters?.[chapter.island]?.ending }
}

test('每一章都玩得完：一路順利會走到好結局，一路失敗也會走到某個結局，不會卡住', () => {
  for (const chapter of allChapters) {
    const good = playThrough(chapter, 'win')
    assert.ok(good.ending, chapter.title + '：一路順利走到了結局')
    assert.ok(!chapter.endings[good.ending!].lost, chapter.title + '：一路順利不會是壞結局（' + good.ending + '）')
    const bad = playThrough(chapter, 'lose')
    assert.ok(bad.ending, chapter.title + '：一路失敗也走到了結局')
    assert.ok(chapterSettled(bad.world, chapter.island), chapter.title + '：結束了，往後的航線就會打開')
  }
})

test('壞結局：往後的航線照樣打開，可是島上的人不會加入；好結局兩樣都算', () => {
  const { world, member, c } = crew('kujaVillage', 1)
  world.minute = 72 * 1440
  pick(world, member, 1, dice(1))
  c.place = 'amazonForest'; pick(world, member, 1, dice(1))
  c.place = 'kujaArena'; pick(world, member, 2, dice(1))
  c.place = 'kujaCastle'
  assert.match(pick(world, member, 2, dice(1)).text, /【結局：石像】/)
  assert.ok(chapterSettled(world, 'amazonLily'), '去推進城的航線打開了')
  assert.ok(!chapterSettled(world, 'amazonLily', true))
  const zou = crew('whaleForest', 80)
  zou.world.minute = 820 * 1440
  zou.world.chapters = { zou: { scene: 'forest', marks: [], log: [] } }
  assert.match(pick(zou.world, zou.member, 3).text, /【結局：出賣】/)
  assert.equal(regardView(zou.world, 'inuarashi').attitude, '敵視', '出賣朋友的人，毛皮族不會忘記')
})

test('章節要等原作的事開始；原作先了結就落幕，但航線照樣打開；舊存檔已經辦完的島，章節也算完成', () => {
  const { world, member } = crew('mermaidCafe', 60)
  world.minute = 803 * 1440
  assert.ok(chapterHere(world, 'fishmanIsland')!.waiting)
  assert.match(pick(world, member, 1).text, /還沒開始：第 804 天 8 點以後/)
  world.minute = 804 * 1440
  assert.equal(chapterHere(world, 'fishmanIsland')!.scene?.title, '夏莉夫人的預言')
  const old = crew('mockTown', 20)
  old.world.islandTasks = { jaya: { stage: 'done' } }
  assert.ok(chapterHere(old.world, 'jaya')!.done)
  assert.match(pick(old.world, old.member, 1).text, /已經辦完了/)
  const late = crew('mockTown', 20)
  late.world.timeline = { jaya: 'canon' }
  assert.ok(chapterHere(late.world, 'jaya')!.closed, '草帽一夥已經乘上衝天海流，加亞島的事落幕了')
  assert.ok(chapterSettled(late.world, 'jaya'), '來晚了也能等下一次海流上空島')
  assert.ok(!chapterSettled(late.world, 'jaya', true))
})

test('章節的選擇要全隊過半同意：一個人點只是投票，改點別的就改投，過半才照最先提的人執行', () => {
  const { world, member, c } = crew('nanohana')
  for (const [id, name] of [['p1', '小舟'], ['p2', '海風']] as const) {
    world.members.push({ id, host: false, ready: true, agree: true, approved: true })
    const mate = world.members.at(-1)!
    mate.character = { ...makeCharacter(character(name)), level: 35, place: 'nanohana' }
  }
  const [, second, third] = world.members as Member[]
  const vote = (m: Member, option: number) => resolve(world, m, { kind: 'seaChoice', option }, '', dice(20), new Set(['host', 'p1', 'p2']))
  const label = chapterHere(world, 'alabasta')!.scene!.choices[0].label
  assert.match(vote(member, 1).text, new RegExp('阿浪想選擇「' + label + '」（1／2 票）'))
  assert.equal(chapterHere(world, 'alabasta')!.scene!.title, '那諾哈娜的傳言', '一票不夠，還在同一幕')
  // 小舟 picks the second choice instead: still nobody has a majority.
  assert.match(vote(second, 2).text, /（1／2 票）/)
  // 海風 agrees with 阿浪: two of three carry the first choice, made by 阿浪 who proposed it.
  const done = vote(third, 1)
  assert.match(done.text, /全隊 2／3 人同意。\n【[^】]+】阿浪選擇/)
  assert.equal(chapterHere(world, 'alabasta')!.scene!.title, '雨地的賭場')
  assert.deepEqual(Object.keys(world.choiceVotes ?? {}).filter(key => key.startsWith('chapter:')), [], '舊的一幕的票清掉了')
  assert.ok(c)
})
