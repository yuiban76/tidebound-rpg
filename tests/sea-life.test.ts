// 活的大海: sea events that wait for a choice, the bounty board, hunters after a wanted crew, wanted posters in the paper.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeCharacter, maxHP, resolve } from '../packages/rules/engine.ts'
import { boardTargets, bountyNews, chooseSeaEvent, huntedAtSea, offerSeaEvent } from '../packages/rules/sea-life.ts'
import { familiarIntent } from '../packages/world/explore.ts'
import { seaEvents } from '../packages/world/sea-life.ts'
import { newWorld } from '../packages/world/village.ts'
import type { Member, World } from '../packages/world/village.ts'
import type { LocationId } from '../packages/shared/protocol.ts'
import { allGates, character } from './fixtures.ts'

const dice = (...script: number[]) => (sides: number) => Math.min(sides, script.length ? script.shift()! : sides)
function crew(place: LocationId, level = 10) {
  const world = newWorld('SEALIFE001', 'host')
  world.started = true
  world.gates = allGates()
  const member = world.members[0] as Member
  member.character = { ...makeCharacter(character('阿浪')), level, place }
  member.character.hp = maxHP(member.character)
  member.character.sta = 999
  world.ship = { owner: 'host', port: 'shellsPort', hull: 100, wood: 2, trips: 0 }
  return { world, member, c: member.character }
}
const act = (world: World, member: Member, intent: Parameters<typeof resolve>[2], roll = dice()) => resolve(world, member, intent, '', roll, new Set(['host']))
function win(world: World, member: Member) {
  for (let i = 0; i < 60 && world.combat; i++) { member.character!.hp = 1_000_000; act(world, member, { kind: 'attack' }, dice(...Array(40).fill(20))) }
}
/** Lands on an island at the first minute an event shows up. */
function landWithEvent(world: World, island = 'shells') {
  for (let minute = 0; minute < 400; minute++) {
    world.minute = 1440 + minute
    if (offerSeaEvent(world, island)) return world.seaEvent!
  }
  throw new Error('no event in 400 minutes')
}

test('靠岸時有時會遇到要選擇的海上事件；同一趟航行結果固定，被通緝才會遇到海軍臨檢', () => {
  const { world } = crew('shellsPort')
  const event = landWithEvent(world)
  assert.ok(seaEvents.some(e => e.id === event.id))
  assert.notEqual(event.id, 'inspection', '沒有懸賞時不會被臨檢')
  assert.deepEqual(familiarIntent('選擇 2'), { kind: 'seaChoice', option: 2 })
  assert.deepEqual(familiarIntent('選第一個'), { kind: 'seaChoice', option: 1 })
  world.calmSeas = true
  delete world.seaEvent
  assert.equal(offerSeaEvent(world, 'shells'), '', '測試用的平靜海面沒有事件')
})

test('選擇：要擲骰的選項由最擅長的人擲，成功拿獎勵；打一場的選項打贏才拿；不理會可能讓人看不起', () => {
  const { world, member, c } = crew('shellsPort')
  world.seaEvent = { id: 'castaway', island: 'shells', since: 0 }
  const money = c.money
  const saved = chooseSeaEvent(world, member, 1, dice(20))
  assert.match(saved.text, /阿浪試著跳下海把人救上來：D20 20[\s\S]*拖上了船/)
  assert.ok(c.money > money)
  assert.ok(world.legend?.some(item => item.text.includes('救起了一名遇難的商人')))
  assert.equal(world.seaEvent, undefined)

  world.seaEvent = { id: 'merchant', island: 'shells', since: 0 }
  act(world, member, { kind: 'seaChoice', option: 1 })
  assert.ok(world.combat?.reward, '救商船要打一場')
  const before = c.money
  win(world, member)
  assert.ok(c.money > before)
  assert.ok(world.legend?.some(item => item.text.includes('替商船趕走了海賊')))

  world.seaEvent = { id: 'castaway', island: 'shells', since: 0 }
  act(world, member, { kind: 'seaChoice', option: 3 })
  assert.ok(world.legend?.some(item => item.text.includes('見死不救')))
  assert.match(act(world, member, { kind: 'seaChoice', option: 1 }).text, /沒有等著你們決定/)
})

test('賞金任務板：只貼在港口；接下懸賞就找上門打一場，打贏領賞並撕下；要活捉的被打倒只領一半', () => {
  const { world, member, c } = crew('shellsTown', 12)
  assert.match(act(world, member, { kind: 'board' }).text, /貼在港口/)
  c.place = 'shellsPort'
  const listed = act(world, member, { kind: 'board' }).text
  const targets = boardTargets(world, 'shells')
  assert.equal(targets.length, 3)
  assert.match(listed, new RegExp(targets[0].name))
  assert.deepEqual(familiarIntent('看任務板'), { kind: 'board' })
  assert.deepEqual(familiarIntent('接下懸賞 ' + targets[0].name), { kind: 'board', target: targets[0].name })
  const plain = targets.find(t => !t.rule) ?? targets[0]
  if (plain.rule === 'night') world.minute = 20 * 60
  act(world, member, { kind: 'board', target: plain.name })
  assert.ok(world.combat?.board)
  const money = c.money
  win(world, member)
  assert.ok(c.money > money)
  assert.ok(!boardTargets(world, 'shells').some(t => t.id === plain.id), '領走的懸賞會撕下')
})

test('被通緝的船在海上會被追：懸賞越高越常遇到、來的人越強', () => {
  const { world, c } = crew('shellsPort', 20)
  assert.equal(huntedAtSea(world, () => 1), undefined, '沒有懸賞就沒人追')
  c.bounty = 150_000_000
  const hunted = huntedAtSea(world, () => 1)!
  assert.match(hunted.text, /中將/)
  assert.ok(hunted.foes[0].level! > c.level, '追兵比隊伍強一點')
  assert.equal(huntedAtSea(world, () => 99), undefined, '也有甩開的時候')
})

test('懸賞金跨過門檻會登上報紙，海軍和海賊都記下了', () => {
  const { world, c } = crew('shellsPort')
  c.bounty = 120_000_000
  bountyNews(world, c, 90_000_000)
  assert.ok(world.paperQueue?.some(item => item.text.includes('【懸賞令】阿浪')))
  assert.ok(world.legend?.some(item => item.paper && item.text.includes('懸賞金漲到')))
})
