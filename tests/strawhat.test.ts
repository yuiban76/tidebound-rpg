// 草帽一夥的夥伴模式 (packages/rules/strawhat.ts): Luffy's crew from Day 1. He decides where and when; the story waits
// for the island's chapter; whoever is left behind comes back aboard; the Straw Hats fight beside the players.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeCharacter, maxHP, resolve } from '../packages/rules/engine.ts'
import { crewIsland, followCaptain, passTime, startStrawHat, storyHold, strawHatAllies } from '../packages/rules/strawhat.ts'
import { crewVitals } from '../packages/rules/combat.ts'
import { minuteOf } from '../packages/world/canon.ts'
import { npcFoe } from '../packages/world/foes.ts'
import { newWorld, npcPlace, party } from '../packages/world/village.ts'
import type { Member, World } from '../packages/world/village.ts'
import { crewAway, crewJoined, crewWithLuffy } from '../packages/world/strawhat.ts'
import { expireOffers } from '../packages/rules/fruits.ts'
import type { IslandId } from '../packages/shared/protocol.ts'
import { allGates, character } from './fixtures.ts'

const dice = (...script: number[]) => (sides: number) => Math.min(sides, script.length ? script.shift()! : sides)
function crew(players = 1, level = 20) {
  const world = newWorld('STRAWHAT01', 'host')
  world.started = true
  world.calmSeas = true
  world.gates = allGates()
  for (let i = 1; i < players; i++) world.members.push({ id: 'p' + i, host: false, ready: true, agree: true, approved: true })
  world.members.forEach((member, i) => {
    member.character = { ...makeCharacter(character(['阿浪', '小舟', '海風', '燈塔'][i])), level }
    member.character.hp = maxHP(member.character)
    member.character.sta = 999
  })
  startStrawHat(world)
  return { world, member: world.members[0] as Member, c: world.members[0].character! }
}
const online = new Set(['host', 'p1', 'p2', 'p3'])
/** One action the way the host plays it: the rules, then the clock, canon and the captain. */
function act(world: World, member: Member, intent: Parameters<typeof resolve>[2], roll = dice()) {
  const result = resolve(world, member, intent, '', roll, online)
  if (result.rejected) return result.text
  const time = passTime(world, result.minutes ?? 0, dice())
  return [result.text, ...time.lines].join('\n')
}
/** Everyone in the party says 出航 (it is a vote), the given member first; returns what the last word brought. */
function sail(world: World, member: Member) {
  let text = ''
  for (const m of [member, ...party(world).filter(other => other !== member)]) {
    text = act(world, m as Member, { kind: 'sail', order: 'depart' })
    if (!/想跟魯夫出航（/.test(text)) break
  }
  return text
}
/** Sails on with the chapters of every island on the way already played to an end. */
function sailTo(world: World, member: Member, island: IslandId) {
  for (let i = 0; i < 40 && crewIsland(world) !== island; i++) {
    world.chapters = { ...world.chapters, [crewIsland(world)]: { scene: 'x', marks: [], log: [], ending: 'x' } }
    sail(world, member)
  }
  assert.equal(crewIsland(world), island)
}

test('開局：第 1 天清晨在風車村港口，魯夫就在身邊，船是他的小船，已經是草帽海賊團的人', () => {
  const { world, c } = crew()
  assert.equal(world.mode, 'strawhat')
  assert.equal(c.place, 'dock')
  assert.equal(npcPlace(world, 'luffy'), 'dock')
  assert.equal(world.ship?.name, '魯夫的小船')
  assert.ok(world.crew)
  assert.equal(world.minute, 6 * 60)
})

test('出航由魯夫決定：說「出航」就跟著他到下一站；草帽夥伴照原作的時間上船', () => {
  const { world, member, c } = crew()
  assert.match(sail(world, member), /【出航】[\s\S]*謝爾茲鎮/)
  assert.equal(c.place, 'shellsTown')
  assert.deepEqual(crewWithLuffy(world), [])
  sail(world, member)
  assert.equal(crewIsland(world), 'orange')
  assert.deepEqual(crewWithLuffy(world), ['zoro'])
  sailTo(world, member, 'baratie')
  assert.equal(world.ship?.name, '前進梅利號', '在西羅布村得到了梅利號')
})

test('章節沒打完，原作就順延：魯夫不出航，島上的原作事件也等你們；打完才放行', () => {
  const { world, member, c } = crew()
  sailTo(world, member, 'syrup')
  delete world.chapters?.syrup
  const hold = storyHold(world)!
  assert.equal(hold.limit, minuteOf([4, 6]) - 1, '黑貓海賊團上岸（原作第 4 天 6 點）之前停住')
  assert.match(sail(world, member), /管家的真面目」還沒結束/)
  let note = ''
  for (let i = 0; i < 10 && !note.includes('順延'); i++) note = act(world, member, { kind: 'wait', hours: 24 })
  assert.match(note, /原作的行程順延/)
  assert.equal(world.minute, hold.limit, '時間停在原作的事之前')
  assert.equal(world.timeline?.syrup, undefined)
  // The chapter: the butler unmasked at the mansion.
  c.place = 'kayaMansion'
  world.chapters = { syrup: { scene: 'mansion', marks: [], log: [] } }
  c.level = 60
  act(world, member, { kind: 'seaChoice', option: 2 })
  for (let i = 0; i < 60 && world.combat; i++) {
    c.hp = 100_000
    for (const foe of world.combat.foes) foe.def = 0
    act(world, member, { kind: 'attack' }, dice(...Array(30).fill(20)))
  }
  assert.equal(world.chapters?.syrup?.ending, 'unmasked')
  assert.equal(storyHold(world), undefined)
  assert.match(sail(world, member), /【出航】/)
  assert.equal(crewIsland(world), 'baratie')
  assert.equal(world.timeline?.syrup, 'canon', '原作的事照魯夫的版本補上')
})

test('被丟下的人直接回到船上；不能自己成立海賊團、買船、招募原作人物、挑戰守關海賊團', () => {
  const { world, member } = crew(2)
  const other = world.members[1] as Member
  other.character!.place = 'hill'
  assert.match(sail(world, member), /【出航】/)
  assert.equal(other.character!.place, member.character!.place)
  assert.match(act(world, member, { kind: 'crew' }), /船長是魯夫/)
  assert.match(act(world, member, { kind: 'sail', order: 'buy' }), /船是魯夫的/)
  assert.match(act(world, member, { kind: 'recruit', npc: 'rika' }), /船長說了算/)
  assert.match(act(world, member, { kind: 'challenge' }), /不用打守關/)
  assert.match(act(world, member, { kind: 'ship', order: 'upgrade', part: 'sail' }), /照船長和船匠的安排/)
})

test('戰鬥：魯夫和同島的草帽夥伴一起出手，對手跟著變強；打倒首領時世人說是魯夫', () => {
  const { world, member, c } = crew(1, 20)
  sailTo(world, member, 'cocoyasi')
  delete world.chapters?.cocoyasi
  assert.deepEqual(strawHatAllies(world, 'arlongPark'), ['luffy', 'zoro', 'usopp', 'sanji'])
  c.place = 'arlongPark'
  const plain = npcFoe('arlong', world.minute).maxHp
  act(world, member, { kind: 'attack', target: '惡龍' }, dice(10))
  const arlong = world.combat!.foes.find(foe => foe.npc === 'arlong')!
  assert.ok(arlong.maxHp > plain * 1.5, '有兩個草帽夥伴出手，惡龍的 HP 跟著加倍')
  let log = ''
  for (let i = 0; i < 80 && world.combat; i++) {
    c.hp = 100_000
    for (const foe of world.combat.foes) foe.def = 0
    // 惡龍 first; once he is down, whoever of his crew still stands.
    const target = world.combat.foes.some(foe => foe.npc === 'arlong' && !foe.down) ? '惡龍' : undefined
    log += act(world, member, { kind: 'attack', ...target && { target } }, dice(...Array(30).fill(20)))
  }
  assert.match(log, /【草帽一夥】魯夫使出橡膠火箭砲/)
  assert.match(log, /是草帽小子魯夫打倒了他/)
  assert.ok(world.legend?.some(item => item.text.includes('草帽一夥的船長魯夫') && item.text.includes('惡龍')))
})

test('果實：吃了就是你的；放走或沒人吃的，三天後回到原主人身上（艾斯的照原作不回去）', () => {
  const { world, member, c } = crew()
  const later = (days: number) => { world.minute += days * 1440; expireOffers(world) }
  world.fruitOffers = [{ fruit: 'suna', npc: 'crocodile', to: member.id, since: world.minute }]
  assert.match(act(world, member, { kind: 'fruit', take: false }), /3 天後，這份力量會回到克洛克達爾身上/)
  assert.ok(world.fruitLost?.crocodile)
  later(3)
  assert.equal(world.fruitLost?.crocodile, undefined, '沙沙果實回到了克洛克達爾身上')
  world.fruitOffers = [{ fruit: 'goro', npc: 'enel', to: member.id, since: world.minute }]
  later(2.5)
  assert.equal(world.fruitOffers.length, 1, '三天還沒到')
  later(.5)
  assert.equal(world.fruitOffers.length, 0)
  assert.equal(world.fruitLost?.enel, undefined, '沒人吃的直接回去了')
  world.fruitOffers = [{ fruit: 'hie', npc: 'aokiji', to: member.id, since: world.minute }]
  act(world, member, { kind: 'fruit', take: true })
  assert.equal(c.fruit, 'hie')
  later(5)
  assert.ok(world.fruitLost?.aokiji, '吃了就是你的')
  world.fruitOffers = [{ fruit: 'mera', npc: 'ace', to: 'p9', since: world.minute }]
  later(3)
  assert.ok(world.fruitStalls?.some(stall => stall.fruit === 'mera'), '艾斯的火焰果實照原作流落在外')
})

test('懸賞單照原作貼出；頂上戰爭之後跟著魯夫修行兩年，在夏波帝重聚', () => {
  const { world, member, c } = crew()
  sailTo(world, member, 'loguetown')
  assert.equal(c.bounty, 5_000_000)
  sailTo(world, member, 'fishmanIsland')
  assert.ok(c.haki?.trained, '修行了兩年')
  assert.ok(world.minute >= minuteOf([803, 8]))
  assert.equal(world.ship?.name, '千陽號')
  assert.ok(world.ship?.coated)
  assert.deepEqual(crewWithLuffy(world).sort(), ['brook', 'chopper', 'franky', 'nami', 'robin', 'sanji', 'usopp', 'zoro'])
})

test('分開的時候跟著魯夫：夏波帝被打散後只有魯夫，經過女兒島、推進城到頂上戰爭', () => {
  const { world, member } = crew()
  sailTo(world, member, 'amazonLily')
  assert.deepEqual(crewWithLuffy(world), [])
  assert.deepEqual(strawHatAllies(world, 'kujaCastle'), ['luffy'])
  sailTo(world, member, 'impelDown')
  sailTo(world, member, 'marineford')
  assert.equal(followCaptain(world, dice()).lines.length, 0)
})

test('魯夫已經獲得的夥伴跟在他身邊：走到哪跟到哪，可以直接找他們聊；照原作離開時標成暫時不在', () => {
  const { world, member, c } = crew()
  sailTo(world, member, 'syrup')
  assert.deepEqual(crewJoined(world), ['zoro'])
  assert.equal(npcPlace(world, 'zoro'), npcPlace(world, 'luffy'), '索隆就在魯夫身邊')
  c.place = npcPlace(world, 'luffy')!
  assert.doesNotMatch(act(world, member, { kind: 'talk', npc: 'zoro' }), /不在這裡|找不到/)
  sailTo(world, member, 'cocoyasi')
  assert.deepEqual(crewJoined(world), ['zoro', 'usopp', 'sanji'])
  for (const npc of crewJoined(world)) assert.equal(npcPlace(world, npc), npcPlace(world, 'luffy'))
  sailTo(world, member, 'amazonLily')
  assert.ok(crewAway(world, 'zoro'), '夏波帝被打散，索隆暫時不在')
  assert.equal(crewAway(world, 'vivi')?.until, undefined, '薇薇留在阿拉巴斯坦')
})

test('跟魯夫出航要全隊過半同意：一個人說了只算一票，取消準備就收回', () => {
  const { world, member } = crew(3)
  const [, second, third] = world.members as Member[]
  const start = world.minute
  assert.match(act(world, member, { kind: 'sail', order: 'depart' }), /阿浪想跟魯夫出航（1／2 票）。其他人也說「出航」就算同意/)
  assert.equal(world.minute, start, '還沒過半，時間不動、船也不走')
  // Taking the vote back, then two others agree: two of three is a majority.
  assert.match(act(world, member, { kind: 'sail', order: 'unready' }), /還沒準備好出航/)
  assert.match(act(world, second, { kind: 'sail', order: 'depart' }), /小舟想跟魯夫出航（1／2 票）/)
  const go = act(world, third, { kind: 'sail', order: 'depart' })
  assert.match(go, /全隊 2／3 人準備好了/)
  assert.match(go, /【出航】/)
  assert.equal(world.choiceVotes?.['sail:wind'], undefined, '出發後票就清掉')
})

test('草帽一夥的人不能當攻擊目標：沒說打誰也不會打到身邊的魯夫', () => {
  const { world, member, c } = crew(1, 20)
  assert.equal(npcPlace(world, 'luffy'), c.place, '魯夫就在旁邊')
  assert.match(act(world, member, { kind: 'attack' }), /這裡沒有可以攻擊的對象/)
  assert.match(act(world, member, { kind: 'attack', target: '魯夫' }), /魯夫是你們的船長，不能攻擊/)
  assert.match(act(world, member, { kind: 'attack', target: 'luffy' }), /魯夫是你們的船長，不能攻擊/)
  assert.equal(world.combat, undefined, '沒有開打')
})

test('草帽夥伴的 HP 會被敵人打掉：命中那行寫出剩下的 HP，我方卡片和戰鬥動畫讀得到', () => {
  const { world, member, c } = crew(1, 20)
  sailTo(world, member, 'cocoyasi')
  delete world.chapters?.cocoyasi
  c.place = 'arlongPark'
  let log = act(world, member, { kind: 'attack', target: '惡龍' }, dice(10)) + '\n'
  const lineup = crewVitals(world, world.combat!)
  assert.deepEqual(lineup.map(mate => mate.name), ['魯夫', '索隆', '騙人布', '香吉士'], '在場的草帽一夥都列出來')
  assert.equal(lineup.filter(mate => mate.acting).length, 2, '這一回合上場兩個人')
  for (let i = 0; i < 3 && world.combat; i++) {
    c.hp = 1_000_000
    log += act(world, member, { kind: 'guard' }, dice(...Array(30).fill(15))) + '\n'
  }
  assert.ok(world.combat, '戰鬥還在進行')
  // Arlong's officers fight beside him, so anyone on that side may land the blow.
  const hits = [...log.matchAll(/^[^\n]+?反擊(魯夫|索隆|騙人布|香吉士)，D20 \d+，合計 \d+／\d+，傷害 (\d+)。\1 HP (\d+)／(\d+)。/gm)]
  assert.ok(hits.length > 0, '魚人們打中了草帽夥伴')
  for (const mate of crewVitals(world, world.combat!)) {
    const mine = hits.filter(hit => hit[1] === mate.name)
    const taken = mine.reduce((sum, hit) => sum + Number(hit[2]), 0)
    if (mate.down) assert.ok(mate.hp === 0 && taken >= mate.max, mate.name + '被打倒了')
    else assert.equal(mate.max - mate.hp, taken, mate.name + '扣掉的正好是被打的傷害')
    if (mine.length) assert.deepEqual([mate.hp, mate.max], [Number(mine.at(-1)![3]), Number(mine.at(-1)![4])], mate.name + '卡片上的 HP 和最後那行寫的一樣')
  }
})

test('敵人不只打玩家：這一回合上場的草帽夥伴也會被打，倒下的人這場就不再出手', () => {
  const { world, member, c } = crew(1, 20)
  sailTo(world, member, 'cocoyasi')
  delete world.chapters?.cocoyasi
  c.place = 'arlongPark'
  act(world, member, { kind: 'attack', target: '惡龍' }, dice(10))
  const arlong = world.combat!.foes.find(foe => foe.npc === 'arlong')!
  arlong.attack += 40
  arlong.bonus += 400
  let log = ''
  for (let i = 0; i < 30 && world.combat; i++) {
    c.hp = 1_000_000
    log += act(world, member, { kind: 'guard' }, dice(...Array(30).fill(15)))
  }
  assert.match(log, /惡龍反擊(魯夫|索隆|騙人布|香吉士)，D20 \d+，合計 \d+／\d+，傷害 \d+。\1 HP \d+／\d+。/, '草帽夥伴被打到了，也寫出還剩多少 HP')
  assert.match(log, /【草帽一夥】.+倒下了，這場戰鬥沒辦法再出手/)
  const fallen = /【草帽一夥】(.+?)倒下了/.exec(log)![1]
  const after = log.slice(log.indexOf(fallen + '倒下了'))
  assert.doesNotMatch(after, new RegExp('【草帽一夥】' + fallen + '使出'), '倒下的人不再出手')
})
