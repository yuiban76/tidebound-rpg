// What the page celebrates between two looks at the world: cards, corner notices, the status bar's numbers and a sound.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compare, snapshot, xpBetween } from '../apps/web/moment-rules.ts'
import { makeCharacter, xpToNext } from '../packages/rules/engine.ts'
import { newWorld } from '../packages/world/village.ts'
import type { Member, World } from '../packages/world/village.ts'
import { character } from './fixtures.ts'

function world() {
  const w = newWorld('MOMENTS001', 'host')
  w.started = true
  const member = w.members[0] as Member
  member.character = makeCharacter(character('阿浪'))
  return { w, c: member.character }
}
const look = (w: World) => snapshot(w, 'host', 0)!
const said = (...lines: string[]) => lines.join('\n')

test('打贏：一張勝利卡列出經驗、貝里和戰利品，戰利品不另外跳通知', () => {
  const { w, c } = world()
  w.combat = { round: 1, place: c.place, participants: ['host'], foes: [], choices: {} }
  const before = look(w)
  delete w.combat
  c.xp += 40
  c.money += 36_000
  c.inventory['帶骨肉'] = 2
  const change = compare(before, look(w), said('戰鬥結束。', '戰利品共 36,000 貝里'))
  assert.deepEqual(change.moments, [{ kind: 'victory', xp: 40, money: 36_000, items: [['帶骨肉', 2]] }])
  assert.deepEqual(change.notices, [])
  assert.equal(change.sound, undefined, '卡片自己有音效')
  assert.equal(change.money, 36_000)
})

test('一擊就打完的架（開打和結束在同一個行動）也算；別人打完的架沒有', () => {
  const { w, c } = world()
  const before = look(w)
  c.xp += 30
  const fight = said('阿浪向村長（平民）出手了！', '第 1 回合', '阿浪對村長使出攻擊，D20 18，合計 25／11，傷害 150。村長 HP 0／130。', '村長倒下了。', '戰鬥結束。')
  assert.equal(compare(before, look(w), fight).moments[0]?.kind, 'victory')
  assert.deepEqual(compare(before, look(w), fight.replaceAll('阿浪', '小川')).moments, [])
})

test('隨手一架（經驗不到一級的兩成、沒掉東西）不蓋滿畫面，只跳一行勝利通知', () => {
  const { w, c } = world()
  w.combat = { round: 1, place: c.place, participants: ['host'], foes: [], choices: {} }
  const before = look(w)
  delete w.combat
  c.xp += 5
  c.money += 600
  const change = compare(before, look(w), '戰鬥結束。')
  assert.deepEqual(change.moments, [])
  assert.deepEqual(change.notices, [{ text: '勝利！經驗 +5、貝里 +600', icon: 'win' }])
})

test('打輸是戰敗卡；逃走只跳一則通知', () => {
  const { w, c } = world()
  w.combat = { round: 1, place: c.place, participants: ['host'], foes: [], choices: {} }
  const before = look(w)
  delete w.combat
  c.hp = 0
  assert.deepEqual(compare(before, look(w), '').moments, [{ kind: 'defeat' }])
  c.hp = 10
  const fled = compare(before, look(w), '阿浪脫離了戰鬥。')
  assert.deepEqual(fled.moments, [])
  assert.deepEqual(fled.notices, [{ text: '脫離了戰鬥', icon: 'flee' }])
})

test('升級跨過好幾級：經驗值照每一級的需求加總，HP 上限跟著變，但不當成回血', () => {
  const { w, c } = world()
  c.xp = 50
  const before = look(w)
  c.level = 3
  c.xp = 20
  c.hp += 50
  const change = compare(before, look(w), '')
  assert.equal(xpBetween(before, look(w)), xpToNext(1) - 50 + xpToNext(2) + 20)
  const [level] = change.moments
  assert.equal(level.kind, 'level')
  assert.deepEqual(level.kind === 'level' && [level.from, level.to], [1, 3])
  assert.equal(change.hp, undefined)
})

test('懸賞金提高、章節完結、夥伴加入、抵達新島、進入新海域，依序排好', () => {
  const { w, c } = world()
  const before = look(w)
  c.bounty = 30_000_000
  w.chapters = { alabasta: { scene: 'end', marks: [], ending: 'peace' } } as unknown as World['chapters']
  w.companions = { zoro: { hp: 100 } } as unknown as World['companions']
  c.place = 'nanohana'
  w.frontier = 'paradise'
  const kinds = compare(before, look(w), '').moments.map(m => m.kind)
  assert.deepEqual(kinds, ['bounty', 'chapter', 'join', 'island', 'sea'])
})

test('草帽版：魯夫身邊多了原作夥伴，也算夥伴加入', () => {
  const { w } = world()
  w.mode = 'strawhat'
  w.minute = 0
  const before = look(w)
  w.minute = 3 * 1440
  const joins = compare(before, look(w), '').moments.filter(m => m.kind === 'join')
  assert.ok(joins.some(m => m.kind === 'join' && m.npc === 'zoro'), JSON.stringify(joins))
})

test('小事：買東西跳通知與道具音效，花錢、拿錢、拿經驗各有聲音；鍛造過的武器用新名字', () => {
  const { w, c } = world()
  let before = look(w)
  c.inventory['繃帶'] = (c.inventory['繃帶'] ?? 0) + 5
  c.money -= 20_000
  let change = compare(before, look(w), '')
  assert.deepEqual(change.notices, [{ text: '獲得 繃帶 ×5', icon: 'item' }])
  assert.equal(change.sound, 'item')
  assert.equal(change.money, -20_000)

  before = look(w)
  c.money -= 500_000
  c.gear = { sword: 2 }
  change = compare(before, look(w), '')
  assert.deepEqual(change.notices, [{ text: '武器升級：百鍊武士刀', icon: 'forge' }])
  assert.equal(change.sound, 'spend')

  before = look(w)
  c.inventory['普通武士刀'] = (c.inventory['普通武士刀'] ?? 0) + 1
  assert.deepEqual(compare(before, look(w), '').notices, [{ text: '獲得 百鍊武士刀', icon: 'item' }])

  before = look(w)
  c.xp += 12
  assert.equal(compare(before, look(w), '').sound, 'xp')
  before = look(w)
  c.money += 6_000
  assert.equal(compare(before, look(w), '').sound, 'gain')
})

test('隊友升級或懸賞金提高：只跳一則通知，不打斷自己的畫面', () => {
  const { w } = world()
  w.members.push({ id: 'p2', host: false, ready: true, agree: true, approved: true, character: makeCharacter(character('小川')) })
  const before = look(w)
  const mate = w.members[1].character!
  mate.level = 4
  mate.bounty = 8_000_000
  const change = compare(before, look(w), '')
  assert.deepEqual(change.moments, [])
  assert.deepEqual(change.notices.map(n => n.text), ['小川 升到 4 級！', '小川 的懸賞金提高到 8,000,000 貝里'])
})

test('戰鬥外受傷會閃紅；休息回血會發綠光', () => {
  const { w, c } = world()
  let before = look(w)
  c.hp -= 30
  assert.equal(compare(before, look(w), '').hp, 'hurt')
  before = look(w)
  c.hp += 20
  assert.equal(compare(before, look(w), '').hp, 'heal')
})

test('學會武器奧義跳一張招式卡；完成委託、得到章節線索各跳一則通知', () => {
  const { w, c } = world()
  const before = look(w)
  c.mastery = { sword: 10 }
  w.requests = [{ id: 'r1', island: 'wind', giver: 'keeper', kind: 'hunt', reward: { beli: 100, xp: .1 }, title: '趕走惡棍', text: '', since: 0, until: 9999, doneBy: c.name }]
  w.chapters = { alabasta: { scene: 'x', marks: ['dancePowder'], log: [] } }
  const change = compare(before, look(w), '', { r1: '趕走惡棍' })
  assert.deepEqual(change.moments, [{ kind: 'art', weapon: 'sword', name: '一閃', text: '每場戰鬥第一次命中必定爆擊。' }])
  assert.ok(change.notices.some(notice => notice.text === '委託完成：趕走惡棍'))
  assert.ok(change.notices.some(notice => notice.text.startsWith('得到線索：')))
})
