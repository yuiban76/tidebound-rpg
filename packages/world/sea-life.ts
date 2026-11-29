// The living sea: things that happen to a crew on its way (choices, not only fights), the people a growing bounty
// brings after the party, and the bounty board in every port. Data and pure helpers; the rules are in rules/sea-life.ts.
import type { Attribute, IslandId, Skill } from '../shared/protocol.ts'
import type { Faction } from './foes.ts'
import type { Legend } from './regard.ts'

/** One way to answer a sea event. A `check` is rolled by whoever in the party is best at it; a `fight` starts one. */
export type SeaOption = {
  label: string
  /** What happens, by outcome. Without a check, `win` is the outcome. */
  win: string, lose?: string
  check?: { attr: Attribute, skill?: Skill, dc: number }
  fight?: { name: string, faction: Faction, count: number, lead?: string }
  /** Rewards for a win, as shares of a level's XP and multiples of the sea's pay; an item; what the world hears. */
  xp?: number, beli?: number, item?: [string, number], legend?: [string, Legend['sway']]
  /** What a lost check costs: hull, or a share of everyone's money. */
  hull?: number, fine?: number
  /** Needs the party to be wanted (a bounty) to be offered. */
  wanted?: boolean
}
export type SeaEvent = { id: string, text: string, options: SeaOption[], wanted?: boolean }

export const seaEvents: SeaEvent[] = [
  { id: 'castaway', text: '海面上漂著一塊木板，上面趴著一個奄奄一息的遇難者，遠處還有鯊魚的背鰭在打轉。', options: [
    { label: '跳下海把人救上來', check: { attr: 'CON', skill: '閃避', dc: 13 }, win: '你們把遇難者拖上了船。他醒來後千恩萬謝，說自己是附近島上的商人，下船前硬塞了一點謝禮。',
      lose: '鯊魚撲了過來，救是救上來了，大家也被咬得一身傷。', xp: .15, beli: 6, legend: ['在海上救起了一名遇難的商人', { civilian: 8, all: 3 }] },
    { label: '拋繩子，讓他自己抓', check: { attr: 'PER', skill: '觀察', dc: 11 }, win: '繩子剛好落在他手邊，你們把人拉了上來。', lose: '繩子落空了好幾次，等拉上來時他已經嚇得說不出話。', xp: .08, beli: 3 },
    { label: '不管他，繼續航行', win: '你們別過頭去。船尾的浪花很快就看不見那塊木板了。', legend: ['見死不救，丟下了一名遇難者', { civilian: -6 }] },
  ] },
  { id: 'map', text: '一個漂流瓶撞上了船身，瓶子裡塞著一張發黃的藏寶圖，標著附近一座無名小島。', options: [
    { label: '照著地圖去挖寶', fight: { name: '守寶的海賊', faction: 'pirate', count: 2, lead: '守寶的海賊頭目' }, win: '島上果然有人守著那個寶藏。', beli: 14, xp: .1 },
    { label: '先研究地圖的真假', check: { attr: 'INT', skill: '觀察', dc: 14 }, win: '地圖是真的，你們繞開陷阱挖出了一小箱金幣。', lose: '地圖是騙人的，白白繞了一大圈。', beli: 10, hull: 0 },
    { label: '把瓶子丟回海裡', win: '你們目送瓶子漂走。也許下一個撿到的人會更幸運。' },
  ] },
  { id: 'merchant', text: '一艘商船升起了求救旗，後面有一艘海賊船緊追不放。', options: [
    { label: '出手救商船', fight: { name: '追擊的海賊', faction: 'pirate', count: 2, lead: '海賊船長' }, win: '海賊船被你們擋了下來，商船的船長感激得不得了。',
      beli: 12, xp: .12, legend: ['在海上替商船趕走了海賊', { civilian: 12, marine: 4, pirate: -4 }] },
    { label: '開砲嚇退海賊', check: { attr: 'PER', skill: '射擊', dc: 14 }, win: '一發砲彈落在海賊船前面，對方嚇得轉舵逃走了。', lose: '砲彈偏得離譜，海賊船回頭朝你們開了一砲。',
      beli: 6, xp: .08, hull: 8, legend: ['開砲嚇退了追擊商船的海賊', { civilian: 8 }] },
    { label: '假裝沒看到', win: '你們加速離開。身後傳來砲聲，然後一切又安靜下來。', legend: ['對求救的商船視而不見', { civilian: -4 }] },
  ] },
  { id: 'inspection', wanted: true, text: '一艘海軍巡邏艦攔在前面，喇叭裡傳來喊話：「前方船隻停船受檢！」甲板上的士兵拿著你們的懸賞單在比對。', options: [
    { label: '正面突破', fight: { name: '海軍士兵', faction: 'marine', count: 2, lead: '海軍上校' }, win: '巡邏艦被你們打得不敢再追。', xp: .15, beli: 6,
      legend: ['硬闖海軍巡邏艦的封鎖', { marine: -12, pirate: 8, civilian: 2 }] },
    { label: '全速甩開', check: { attr: 'INT', skill: '航海', dc: 15 }, win: '你們抓住一陣側風，把巡邏艦遠遠甩在後面。', lose: '甩不掉，砲彈打穿了船舷，你們才勉強脫身。', xp: .06, hull: 12 },
    { label: '交保護費了事', win: '帶頭的軍官收下錢，假裝什麼都沒看到。', fine: .1 },
  ] },
  { id: 'storm', text: '天空忽然暗了下來，前方的海面捲起一道巨大的漩渦。', options: [
    { label: '硬闖漩渦邊緣', check: { attr: 'INT', skill: '航海', dc: 15 }, win: '你們順著漩渦的外圈加速，反而省下了半天的航程。', lose: '船被甩得團團轉，桅杆差點斷了。', xp: .1, hull: 15 },
    { label: '收帆等它過去', win: '你們拋下錨等了幾個小時，暴風雨過後海面又恢復了平靜。' },
  ] },
  { id: 'seaKing', text: '一頭海王類從船邊浮了上來，牠沒有攻擊，只是盯著你們的船看。', options: [
    { label: '先下手為強', fight: { name: '海王類', faction: 'beast', count: 1 }, win: '海王類沉回了深海，你們切下了一大塊肉。', xp: .12, item: ['帶骨肉', 3] },
    { label: '安靜地繞過去', check: { attr: 'AGI', skill: '閃避', dc: 13 }, win: '你們屏住呼吸，把船慢慢划開，海王類失去了興趣。', lose: '船槳拍到了牠的鼻子，海王類甩尾掀翻了一片浪。', xp: .06, hull: 10 },
  ] },
]

/** A bounty that crosses one of these makes the paper. */
export const bountyMarks = [10_000_000, 50_000_000, 100_000_000, 300_000_000, 500_000_000, 1_000_000_000]
/** How hard the law is after the party: 0 (not wanted) to 4. */
export const wantedTier = (bounty: number) => bounty >= 500_000_000 ? 4 : bounty >= 100_000_000 ? 3 : bounty >= 30_000_000 ? 2 : bounty > 0 ? 1 : 0

/** Who a growing bounty sends after the party at sea, by how wanted they are. */
export const hunters: Record<number, { text: string, lead: string, crew: string, faction: Faction }[]> = {
  1: [{ text: '一艘小型海軍巡邏艇盯上了你們，船頭的軍官揮著你們的懸賞單。', lead: '海軍上尉', crew: '海軍士兵', faction: 'marine' }],
  2: [{ text: '一群賞金獵人駕著快船追了上來，帶頭的人笑著說你們的頭很值錢。', lead: '賞金獵人頭目', crew: '賞金獵人', faction: 'bandit' },
    { text: '海軍支部派出了追擊艦，船上掛著抓捕你們的命令。', lead: '海軍上校', crew: '海軍精兵', faction: 'marine' }],
  3: [{ text: '海軍本部的軍艦從霧裡出現，甲板上站著一位中將。', lead: '海軍中將', crew: '海軍精銳', faction: 'marine' }],
  4: [{ text: '海平線上出現了好幾艘軍艦，旗艦上的人披著正義大衣——是專門來抓你們的。', lead: '海軍中將', crew: '海軍精銳', faction: 'marine' }],
}

/** A bounty board target: a wanted person someone has posted a reward for. */
export type BoardTarget = { id: string, name: string, crime: string, level: number, reward: number, rule?: 'alive' | 'night', faction: Faction }
const firsts = ['「瘋狗」', '「黑牙」', '「鐵鍋」', '「雙頭蛇」', '「紅鬍」', '「獨臂」', '「笑面」', '「鬼手」', '「火藥」', '「白骨」', '「長舌」', '「鐵皮」']
const lasts = ['巴德', '多利斯', '哈克', '摩根斯', '薩奇', '吉爾', '莫頓', '雷克', '卡斯特', '貝倫', '杜克', '蘭姆']
const crimes = ['搶劫了三艘商船', '在港口縱火', '綁架了島上的孩子', '偷走了教會的金燭台', '在酒館殺了人', '販賣假的記錄指針', '帶人洗劫了漁村', '私吞了海軍的軍餉']

/** Three wanted people on this island's board today. The same island and day always show the same board. */
export function boardFor(island: IslandId, day: number, level: number): BoardTarget[] {
  let seed = (day * 7919 + 1) >>> 0 || 1
  for (const char of island) seed = (seed * 31 + char.codePointAt(0)!) >>> 0
  // A small xorshift: the low bits of a plain LCG repeat too much for picks from short lists.
  const next = (n: number) => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed % n }
  for (let i = 0; i < 4; i++) next(2)
  return [0, 1, 2].map(i => {
    const lift = [0, 2, 4][i]
    const rule = next(3) === 0 ? 'alive' as const : next(4) === 0 ? 'night' as const : undefined
    return {
      id: island + ':' + day + ':' + i, name: firsts[next(firsts.length)] + lasts[next(lasts.length)], crime: crimes[next(crimes.length)],
      level: Math.max(1, level + lift), reward: 0, ...(rule && { rule }), faction: next(4) === 0 ? 'bandit' : 'pirate',
    }
  })
}
