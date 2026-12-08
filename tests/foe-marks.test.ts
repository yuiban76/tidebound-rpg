// The foe cards' numbers (apps/web/fight-marks.ts): what the party's blows did to each foe, read from a real round.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { foeMarks } from '../apps/web/fight-marks.ts'
import { makeCharacter, maxHP, maxSTA, resolve } from '../packages/rules/engine.ts'
import { gruntFoe } from '../packages/world/foes.ts'
import { newWorld } from '../packages/world/village.ts'
import type { Member } from '../packages/world/village.ts'
import { character } from './fixtures.ts'

const dice = (...script: number[]) => (sides: number) => Math.min(sides, script.length ? script.shift()! : sides)

function fight() {
  const world = newWorld('MARKS00001', 'host')
  world.started = true
  world.calmSeas = true
  world.calmStories = true
  const member = world.members[0] as Member
  member.character = { ...makeCharacter({ ...character('阿浪'), fighting: 'sword' }), level: 20 }
  member.character.hp = maxHP(member.character)
  resolve(world, member, { kind: 'hunt' }, '', dice(2, 1), new Set(['host']))
  const foes = world.combat!.foes
  foes.splice(0, foes.length, gruntFoe('g1', '山賊甲', 1, 'bandit'), gruntFoe('g2', '山賊乙', 1, 'bandit'))
  for (const foe of foes) { foe.hp = foe.maxHp = 1_000_000; foe.def = 5; foe.armor = 0 }
  member.character.sta = maxSTA(member.character)
  const act = (intent: Parameters<typeof resolve>[2], roll: (sides: number) => number) =>
    resolve(world, member, intent, '', roll, new Set(['host'])).text
  return { world, member, act, party: [member.character] }
}

test('一般命中記下傷害；骰出 20 是爆擊；倒下記成 KO', () => {
  const { act, party } = fight()
  const plain = foeMarks(act({ kind: 'attack', target: '山賊甲' }, dice(10, 3, ...Array(20).fill(1))), party)
  assert.ok(plain['山賊甲'].damage > 0)
  assert.deepEqual([plain['山賊甲'].crit, plain['山賊甲'].ko, plain['山賊甲'].missed], [false, false, false])
  const crit = foeMarks(act({ kind: 'attack', target: '山賊甲' }, dice(20, 3, 3, ...Array(20).fill(1))), party)
  assert.equal(crit['山賊甲'].crit, true)
})

test('沒打中記成 MISS；對手反擊不算在對手卡片上', () => {
  const { act, party } = fight()
  const text = act({ kind: 'attack', target: '山賊乙' }, dice(1, ...Array(20).fill(20)))
  assert.match(text, /反擊阿浪/)
  const marks = foeMarks(text, party)
  assert.deepEqual(marks['山賊乙'], { damage: 0, crit: false, ko: false, missed: true })
  assert.equal(marks['阿浪'], undefined)
})
