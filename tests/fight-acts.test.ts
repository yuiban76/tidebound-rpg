// Reading a fight round's text into the acts the fight tray plays, misses and support included.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { actsIn, pickActs, roundOf, sidesOf } from '../packages/world/fight-acts.ts'
import { lineUp, strikesIn } from '../packages/world/strikes.ts'
import { diceIn } from '../packages/shared/dice.ts'
import type { Attacker } from '../packages/world/strikes.ts'

const wave: Attacker = { name: '阿浪', weapon: 'sword', techniques: [{ name: '風車斬', style: 'special' }] }
const players = [wave, { name: '小川', weapon: 'fist', techniques: [] } as Attacker]

test('一回合裡的每件事照順序讀出來：打中、落空、防守、反擊、霸王色、包紮、潑水、波及、轉折、頭目台詞', () => {
  const round = [
    '第 3 回合',
    '小川擺出防守架勢。',
    '阿浪放出了霸王色霸氣！海軍士兵甲、海軍士兵乙當場昏了過去。斯摩格被震懾得動彈不得，這回合無法出手。青雉頂住了霸氣。',
    '小川替阿浪包紮，目前 HP 320。',
    '阿浪把水潑向克洛克達爾！他的身體變得實在，接下來 3 回合大家的攻擊都打得到。',
    '阿浪對斯摩格使出「風車斬」，D20 4，合計 12／19，未命中。',
    '阿浪對克洛克達爾使出攻擊，D20 15，合計 27／19，傷害 210（武器骰 6，數值×10）。克洛克達爾 HP 140／900。',
    '震盪波及斯摩格（HP 300）、青雉（倒下），各受 50 點傷害。',
    '【轉折】克洛克達爾的眼神變了，沙暴在他身邊捲起。',
    '斯摩格反擊小川，D20 18，合計 25／17，小川早一步讀出這一擊，閃開了，未命中。',
    '小川擋下攻擊順勢反擊斯摩格，D20 12，合計 20／19，傷害 90。斯摩格 HP 210／800。',
    '【克洛克達爾】「你們這些傢伙，以為贏得了我嗎？」',
  ].join('\n')
  const acts = actsIn(round, players)
  assert.deepEqual(acts.map(a => a.kind), ['guard', 'conqueror', 'heal', 'soak', 'miss', 'blow', 'splash', 'phase', 'miss', 'counter', 'talk'])
  const [, conqueror, heal, soak, miss, blow, splash, , foeMiss, counter, talk] = acts
  assert.deepEqual(conqueror.kind === 'conqueror' && [conqueror.felled, conqueror.awed, conqueror.held], [['海軍士兵甲', '海軍士兵乙'], ['斯摩格'], ['青雉']])
  assert.deepEqual(heal, { kind: 'heal', from: '小川', to: '阿浪', hp: 320 })
  assert.deepEqual(soak, { kind: 'soak', from: '阿浪', to: '克洛克達爾', tool: 'water', worked: true })
  assert.deepEqual(miss.kind === 'miss' && [miss.from, miss.to, miss.effect, miss.move], ['阿浪', '斯摩格', 'airSlash', '風車斬'])
  assert.deepEqual(blow.kind === 'blow' && [blow.to, blow.damage, blow.hp], ['克洛克達爾', 210, 140])
  assert.deepEqual(splash.kind === 'splash' && [splash.to, splash.damage, splash.felled], [['斯摩格', '青雉'], 50, ['青雉']])
  assert.deepEqual(foeMiss.kind === 'miss' && [foeMiss.from, foeMiss.to, foeMiss.side], ['斯摩格', '小川', 'foe'])
  assert.deepEqual(counter.kind === 'counter' && [counter.from, counter.to, counter.damage, counter.effect], ['小川', '斯摩格', 90, 'punch'])
  assert.deepEqual(talk, { kind: 'talk', from: '克洛克達爾', text: '你們這些傢伙，以為贏得了我嗎？' })
  assert.equal(roundOf(round), 3)
})

test('自己包紮、衝擊貝沒效果、勸說、煙霧彈、火藥星、撤退也讀得出來', () => {
  const acts = actsIn([
    '阿浪替自己包紮，目前 HP 88。',
    '小川用衝擊貝震向巴其，沒有任何效果。',
    '阿浪勸山賊頭目住手：說服 D20 15，合計 19／16，山賊頭目收手了。',
    '小川把火藥星砸在山賊甲臉上，山賊甲咳個不停、睜不開眼！',
    '阿浪把煙霧彈摔在地上，白煙瞬間吞沒了整個戰場！',
    '小川撤到村外小路。',
  ].join('\n'), players)
  assert.deepEqual(acts, [
    { kind: 'heal', from: '阿浪', to: '阿浪', hp: 88 },
    { kind: 'soak', from: '小川', to: '巴其', tool: 'dial', worked: false },
    { kind: 'persuade', from: '阿浪', to: '山賊頭目', worked: true },
    { kind: 'blind', from: '小川', to: '山賊甲' },
    { kind: 'smoke', from: '阿浪' },
    { kind: 'flee', from: '小川' },
  ])
})

test('太多事的回合：大場面和擊倒優先，落空只留幾個，順序不變', () => {
  const lines = Array.from({ length: 10 }, (_, i) => '海軍士兵' + i + '反擊阿浪，D20 3，合計 9／17，未命中。')
  const acts = actsIn(['阿浪放出了霸王色霸氣！', ...lines, '阿浪對海軍上校使出攻擊，D20 15，合計 27／19，傷害 210。海軍上校 HP 0／200。'].join('\n'), players)
  const kept = pickActs(acts, ['阿浪'], 6)
  assert.equal(kept.length, 6)
  assert.equal(kept[0].kind, 'conqueror')
  assert.equal(kept.at(-1)!.kind, 'blow')
  assert.ok(kept.at(-1)!.kind === 'blow' && kept.at(-1)!.kind === 'blow' && (kept.at(-1) as { ko: boolean }).ko)
})

test('草帽一夥站在我方：魯夫出招、沒打中、被打，第一回合也不會跑到敵方那邊', () => {
  const round = [
    '第 1 回合',
    '阿浪對山賊使出攻擊，D20 4，合計 13／17，未命中。',
    '【草帽一夥】魯夫使出橡膠火箭砲攻擊山賊，D20 4，合計 16／17，未命中。',
    '【草帽一夥】索隆使出三刀流攻擊山賊，D20 17，合計 31／17，傷害 160。山賊 HP 218／378。',
    '山賊反擊魯夫，D20 17，合計 22／16，傷害 30。魯夫 HP 1630／1660。',
    '山賊反擊索隆，D20 2，合計 7／16，未命中。',
  ].join('\n')
  const acts = actsIn(round, players)
  // Only the players are known by name, as on a fight's first round: the acts themselves say where everyone stands.
  const known = new Set(players.map(p => p.name))
  const actors = acts.flatMap(sidesOf).map(({ name, side }) => ({ name, side: side ?? (known.has(name) ? 'ours' as const : 'foe' as const) }))
  const { ours, foes } = lineUp(diceIn(round), strikesIn(round, players), players.map(p => p.name), 5, actors)
  assert.deepEqual(ours.map(one => one.name).sort(), ['索隆', '阿浪', '魯夫'].sort())
  assert.deepEqual(foes.map(one => one.name), ['山賊'])
})

test('牌桌上已經有的人，別的動作猜的那一邊不會再多放一個', () => {
  const round = '山賊反擊魯夫，D20 17，合計 22／16，傷害 30。'
  const { ours, foes } = lineUp(diceIn(round), strikesIn(round, players), players.map(p => p.name), 5, [{ name: '魯夫', side: 'foe' }, { name: '騙人布', side: 'ours' }])
  assert.deepEqual([ours.map(one => one.name), foes.map(one => one.name)], [['魯夫', '騙人布'], ['山賊']])
})
