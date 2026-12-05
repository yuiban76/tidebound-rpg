// 讓世界活起來 (rules/storyteller.ts): asking people for things, small requests, people who come looking for the party,
// a boss's lines, and the writing the AI does in the background (world/stories.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeCharacter, maxHP, resolve } from '../packages/rules/engine.ts'
import { banterChore, banterLines, journalDue, npcVisit, offerRequest, openRequests, settleAsk } from '../packages/rules/storyteller.ts'
import { chapters } from '../packages/world/chapters.ts'
import { queuePaper } from '../packages/world/flags.ts'
import { addDeed } from '../packages/world/regard.ts'
import { advanceTimeline } from '../packages/world/timeline.ts'
import { isTrader } from '../packages/world/traders.ts'
import { familiarIntent } from '../packages/world/explore.ts'
import { newWorld, npcPlace, people } from '../packages/world/village.ts'
import type { Member, World } from '../packages/world/village.ts'
import type { LocationId, NpcId } from '../packages/shared/protocol.ts'
import type { Request } from '../packages/world/stories.ts'
import { allGates, character } from './fixtures.ts'

const dice = (...script: number[]) => (sides: number) => Math.min(sides, script.length ? script.shift()! : sides)
function crew(place: LocationId, minute: number, level = 20) {
  const world = newWorld('STORY00001', 'host')
  world.started = true
  world.calmSeas = true
  world.gates = allGates()
  world.minute = minute
  advanceTimeline(world)
  const member = world.members[0] as Member
  member.character = { ...makeCharacter(character('阿浪')), level, place }
  member.character.hp = maxHP(member.character)
  member.character.sta = 999
  member.character.money = 1_000_000
  return { world, member, c: member.character }
}
const act = (world: World, member: Member, intent: Parameters<typeof resolve>[2], roll = dice()) =>
  resolve(world, member, intent, '', roll, new Set(['host']))
/** Someone the story placed at this spot right now, who is not a merchant. */
const someoneAt = (world: World, place: LocationId) => (Object.keys(people) as NpcId[]).find(npc => npcPlace(world, npc) === place && !isTrader(npc))!
const trust = (world: World, npc: NpcId) => addDeed(world, npc, '阿浪救過他的命', 80)
function win(world: World, member: Member) {
  for (let i = 0; i < 80 && world.combat; i++) { member.character!.hp = 1_000_000; act(world, member, { kind: 'attack' }, dice(...Array(40).fill(20))) }
}

test('打聽：信任你們的人會說出章節用得到的線索；一個人一天只幫一次', () => {
  const { world, member, c } = crew('rainbase', 21 * 1440)
  const chapter = chapters.alabasta!
  const scene = Object.keys(chapter.scenes).find(id => chapter.scenes[id].choices.some(choice => choice.easier?.length))!
  world.chapters = { alabasta: { scene, marks: [], log: [] } }
  const npc = someoneAt(world, c.place)
  trust(world, npc)
  const told = act(world, member, { kind: 'talk', npc, ask: 'secret' })
  assert.match(told.text, /【章節線索】得到「/)
  assert.equal(world.chapters.alabasta!.marks.length, 1)
  assert.match(act(world, member, { kind: 'talk', npc, ask: 'secret' }).text, /今天已經幫過你們一次/)
})

test('殺價：說動行商後，今天在他那裡買東西便宜 15%；擲骰失敗就照原價，還有點不耐煩', () => {
  const { world, member, c } = crew('nanohana', 21 * 1440)
  // A stranger with a bad roll says no.
  assert.match(act(world, member, { kind: 'talk', npc: 'traderAlabasta', ask: 'discount' }, dice(1)).text, /說服判定 D20 1.*失敗/)
  world.regard!.traderAlabasta!.askedDay = undefined
  trust(world, 'traderAlabasta')
  assert.match(act(world, member, { kind: 'talk', npc: 'traderAlabasta', ask: 'discount' }).text, /便宜 15%/)
  const money = c.money
  act(world, member, { kind: 'buy', item: 'bandage' })
  // List 4,000; 15% off the deal, and a friend's price on top (×0.9).
  assert.equal(money - c.money, Math.round(4_000 * .85 * .9))
  // Someone who does not trade cannot be bargained with.
  assert.match(settleAsk(world, member, someoneAt(world, 'rainbase'), 'discount', dice()), /不做買賣/)
})

test('說法也能直接用：「跟行商托賓殺價」「向瑪琪諾打聽消息」「請村長幫忙」', () => {
  assert.deepEqual(familiarIntent('跟行商托賓殺價', 'dock'), { kind: 'talk', npc: 'traderWind', ask: 'discount' })
  assert.deepEqual(familiarIntent('向瑪琪諾打聽消息', 'tavern'), { kind: 'talk', npc: 'keeper', ask: 'secret' })
  assert.deepEqual(familiarIntent('請村長幫忙', 'square'), { kind: 'talk', npc: 'mayor', ask: 'favor' })
})

test('委託：每座島一天最多冒出一件；趕走惡棍要在島上打贏一場架，帶話找對的人，送東西要真的帶齊', () => {
  const { world, member, c } = crew('square', 9 * 60)
  assert.match(offerRequest(world, member, dice())!, /【委託】/)
  assert.equal(openRequests(world, 'wind').length, 1)
  assert.ok(world.chores?.some(chore => chore.kind === 'request'), 'AI 之後會替委託寫開場')
  assert.equal(offerRequest(world, member, dice()), undefined, '同一天不會再冒出來')

  const base = { island: 'wind' as const, giver: 'mayor' as const, since: world.minute, until: world.minute + 2880, reward: { beli: 5_000, xp: .1 }, text: '' }
  // Ruffians: a training fight won on the island.
  world.requests = [{ ...base, id: 'r1', kind: 'hunt', title: '趕走惡棍' } as Request]
  const before = c.money
  act(world, member, { kind: 'hunt' }, dice(1, 1))
  win(world, member)
  assert.equal(world.requests[0].doneBy, '阿浪')
  assert.ok(c.money >= before + 5_000)
  // A word for someone: talking to them carries it.
  const to = someoneAt(world, 'tavern')
  world.requests = [{ ...base, id: 'r2', kind: 'deliver', to, title: '帶話' } as Request]
  c.place = 'tavern'
  assert.match(act(world, member, { kind: 'talk', npc: to }).text, /【委託完成】「帶話」/)
  // Supplies: handed over only when the whole lot is there.
  world.requests = [{ ...base, id: 'r3', kind: 'fetch', giver: to, item: '繃帶', count: 2, title: '送繃帶來' } as Request]
  c.inventory['繃帶'] = 1
  assert.match(act(world, member, { kind: 'talk', npc: to }).text, /還在等 2 個繃帶/)
  c.inventory['繃帶'] = 3
  assert.match(act(world, member, { kind: 'talk', npc: to }).text, /【委託完成】「送繃帶來」/)
  assert.equal(c.inventory['繃帶'], 1)
})

test('來訪：很喜歡你們的人會帶禮物找上門；恨你們又能打的人會來尋仇；同一個人三天內不會再來', () => {
  const { world, member, c } = crew('square', 9 * 60)
  const friend = someoneAt(world, 'tavern')
  trust(world, friend)
  const visit = npcVisit(world, member, dice(1))
  assert.match(visit!, /【來訪】.+特地找到你們/)
  assert.equal(npcVisit(world, member, dice(1)), undefined, '一天最多一次')
  world.lastVisit = world.minute - 2 * 1440
  assert.equal(npcVisit(world, member, dice(1)), undefined, '同一個人三天內不會再來')

  const rough = crew('buggyBar', 9 * 60)
  rough.c.place = 'orangeStreet'
  addDeed(rough.world, 'buggy', '阿浪打傷了巴其', -80)
  assert.match(npcVisit(rough.world, rough.member, dice(1))!, /【尋仇】巴其帶著怒氣找上門來了/)
  assert.ok(rough.world.combat, '真的打起來了')
  assert.equal(c.place, 'square', '朋友是自己找上門的，你們不用移動')
})

test('首領台詞：開打時請 AI 寫好，打到一回合後、半血、快倒、倒下時各喊一次', () => {
  const { world, member } = crew('arlongPark', 7 * 1440 + 12 * 60, 40)
  act(world, member, { kind: 'attack', target: '惡龍' }, dice(1, 1))
  const chore = banterChore(world)
  assert.equal(chore?.kind, 'banter')
  assert.equal(world.combat!.banter!.npc, 'arlong')
  world.combat!.banter!.lines = { open: '就這點本事嗎！', hurt: '你們這群混蛋……', desperate: '我還沒輸！', down: '可惡……' }
  const arlong = world.combat!.foes.find(foe => foe.npc === 'arlong')!
  arlong.hp = arlong.maxHp = 1_000_000
  assert.match(act(world, member, { kind: 'guard' }, dice(1, 1)).text, /【惡龍】「就這點本事嗎！」/)
  arlong.hp = arlong.maxHp * .4
  assert.deepEqual(banterLines(world.combat!), ['【惡龍】「你們這群混蛋……」'])
  assert.deepEqual(banterLines(world.combat!), [], '每句只喊一次')
})

test('報紙和日誌：早上的報紙出刊時排一件頭版給 AI 寫；過了一天就排一篇日誌', () => {
  const { world } = crew('square', 9 * 60)
  queuePaper(world, '【報紙】東海：測試的消息')
  world.minute += 1440
  advanceTimeline(world)
  assert.ok(world.chores?.some(chore => chore.kind === 'paper' && chore.headlines.some(line => line.includes('測試的消息'))))
  assert.equal(journalDue(world), undefined, '第一次只記下今天')
  assert.equal(journalDue(world), undefined)
  world.minute += 1440
  assert.equal(journalDue(world), world.journalDay! - 1)
})
