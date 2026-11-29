// 活的 NPC: what people remember of the party and what they hear, and how it changes their attitude and the rules.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeCharacter, maxHP, resolve } from '../packages/rules/engine.ts'
import { addDeed, addLegend, attitudeOf, greetings, heardBy, regardPrice, regardScore, regardView } from '../packages/world/regard.ts'
import { newWorld } from '../packages/world/village.ts'
import type { Member, World } from '../packages/world/village.ts'
import type { LocationId } from '../packages/shared/protocol.ts'
import { allGates, character } from './fixtures.ts'

const dice = (...script: number[]) => (sides: number) => Math.min(sides, script.length ? script.shift()! : sides)
function party(place: LocationId, level = 30) {
  const world = newWorld('REGARD0001', 'host')
  world.started = true
  world.calmSeas = true
  world.gates = allGates()
  const member = world.members[0] as Member
  member.character = { ...makeCharacter(character('阿浪')), level, place }
  member.character.hp = maxHP(member.character)
  member.character.sta = 999
  return { world, member, c: member.character }
}
const act = (world: World, member: Member, intent: Parameters<typeof resolve>[2], roll = dice()) => resolve(world, member, intent, '', roll, new Set(['host']))
function win(world: World, member: Member) {
  for (let i = 0; i < 60 && world.combat; i++) { member.character!.hp = 1_000_000; act(world, member, { kind: 'attack' }, dice(...Array(40).fill(20))) }
}

test('打倒惡霸：被打的人記恨、同一座島的居民馬上聽說而變友好；上了報紙的事半天後別的島也知道', () => {
  const { world, member } = party('buggyBar')
  act(world, member, { kind: 'attack', target: '巴其' }, dice(20, 6, 6))
  win(world, member)
  assert.ok(regardScore(world, 'buggy') <= -20, '巴其記恨：' + regardScore(world, 'buggy'))
  assert.match(regardView(world, 'buggy', true).remembers!.join(''), /打倒/)
  assert.ok(regardScore(world, 'boodle') >= 10, '橘子鎮的鎮長聽說了：' + regardScore(world, 'boodle'))
  assert.equal(heardBy(world, 'keeper').length, 0, '黎明島的瑪琪諾還沒聽說')
  world.minute += 13 * 60
  const story = world.legend!.find(item => item.text.includes('巴其'))!
  if (story.paper) assert.ok(heardBy(world, 'keeper').length > 0, '上了報紙，半天後瑪琪諾也知道了')
})

test('欺負平民：對方敵視、整座島都冷淡；陣營不同，對同一件事的反應也不同', () => {
  const { world, member } = party('tavern', 30)
  act(world, member, { kind: 'attack', target: '瑪琪諾' }, dice(20, 6))
  win(world, member)
  assert.ok(regardScore(world, 'keeper') <= -40, '瑪琪諾：' + regardScore(world, 'keeper'))
  assert.ok(regardScore(world, 'mayor') < 0, '村長也聽說了')

  const news = party('square')
  addLegend(news.world, 'wind', '一行人打倒了海軍上校', { marine: -25, civilian: 2, pirate: 12 }, true)
  assert.ok(regardScore(news.world, 'mayor') >= 0)
  news.world.minute += 13 * 60
  assert.ok(regardScore(news.world, 'smoker') < 0, '海軍記恨')
  assert.ok(regardScore(news.world, 'buggy') > 0, '海賊佩服')
})

test('懸賞金：海軍和政府的人越來越提防，海賊越來越看得起', () => {
  const { world, c } = party('square')
  const [marine, pirate] = [regardScore(world, 'smoker'), regardScore(world, 'buggy')]
  c.bounty = 150_000_000
  assert.ok(regardScore(world, 'smoker') < marine)
  assert.ok(regardScore(world, 'buggy') > pirate)
})

test('態度影響規則：喜歡你們的行商算便宜，敵視的不賣；邀請、交涉也看交情', () => {
  const { world } = party('square')
  assert.equal(regardPrice(world, 'traderWind'), 1)
  addDeed(world, 'keeper', '幫了大忙', 70)
  assert.equal(attitudeOf(regardScore(world, 'keeper')).label, '信賴')
  assert.equal(regardPrice(world, 'keeper'), .9)
  addDeed(world, 'mayor', '被打了', -80)
  assert.equal(regardPrice(world, 'mayor'), 'refuse')
})

test('完成委託：委託人變友好，島上的人也記得；走到他們面前時會主動打招呼，同一件事只說一次', () => {
  const { world } = party('square')
  addDeed(world, 'keeper', '阿浪一行人幫瑪琪諾解決了「麻煩事」', 30, 'quest:wind', 30)
  addLegend(world, 'wind', '阿浪一行人在黎明島解決了「麻煩事」', { civilian: 18, all: 6 }, true)
  assert.ok(['友好', '信賴'].includes(regardView(world, 'keeper').attitude))
  const first = greetings(world, ['keeper'])
  assert.equal(first.length, 1)
  assert.match(first[0], /瑪琪諾.*麻煩事/)
  assert.deepEqual(greetings(world, ['keeper']), [], '同一件事不重複說')
  world.minute += 60
  addDeed(world, 'keeper', '又來幫忙', 5)
  assert.equal(greetings(world, ['keeper']).length, 1, '有新的事就會再提起')
})

test('走進有強烈感受的人所在的地方，抵達的訊息會帶上他們的反應', () => {
  const { world, member } = party('square')
  addDeed(world, 'keeper', '阿浪替瑪琪諾趕走了鬧事的山賊', 40)
  const arrived = act(world, member, { kind: 'move', to: 'tavern' })
  assert.match(arrived.text, /抵達[\s\S]*瑪琪諾/)
})

test('用說話影響印象：好話慢慢加、每天有上限，惡言扣得快；討厭你的人不吃奉承，道歉只能抵掉一部分舊帳', () => {
  const { world, member } = party('tavern')
  const talk = (tone: Parameters<typeof resolve>[2] extends infer I ? I extends { kind: 'talk', tone?: infer T } ? T : never : never) =>
    act(world, member, { kind: 'talk', npc: 'keeper', tone })
  const start = regardScore(world, 'keeper')
  talk('kind'); talk('praise'); talk('help'); talk('kind')
  const warmed = regardScore(world, 'keeper')
  // Each chat adds 1 on its own (up to 8 in all); kind words add at most 4 more a day.
  assert.ok(warmed > start && warmed - start <= 4 + 4, '一天最多加一點點：' + (warmed - start))
  world.minute += 1440
  talk('help')
  assert.ok(regardScore(world, 'keeper') > warmed, '隔天再說好話又有效')

  const rude = party('tavern')
  const before = regardScore(rude.world, 'keeper')
  const reply = act(rude.world, rude.member, { kind: 'talk', npc: 'keeper', tone: 'insult' })
  assert.ok(regardScore(rude.world, 'keeper') <= before - 9)
  const threats = [act(rude.world, rude.member, { kind: 'talk', npc: 'keeper', tone: 'threat' }), act(rude.world, rude.member, { kind: 'talk', npc: 'keeper', tone: 'threat' })]
  const angry = regardScore(rude.world, 'keeper')
  assert.match(threats.map(r => r.text).join('') + reply.text, /態度變成「戒備」|態度變成「敵視」/, '跨過一級時會提示')
  act(rude.world, rude.member, { kind: 'talk', npc: 'keeper', tone: 'flatter' })
  assert.ok(regardScore(rude.world, 'keeper') <= angry + 1, '討厭你的人不吃奉承（只算普通聊了一次）')
  rude.world.minute += 1440
  const grudge = regardScore(rude.world, 'keeper')
  act(rude.world, rude.member, { kind: 'talk', npc: 'keeper', tone: 'apology' })
  assert.ok(regardScore(rude.world, 'keeper') > grudge, '道歉有用')
  assert.ok(regardScore(rude.world, 'keeper') < start, '但抵不掉全部')
})
