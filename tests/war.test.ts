// The Summit War in stages: sides, battlefield goals, and endings that follow what the party did (world/war.ts).
import { allGates } from './fixtures.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { LocationId } from '../packages/shared/protocol.ts'
import { makeCharacter, resolve } from '../packages/rules/engine.ts'
import { familiarIntent } from '../packages/world/explore.ts'
import { hasFlag, setFlag } from '../packages/world/flags.ts'
import { advanceTimeline } from '../packages/world/timeline.ts'
import { newWorld, normalizeWorld, npcPlace } from '../packages/world/village.ts'
import { islandStories } from '../packages/world/sea.ts'
import type { Member, World } from '../packages/world/village.ts'
import { warFlag, warMinute } from '../packages/world/war.ts'
import { character } from './fixtures.ts'

const dice = (...script: number[]) => (sides: number) => Math.min(sides, script.length ? script.shift()! : sides)
const online = new Set(['host'])

function battlefield(place: LocationId = 'marinefordBay', hour = 11) {
  const world = newWorld('SUMMITWAR1', 'host')
  world.started = true
  world.calmSeas = true
  world.gates = allGates()
  const member = world.members[0] as Member
  member.character = { ...makeCharacter(character('阿浪')), place, level: 10, hp: 99_999 }
  world.minute = warMinute([hour, 0])
  advanceTimeline(world)
  return { world, member, c: member.character }
}
const act = (world: World, member: Member, intent: Parameters<typeof resolve>[2], roll = dice()) => resolve(world, member, intent, '', roll, online)
const until = (world: World, hour: number, minute = 0) => {
  world.minute = warMinute([hour, minute])
  return advanceTimeline(world).map(item => item.text).join('\n')
}

test('沒有人插手時，戰爭照原作一段一段發生，在場的人每段都看得到', () => {
  const { world } = battlefield()
  const heard = until(world, 21)
  for (const title of ['頂上戰爭爆發', '傘下船長的刀', '包圍牆升起', '從天而降的逃犯', '處刑台上的救援', '岩漿拳', '最後的戰場', '頂上戰爭落幕'])
    assert.match(heard, new RegExp(title), title)
  assert.match(heard, /紅髮香克斯現身/)
  assert.equal(npcPlace(world, 'ace'), null)
  assert.equal(npcPlace(world, 'oarsJr'), null)
  assert.equal(world.timeline?.warEnds, 'canon')
})

test('白鬍子海賊團的七位成員會在開戰當天出現在戰場，同時抵達的人合成一則目擊', () => {
  const morning = battlefield('marinefordBay', 8)
  const heard = until(morning.world, 9, 30)
  assert.match(heard, /【目擊】[^\n]*以藏、那謬爾、拉克約、庫利、布倫海姆[^\n]*出現在馬林福特海灣/)
  assert.equal(heard.split('\n').filter(line => line.includes('出現在馬林福特海灣')).length, 1)
  const { world } = battlefield('marinefordBay', 12)
  for (const npc of ['izo', 'namur', 'rakuyo', 'curiel', 'blenheim', 'squard'] as const) assert.equal(npcPlace(world, npc), 'marinefordBay', npc)
  assert.equal(npcPlace(world, 'oarsJr'), 'mfWall')
})

test('選邊要在馬林福特、開戰後不能換；口語說法也聽得懂', () => {
  const { world, member, c } = battlefield()
  assert.deepEqual(familiarIntent('協助白鬍子'), { kind: 'war', side: 'whitebeard' })
  assert.deepEqual(familiarIntent('站在海軍這邊'), { kind: 'war', side: 'marine' })
  assert.deepEqual(familiarIntent('擋下斯庫亞多的刀'), { kind: 'war', goal: 'stopSquard' })
  c.place = 'square'
  assert.match(act(world, member, { kind: 'war', side: 'whitebeard' }).text, /要在馬林福特/)
  c.place = 'marinefordBay'
  assert.match(act(world, member, { kind: 'war', side: 'whitebeard' }).text, /協助白鬍子救出艾斯/)
  until(world, 12, 10)
  assert.match(act(world, member, { kind: 'war', side: 'marine' }).text, /換邊來不及/)
})

test('戰場目標：要對的一方、對的時間、對的地點；失敗會受傷，下次比較容易', () => {
  const { world, member, c } = battlefield()
  act(world, member, { kind: 'war', side: 'whitebeard' })
  assert.match(act(world, member, { kind: 'war', goal: 'stopSquard' }).text, /12:00 才有機會/)
  until(world, 12, 10)
  assert.match(act(world, member, { kind: 'war', goal: 'holdScaffold' }).text, /另一方的目標/)
  c.place = 'oris'
  assert.match(act(world, member, { kind: 'war', goal: 'stopSquard' }).text, /要到馬林福特海灣/)
  c.place = 'marinefordBay'
  const hp = c.hp
  const miss = act(world, member, { kind: 'war', goal: 'stopSquard' }, dice(1))
  assert.match(miss.text, /受了傷/)
  assert.ok(c.hp < hp)
  const hit = act(world, member, { kind: 'war', goal: 'stopSquard' }, dice(14))
  assert.match(hit.text, /再試 \+1/)
  assert.match(hit.text, /撞開了他的手臂/)
  assert.ok(world.flags?.[warFlag('stopSquard')] !== undefined)
  assert.match(until(world, 13, 10), /斯庫亞多的刀被一個陌生人撞開/)
})

test('救下艾斯、護送白鬍子撤離：岩漿拳落空，結局一起改寫；黑鬍子仍奪走果實', () => {
  const { world } = battlefield()
  world.warSide = 'whitebeard'
  setFlag(world, warFlag('pullAce'))
  setFlag(world, warFlag('escortWhitebeard'))
  const heard = until(world, 21)
  assert.match(heard, /岩漿拳落空了/)
  assert.match(heard, /火拳艾斯活著離開了戰場.*白鬍子在兒子們的護送下撤出了馬林福特.*黑鬍子奪走了震震果實/)
  assert.equal(world.timeline?.warEnds, 'changed')
  assert.match(world.npcFacts?.ace ?? '', /被救了下來/)
})

test('站在海軍這邊守住處刑台：救援失敗，處刑如期執行', () => {
  const { world } = battlefield()
  world.warSide = 'marine'
  setFlag(world, warFlag('intercept'))
  setFlag(world, warFlag('holdScaffold'))
  const heard = until(world, 21)
  assert.match(heard, /海軍守住了處刑台/)
  assert.match(heard, /處刑如期執行/)
})

test('舊存檔裡艾斯已經逃出推進城就沒有戰爭：各階段安靜地略過，不會出現戰況新聞', () => {
  const { world } = battlefield()
  world.flags = { ...world.flags, aceFreed: 1 }
  const heard = until(world, 21)
  assert.doesNotMatch(heard, /傘下船長的刀|包圍牆升起|岩漿拳/)
  assert.equal(world.timeline?.warSquard, 'changed')
})

test('戰爭期間白鬍子海賊團的人不跟玩家走', () => {
  const { world, member } = battlefield('marinefordBay', 12)
  world.crew = true
  assert.match(act(world, member, { kind: 'recruit', npc: 'izo' }).text, /只想救出艾斯/)
})

test('點名：推進城關著原作的犯人，戰爭當天每個人照原作的時間出現在原作的位置', () => {
  const world = newWorld('ROLLCALL01', 'host')
  const at = (day: number, hour: number) => { world.minute = (day - 1) * 1440 + hour * 60; advanceTimeline(world) }
  const where = (npc: Parameters<typeof npcPlace>[1]) => npcPlace(world, npc)
  at(65, 12)
  assert.deepEqual([where('buggy'), where('galdino'), where('daz'), where('ivankov'), where('crocodile'), where('jinbe'), where('bonclay')],
    ['impelLevel1', 'impelLevel1', 'impelLevel4', 'impelLevel5', 'impelLevel6', 'impelLevel6', 'impelLevel5'])
  at(72, 12)
  assert.equal(where('sengoku'), 'scaffold')
  for (const npc of ['whitebeard', 'hancock', 'moria', 'mihawk', 'doflamingo', 'kuma', 'tsuru', 'aokiji', 'kizaru'] as const) assert.equal(where(npc), 'marinefordBay', npc)
  assert.equal(where('smoker'), 'oris')
  for (const npc of ['luffy', 'jinbe', 'crocodile', 'buggy', 'galdino', 'ivankov', 'daz', 'teach', 'law'] as const) assert.equal(where(npc), null, npc + ' 還沒到')
  assert.equal(where('bonclay'), 'impelGate', '邦・克雷留在推進城，沒有到馬林福特')
  at(72, 15)
  for (const npc of ['luffy', 'jinbe', 'crocodile', 'buggy', 'galdino', 'ivankov', 'daz'] as const) assert.equal(where(npc), 'oris', npc)
  at(72, 17)
  assert.equal(where('luffy'), 'scaffold')
  at(72, 18)
  assert.equal(where('teach'), 'marinefordBay')
  at(72, 19)
  assert.equal(where('law'), 'marinefordBay')
  assert.equal(where('shanks'), 'marinefordBay')
})

test('舊存檔裡艾斯已經逃出推進城就沒有戰爭：逃犯和七武海都不會跑去馬林福特', () => {
  const world = newWorld('ROLLCALL02', 'host')
  world.flags = { aceFreed: 1 }
  world.minute = 71 * 1440 + 16 * 60
  advanceTimeline(world)
  for (const npc of ['crocodile', 'jinbe', 'hancock', 'moria', 'teach', 'sengoku'] as const) {
    const place = npcPlace(world, npc)
    assert.ok(!place || !['marinefordBay', 'oris', 'scaffold'].includes(place), npc + ' 不該在戰場')
  }
})

test('推進城大脫獄照原作：完成委託不會救出艾斯；只有舊存檔裡用舊委託救出的艾斯會保留那段改寫', () => {
  const now = newWorld('IMPEL00001', 'host')
  now.islandTasks = { impelDown: { stage: 'done' } }
  now.impelCanon = true
  normalizeWorld(now)
  assert.equal(hasFlag(now, 'aceFreed'), false, '新的委託照原作，艾斯照樣被押走')
  const old = newWorld('IMPEL00002', 'host')
  old.minute = 60 * 1440
  old.islandTasks = { impelDown: { stage: 'done' } }
  normalizeWorld(old)
  assert.equal(hasFlag(old, 'aceFreed'), true, '舊存檔已經救出艾斯：之後的世界照那樣走')
  assert.equal(islandStories.impelDown!.availableFrom![0], 70, '艾斯被押走的那天才開始')
})
