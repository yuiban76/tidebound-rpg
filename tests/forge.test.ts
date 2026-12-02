import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeCharacter, maxHP, resolve } from '../packages/rules/engine.ts'
import { familiarIntent } from '../packages/world/explore.ts'
import { tierOf, weaponLabel } from '../packages/world/forge.ts'
import { strikesIn } from '../packages/world/strikes.ts'
import { scale } from '../packages/world/scale.ts'
import { newWorld } from '../packages/world/village.ts'
import type { Member, World } from '../packages/world/village.ts'
import type { LocationId } from '../packages/shared/protocol.ts'
import { character } from './fixtures.ts'

const dice = () => (sides: number) => sides
const online = new Set(['host'])
function solo(place: LocationId) {
  const world = newWorld('FORGE00001', 'host')
  world.started = true
  const member = world.members[0] as Member
  member.character = makeCharacter(character('旅人'))
  member.character.place = place
  return { world, member, c: member.character }
}
const act = (world: World, member: Member, intent: Parameters<typeof resolve>[2]) => resolve(world, member, intent, '', dice(), online)

test('鐵匠：只有鐵匠鋪能強化，要等級和貝里，東海最多到名匠，數值逐階增加', () => {
  const { world, member, c } = solo('dock')
  assert.equal(act(world, member, { kind: 'upgrade' }).rejected, true)
  c.place = 'square'
  c.money = 10_000_000
  c.skillRanks['工藝'] = 1
  assert.match(act(world, member, { kind: 'upgrade' }).text, /等級 2/)
  c.level = 2
  assert.match(act(world, member, { kind: 'upgrade' }).text, /精鋼武士刀/)
  assert.equal(tierOf(c), 1)
  // The fixture character knows 工藝 1: the smith charges 10% less.
  assert.equal(c.money, 10_000_000 - 90_000)
  assert.equal(act(world, member, { kind: 'upgrade' }).rejected, true, '2 階要等級 6')
  c.level = 12
  act(world, member, { kind: 'upgrade' })
  assert.match(act(world, member, { kind: 'upgrade' }).text, /「名匠武士刀」！.*命中 \+3、傷害 \+30%（原本命中 \+2、傷害 \+20%）/)
  assert.equal(tierOf(c), 3)
  assert.equal(weaponLabel(c, '普通武士刀'), '名匠武士刀')
  // The East Blue's smiths stop here; the text says where the next grade is made.
  assert.match(act(world, member, { kind: 'upgrade' }).text, /極限.*「業物武士刀」要到七水之都的佛朗基之家/)
})

test('偉大航路以後還能變強：佛朗基之家打到良業物，和之國九里的刀匠打到最上大業物', () => {
  const { world, member, c } = solo('frankyHouse')
  c.money = 1_000_000_000
  c.level = 99
  c.gear = { sword: 3 }
  act(world, member, { kind: 'upgrade' })
  act(world, member, { kind: 'upgrade' })
  assert.equal(weaponLabel(c, '普通武士刀'), '良業物武士刀')
  assert.match(act(world, member, { kind: 'upgrade' }).text, /「大業物武士刀」只有和之國九里的刀匠打得出來/)
  c.place = 'kuri'
  act(world, member, { kind: 'upgrade' })
  act(world, member, { kind: 'upgrade' })
  assert.equal(weaponLabel(c, '普通武士刀'), '最上大業物武士刀')
  assert.match(act(world, member, { kind: 'upgrade' }).text, /世上最好/)
  // Other kinds take their own grades.
  assert.equal(weaponLabel({ weapon: 'musket', gear: { musket: 6 } }, '普通火槍'), '傳世火槍')
  assert.equal(weaponLabel({ weapon: 'fist', gear: { fist: 7 } }, '徒手'), '金剛拳套')
})

test('強化過的武器在戰鬥裡看得出來：每階傷害多一成，戰報寫出武器名，動畫讀得到它的等級', () => {
  const hitWith = (tier: number) => {
    const { world, member, c } = solo('square')
    c.gear = { sword: tier }
    c.hp = 99_999
    // A steady 15 on the D20 lands without a critical, and every damage die rolls the same.
    const roll = () => (sides: number) => sides === 20 ? 15 : Math.ceil(sides / 2)
    const text = resolve(world, member, { kind: 'attack', target: '村長' }, '', roll(), online).text
    return { text, damage: Number(/村長使出攻擊.*?傷害 (\d+)/.exec(text)?.[1]) }
  }
  const plain = hitWith(0)
  const master = hitWith(3)
  assert.doesNotMatch(plain.text, /武器骰 \d+，普通/)
  assert.match(master.text, /（武器骰 \d+，名匠武士刀 \+30%，數值×10）/)
  assert.ok(master.damage >= Math.round(plain.damage * 1.25), plain.damage + ' → ' + master.damage)
  const [strike] = strikesIn(master.text.split('\n').find(line => line.includes('名匠武士刀'))!, [{ name: '旅人', weapon: 'sword', techniques: [] }])
  assert.deepEqual(strike.forged, { label: '名匠武士刀', tier: 3 })
})

test('強化只跟著那種武器：換成徒手不帶走，換回來仍在；火槍可在城下町買', () => {
  const { world, member, c } = solo('goa')
  c.money = 5_000_000
  c.level = 2
  act(world, member, { kind: 'upgrade' })
  act(world, member, { kind: 'equip', weapon: 'fist' })
  assert.equal(tierOf(c), 0)
  act(world, member, { kind: 'equip', weapon: 'sword' })
  assert.equal(tierOf(c), 1)
  assert.match(act(world, member, { kind: 'buy', item: 'musket' }).text, /購入普通火槍/)
})

test('傷藥：廣場購買，喝下回復 HP 與 STA，用不著時不浪費', () => {
  const { world, member, c } = solo('square')
  assert.match(act(world, member, { kind: 'buy', item: 'tonic' }).text, /購入傷藥/)
  assert.equal(act(world, member, { kind: 'use', item: '傷藥' }).rejected, true)
  c.hp = 5
  c.sta = 0
  act(world, member, { kind: 'use', item: '傷藥' })
  assert.equal(c.hp, Math.min(maxHP(c), 5 + (8 + c.level) * scale))
  assert.equal(c.sta, 10)
  // The last bottle leaves the bag instead of showing as 傷藥 ×0.
  assert.equal('傷藥' in c.inventory, false)
})

test('口語指令：強化武器、買傷藥、喝傷藥、買火槍', () => {
  assert.deepEqual(familiarIntent('強化武器'), { kind: 'upgrade' })
  assert.deepEqual(familiarIntent('買傷藥'), { kind: 'buy', item: 'tonic' })
  assert.deepEqual(familiarIntent('喝傷藥'), { kind: 'use', item: '傷藥' })
  // What the bag's buttons type needs no AI either.
  for (const [text, item] of [['吃帶骨肉', '帶骨肉'], ['吃一塊恐龍肉', '恐龍肉'], ['服用櫻花藥', '櫻花藥'], ['使用亞當木', '亞當木']])
    assert.deepEqual(familiarIntent(text), { kind: 'use', item })
  assert.notEqual(familiarIntent('使用煙霧彈')?.kind, 'use')
  assert.deepEqual(familiarIntent('吃烤麵包'), { kind: 'meal', dish: 'bread' })
  assert.deepEqual(familiarIntent('買普通火槍'), { kind: 'buy', item: 'musket' })
})

test('數值倍率：舊存檔的血量會一次性乘上倍率，之後不再重複放大', async () => {
  const { normalizeWorld } = await import('../packages/world/village.ts')
  const { scale } = await import('../packages/world/scale.ts')
  const { world, c } = solo('square')
  delete world.scale
  c.hp = 30
  normalizeWorld(world)
  assert.equal(c.hp, 30 * scale)
  normalizeWorld(world)
  assert.equal(c.hp, 30 * scale)
})
