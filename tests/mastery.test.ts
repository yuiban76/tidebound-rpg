// 武器精通 (world/mastery.ts, rules/talents.ts trainMastery): talent points the forest has no use for go into one attack
// method, with no ceiling; ranks 10–50 teach arts that change a fight (rules/combat.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeCharacter, maxHP, maxSTA, resolve } from '../packages/rules/engine.ts'
import { resetPrice, resetTalents, trainMastery } from '../packages/rules/talents.ts'
import { gruntFoe } from '../packages/world/foes.ts'
import { masteryArts, masteryDamage } from '../packages/world/mastery.ts'
import { fxOf, talentPointsLeft } from '../packages/world/talents.ts'
import { newWorld } from '../packages/world/village.ts'
import type { Member, World } from '../packages/world/village.ts'
import type { LocationId } from '../packages/shared/protocol.ts'
import { character } from './fixtures.ts'

const dice = (...script: number[]) => (sides: number) => Math.min(sides, script.length ? script.shift()! : sides)
function swordsman(level = 60, place: LocationId = 'square') {
  const world = newWorld('MASTERY001', 'host')
  world.started = true
  world.calmSeas = true
  world.calmStories = true
  const member = world.members[0] as Member
  member.character = { ...makeCharacter({ ...character('阿浪'), fighting: 'sword' }), level, place }
  member.character.hp = maxHP(member.character)
  member.character.sta = maxSTA(member.character)
  return { world, member, c: member.character }
}
const act = (world: World, member: Member, intent: Parameters<typeof resolve>[2], roll = dice()) =>
  resolve(world, member, intent, '', roll, new Set(['host']))
/** A fight against two sturdy bandits that will not fall unless the test says so. */
function brawl(world: World, member: Member) {
  act(world, member, { kind: 'hunt' }, dice(2, 1))
  const foes = world.combat!.foes
  foes.splice(0, foes.length, gruntFoe('g1', '山賊甲', 1, 'bandit'), gruntFoe('g2', '山賊乙', 1, 'bandit'))
  for (const foe of foes) { foe.hp = foe.maxHp = 1_000_000; foe.def = 5; foe.armor = 0 }
  member.character!.sta = maxSTA(member.character!)
  return foes
}

test('精通用的是天賦點：投入就扣點、每級刀劍傷害 +1%、每 10 級命中 +1；點數不夠或退過頭都不行', () => {
  const { c } = swordsman(30)
  const points = talentPointsLeft(c)
  const before = { dmg: fxOf(c, 'dmgPct', 'sword'), hit: fxOf(c, 'hit', 'sword') }
  assert.match(trainMastery(c, 'sword', 10).text, /刀劍精通提升到 10 級（刀劍傷害 \+10%），學會奧義「一閃」/)
  assert.equal(talentPointsLeft(c), points - 10)
  assert.equal(fxOf(c, 'dmgPct', 'sword') - before.dmg, 10)
  assert.equal(fxOf(c, 'hit', 'sword') - before.hit, 1)
  assert.equal(fxOf(c, 'openingCrit', 'sword'), 1)
  assert.equal(fxOf(c, 'openingCrit', 'spear'), 0, '刀劍的奧義不會跑到長槍上')
  assert.match(trainMastery(c, 'sword', points).text, /天賦點不夠/)
  assert.match(trainMastery(c, 'sword', -11).text, /只有 10 級，退不了 11 點/)
  assert.match(trainMastery(c, 'sword', -1).text, /降到 9 級.*暫時忘了「一閃」/)
  assert.equal(fxOf(c, 'openingCrit', 'sword'), 0)
  assert.equal(talentPointsLeft(c), points - 9)
})

test('沒有上限：50 級以後每級 +0.5%，多出來的點數永遠有地方放；港口全部重置也會退回精通', () => {
  assert.deepEqual([10, 50, 51, 52, 100].map(masteryDamage), [10, 50, 50, 51, 75])
  for (const arts of Object.values(masteryArts)) assert.deepEqual(arts.map(a => a.rank), [10, 20, 30, 40, 50], '每種攻擊方式五招奧義')
  const { c } = swordsman(100, 'dock')
  const points = talentPointsLeft(c)
  trainMastery(c, 'sword', 50)
  trainMastery(c, 'sword', 50)
  trainMastery(c, 'sword', points - 100)
  assert.equal(talentPointsLeft(c), 0, '每一點都用得掉')
  c.money = resetPrice(c)
  assert.match(resetTalents(c).text, new RegExp('退回全部 ' + points + ' 點'))
  assert.equal(c.mastery, undefined)
})

test('一閃：每場戰鬥第一次命中必定爆擊，之後照常', () => {
  const { world, member, c } = swordsman()
  trainMastery(c, 'sword', 10)
  brawl(world, member)
  const first = act(world, member, { kind: 'attack', target: '山賊甲' }, dice(5, 3, 3, ...Array(20).fill(1)))
  assert.match(first.text, /「一閃」：這一擊必定爆擊！/)
  assert.match(first.text, /武器骰 3\+3/)
  const second = act(world, member, { kind: 'attack', target: '山賊甲' }, dice(5, 3, ...Array(20).fill(1)))
  assert.doesNotMatch(second.text, /一閃/)
})

test('三刀流：連續攻擊從兩下變成三下', () => {
  const { world, member, c } = swordsman()
  const plain = brawl(world, member)
  assert.ok(plain)
  assert.equal((act(world, member, { kind: 'attack', target: '山賊甲', style: 'flurry' }, dice(...Array(30).fill(10))).text.match(/使出高強度連續攻擊/g) ?? []).length, 2)
  trainMastery(c, 'sword', 20)
  c.sta = maxSTA(c)
  assert.equal((act(world, member, { kind: 'attack', target: '山賊甲', style: 'flurry' }, dice(...Array(30).fill(10))).text.match(/使出高強度連續攻擊/g) ?? []).length, 3)
})

test('斬鐵閃：對手剩四分之一血以下時傷害 +50%', () => {
  const { world, member, c } = swordsman()
  trainMastery(c, 'sword', 30)
  const [foe] = brawl(world, member)
  const blow = () => Number(/傷害 (\d+)/.exec(act(world, member, { kind: 'attack', target: '山賊甲' }, dice(10, 3, ...Array(20).fill(1))).text)![1])
  // The opening critical is spent first, so both measured blows are ordinary.
  act(world, member, { kind: 'attack', target: '山賊甲' }, dice(10, 3, 3, ...Array(20).fill(1)))
  const healthy = blow()
  foe.hp = foe.maxHp / 5
  const finishing = blow()
  assert.ok(finishing > healthy * 1.2, '殘血時傷害明顯變高：' + healthy + ' → ' + finishing)
})

test('獅子歌歌：打倒一個對手就順勢斬向下一個（每回合一次）；九山八海：爆擊時其他對手也受一半傷害', () => {
  const { world, member, c } = swordsman()
  trainMastery(c, 'sword', 40)
  const [first, second] = brawl(world, member)
  first.hp = 1
  const chained = act(world, member, { kind: 'attack', target: '山賊甲' }, dice(10, 3, 3, 10, 3, ...Array(20).fill(1)))
  assert.match(chained.text, /山賊甲倒下了。[\s\S]*「獅子歌歌」！阿浪順勢轉向下一個對手。[\s\S]*阿浪對山賊乙使出攻擊/)
  assert.ok(second.hp < second.maxHp)

  const sweep = swordsman()
  trainMastery(sweep.c, 'sword', 50)
  const [, other] = brawl(sweep.world, sweep.member)
  const crit = act(sweep.world, sweep.member, { kind: 'attack', target: '山賊甲' }, dice(20, 3, 3, ...Array(20).fill(1)))
  assert.match(crit.text, /「九山八海」的餘勁波及山賊乙/)
  assert.ok(other.hp < other.maxHp)
})
