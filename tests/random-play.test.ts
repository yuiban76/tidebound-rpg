// Random play through the rules: a few thousand made-up actions by one to four players, in both modes, on every island.
// Nothing may throw, and money, HP, items, levels, weapon grades and talents must stay sensible all along. Seeded, so a
// failure names the step to replay.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { islandIds, locations, npcs, races, weapons } from '../packages/shared/protocol.ts'
import type { Intent, LocationId, NpcId } from '../packages/shared/protocol.ts'
import { capOf, makeCharacter, maxHP, maxSTA, resolve } from '../packages/rules/engine.ts'
import { passTime, startStrawHat } from '../packages/rules/strawhat.ts'
import { learnTalents } from '../packages/rules/talents.ts'
import { catchUpTraining } from '../packages/rules/timeskip.ts'
import { islandAt } from '../packages/world/sea.ts'
import { pathTo, talentList, talentNodes, talentPointsLeft } from '../packages/world/talents.ts'
import { goods, newWorld, normalizeWorld, npcsAt } from '../packages/world/village.ts'
import type { World } from '../packages/world/village.ts'

const places = Object.keys(locations) as LocationId[]
const jobs = ['fighter', 'navigator', 'doctor', 'cook', 'shipwright', 'sniper', 'archaeologist', 'musician'] as const
const forged = ['精鋼武士刀', '百鍊長槍', '名匠火槍', '業物武士刀', '良業物長槍', '大業物武士刀', '最上大業物武士刀']

function random(seed: number) {
  let s = seed >>> 0 || 1
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 2 ** 32 }
}
/** Every number in the world that is not a finite number. */
function broken(value: unknown, path: string, out: string[]) {
  if (typeof value === 'number' && !Number.isFinite(value)) out.push(path + ' = ' + value)
  else if (Array.isArray(value)) value.forEach((v, i) => broken(v, path + '[' + i + ']', out))
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) broken(v, path + '.' + k, out)
}

function play(mode: 'free' | 'strawhat', players: number, seed: number, steps: number) {
  const r = random(seed)
  const pick = <T,>(list: readonly T[]) => list[Math.floor(r() * list.length)]
  const world = newWorld('RANDOM' + seed, 'p0')
  for (let i = 1; i < players; i++) world.members.push({ id: 'p' + i, host: false, ready: true, agree: true, approved: true })
  world.members.forEach((m, i) => {
    m.character = makeCharacter({ name: '甲乙丙丁'[i] + '號', race: pick(races), fighting: pick(weapons), stats: { STR: 4, AGI: 3, CON: 3, PER: 3, INT: 2, WIL: 3 }, profession: pick(jobs) })
    // A few of everything that gets used up, so using the last one comes up often.
    Object.assign(m.character.inventory, { 傷藥: 2, 帶骨肉: 2, 繃帶: 2, 水壺: 1, 火藥星: 1, 煙霧彈: 1 })
  })
  world.started = true
  if (mode === 'strawhat') { world.mode = 'strawhat'; startStrawHat(world) }
  const online = new Set(world.members.map(m => m.id))
  const roll = (sides: number) => 1 + Math.floor(r() * sides)
  let minute = world.minute
  for (let step = 0; step < steps; step++) {
    // Every so often the party is set down somewhere else, so every island's places, people and fights come up.
    if (step % 250 === 0 && !world.combat) {
      const to = pick(places)
      for (const m of world.members) { m.character!.place = to; m.character!.hp = maxHP(m.character!) }
      world.gates = Object.fromEntries(islandIds.map(id => [id, true]))
    }
    const member = pick(world.members)
    const c = member.character!
    if (r() < .02) c.money += Math.floor(r() * 50_000_000)
    const fighting = !!world.combat?.participants.includes(member.id)
    if (r() < .05 && !fighting && talentPointsLeft(c) > 0) {
      const path = pathTo(c, pick(talentList).id)
      if (path.length && path.length <= talentPointsLeft(c)) learnTalents(c, path)
    }
    const near = places.filter(p => islandAt(p) === islandAt(c.place))
    const people = npcsAt(world, c.place) as NpcId[]
    const foes = world.combat?.foes.filter(f => !f.down && !f.surrendered).map(f => f.name) ?? []
    const others = world.members.filter(m => m !== member).map(m => m.character!.name)
    const item = pick([...Object.keys(c.inventory), '繃帶'])
    const choices: (() => Intent)[] = fighting ? [
      () => ({ kind: 'attack', target: foes.length ? pick(foes) : undefined, style: pick(['normal', 'power', 'flurry'] as const) }),
      () => ({ kind: 'guard' }), () => ({ kind: 'flee' }), () => ({ kind: 'negotiate', target: foes[0] }),
      () => ({ kind: 'useItem', item, target: pick([c.name, ...foes]) }), () => ({ kind: 'useItem', item: pick(['繃帶', '火藥星', '煙霧彈', '水壺']), target: pick([c.name, ...foes]) }), () => ({ kind: 'cannon', target: foes[0] }), () => ({ kind: 'conqueror' }),
    ] : [
      () => ({ kind: 'move', to: pick(near) }), () => ({ kind: 'move', to: pick(near) }),
      () => people.length ? { kind: 'talk', npc: pick(people) } : { kind: 'rest', sleep: false },
      () => people.length ? { kind: 'attack', target: npcs[pick(people)] } : { kind: 'hunt' },
      () => ({ kind: 'hunt' }), () => ({ kind: 'gather' }), () => ({ kind: 'challenge' }), () => ({ kind: 'train' }),
      () => ({ kind: 'buy', item: pick(Object.keys(goods)), count: 1 + Math.floor(r() * 3) }), () => ({ kind: 'buy', item: pick(forged) }),
      () => ({ kind: 'sell', item, count: 1 }), () => ({ kind: 'upgrade' }), () => ({ kind: 'use', item }),
      () => ({ kind: 'use', item: '傷藥' }), () => ({ kind: 'use', item: '帶骨肉' }), () => ({ kind: 'aid', patient: c.name }), () => ({ kind: 'buy', item: 'tonic' }),
      () => ({ kind: 'rest', sleep: r() < .5 }), () => ({ kind: 'wait', hours: 1 + Math.floor(r() * 30) }),
      () => ({ kind: 'check', method: pick(['observe', 'climb', 'search', 'sneak'] as const) }),
      () => ({ kind: 'islandTask', step: pick(['accept', 'search', 'deliver'] as const) }),
      () => ({ kind: 'crew' }), () => people.length ? { kind: 'recruit', npc: pick(people) } : { kind: 'social' },
      () => ({ kind: 'sail', order: pick(['buy', 'materials', 'repair', 'vote', 'ready', 'depart'] as const), destination: pick(islandIds) }),
      () => ({ kind: 'seaChoice', option: 1 + Math.floor(r() * 3) }), () => ({ kind: 'board' }), () => ({ kind: 'bounty' }),
      () => ({ kind: 'meal', dish: pick(['bread', 'rice'] as const) }), () => ({ kind: 'equip', weapon: pick(weapons) }),
      () => others.length ? { kind: 'give', to: pick(others), money: 1 + Math.floor(r() * 500) } : { kind: 'social' },
      () => ({ kind: 'fruit', take: r() < .5 }), () => ({ kind: 'war', side: pick(['whitebeard', 'marine', 'none'] as const) }),
      () => ({ kind: 'free' }),
    ]
    const intent = pick(choices)()
    const where = `${mode}／${players} 人／種子 ${seed}／第 ${step} 步：${c.name} 在 ${c.place} ${JSON.stringify(intent)}`
    let text = ''
    try {
      const result = resolve(world, member, intent, '', roll, online)
      text = result.text
      if (!result.rejected) { passTime(world, result.minutes ?? 0, roll); catchUpTraining(world) }
    } catch (error) {
      assert.fail(where + ' 丟出錯誤：' + (error as Error).stack)
    }
    const bad: string[] = []
    broken(world, 'world', bad)
    for (const m of world.members) {
      const x = m.character!
      if (!Number.isInteger(x.money) || x.money < 0) bad.push(x.name + ' 貝里 ' + x.money)
      if (x.hp < 0 || x.hp > maxHP(x) + 1) bad.push(x.name + ' HP ' + x.hp + '／' + maxHP(x))
      if (x.sta < 0 || x.sta > maxSTA(x) + 1) bad.push(x.name + ' STA ' + x.sta + '／' + maxSTA(x))
      for (const [k, n] of Object.entries(x.inventory)) if (!Number.isInteger(n) || n <= 0) bad.push(x.name + ' 背包 ' + k + '=' + n)
      if (!(x.place in locations)) bad.push(x.name + ' 地點 ' + x.place)
      if (x.level < 1 || x.level > capOf(x) || x.xp < 0) bad.push(x.name + ' 等級 ' + x.level + '（上限 ' + capOf(x) + '）XP ' + x.xp)
      for (const [k, t] of Object.entries(x.gear ?? {})) if (!Number.isInteger(t) || t! < 0 || t! > 7) bad.push(x.name + ' 武器等級 ' + k + '=' + t)
      if (talentPointsLeft(x) < 0 || new Set(x.talents).size !== x.talents.length || x.talents.some(t => !talentNodes.has(t))) bad.push(x.name + ' 天賦不對')
    }
    for (const f of world.combat?.foes ?? []) if (f.hp < 0 || f.hp > f.maxHp) bad.push('對手 ' + f.name + ' HP ' + f.hp + '／' + f.maxHp)
    if (world.minute < minute) bad.push('時間倒退 ' + minute + ' → ' + world.minute)
    minute = world.minute
    assert.deepEqual(bad, [], where + '\n' + text.slice(0, 300))
    // A save read back must still be playable.
    if (step % 500 === 499) normalizeWorld(JSON.parse(JSON.stringify(world)) as World)
  }
}

test('隨機遊玩：自由冒險 1 人和 4 人，各島亂逛亂打幾千步，不會壞掉', () => {
  play('free', 1, 101, 1500)
  play('free', 4, 104, 1500)
})

test('隨機遊玩：草帽版 1 人和 2 人，跟著魯夫走也不會壞掉', () => {
  play('strawhat', 1, 201, 1500)
  play('strawhat', 2, 202, 1500)
})
