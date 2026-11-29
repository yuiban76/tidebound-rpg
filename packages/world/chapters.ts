// Island chapters: an island's story as a handful of scenes, each with choices, that branch and end differently.
// A choice is a way of doing something (fighting, sneaking, talking, paying, looking into it, or just going along);
// what the party found or earned earlier (a mark) makes later choices easier or opens new ones. The ending changes
// what people think of the party, what the paper says, and, through the island's quest flag, how the story goes on.
// Alabasta is here; East Blue, the first half of the Grand Line and the New World are in chapters-east/grand/new.ts.
import type { Attribute, IslandId, LocationId, NpcId, Skill } from '../shared/protocol.ts'
import type { Faction } from './foes.ts'
import type { Legend } from './regard.ts'
import { eastChapters } from './chapters-east.ts'
import { grandChapters } from './chapters-grand.ts'
import { newWorldChapters } from './chapters-new.ts'

export type ChapterOutcome = {
  text: string
  next?: string
  ending?: string
  /** Something the party now has or has done, which later choices can use. */
  mark?: string
  regard?: [NpcId, number, string][]
  legend?: [string, Legend['sway'], boolean?]
  /** World flags this sets: a saga goal it reaches (water7.ts), or something a later chapter carries forward. */
  flags?: string[]
}
export type ChapterChoice = {
  label: string
  how: '戰鬥' | '潛入' | '說服' | '交易' | '調查' | '隨行'
  check?: { attr: Attribute, skill?: Skill, dc: number }
  /** Marks that lower the difficulty, and by how much. */
  easier?: [string, number][]
  /** A mark the choice needs before it can be picked. */
  needs?: string
  /** Beli each member pays to try. */
  cost?: number
  /** A fight: against a story person (their real fight, with everything it changes), or against nameless foes. */
  fight?: { npc?: NpcId, name?: string, faction?: Faction, count?: number, lead?: string }
  win: ChapterOutcome
  lose?: ChapterOutcome
}
export type ChapterScene = { place: LocationId, title: string, text: string, choices: ChapterChoice[] }
export type ChapterEnding = {
  title: string, text: string
  legend: [string, Legend['sway']]
  regard?: [NpcId, number, string][]
  /** The island's quest counts as done (the canon timeline then follows `by: island` changes). */
  questDone?: boolean
  /** The party failed: the lanes onward still open, but whoever the island's quest would have won over does not join. */
  lost?: boolean
  flags?: string[]
  /** Rewards for everyone on the island: a share of a level's XP and multiples of the sea's pay. */
  xp: number, beli: number
}
export type Chapter = {
  island: IslandId, title: string, start: string, scenes: Record<string, ChapterScene>, endings: Record<string, ChapterEnding>
  /** What each mark is called on screen. */
  marks: Record<string, string>
  /** The canon event (canon.ts) that settles the island without the party: once it has happened, an unstarted chapter is over. */
  canon?: string
  /** [day, hour] the trouble begins (canon); before then the chapter waits. */
  from?: [number, number]
  /** Marks the party starts with when a world flag holds (what they did on an earlier island). */
  carry?: [flag: string, mark: string][]
}

const alabasta: Chapter = {
  island: 'alabasta', title: '沙之國的內亂', start: 'arrive', canon: 'alabasta',
  marks: {
    rumor: '舞粉的線索', ledger: '巴洛克工作社的帳本', rebelTrust: '叛亂軍的信任', delay: '寇沙答應的一天', agents: '揪出臥底的證據',
    talks: '國王答應出城談判', withRebels: '和叛亂軍同行', beaten: '輸給克洛克達爾的教訓',
  },
  scenes: {
    arrive: {
      place: 'nanohana', title: '那諾哈娜的傳言',
      text: '那諾哈娜的街上擠滿了逃難的人。大家都在說：國王用「舞粉」偷走了全國的雨，叛亂軍已經在卡多雷亞集結，隨時會殺向首都。可是也有人小聲說，雨地那位沙漠英雄的賭場最近進出了很多陌生人。',
      choices: [
        { label: '追查舞粉的傳言從哪裡來', how: '調查', check: { attr: 'INT', skill: '觀察', dc: 13 },
          win: { text: '你們問遍了港口的船夫，發現大批舞粉是從雨地的方向運來的，跟王宮一點關係也沒有。', mark: 'rumor', next: 'rainbase' },
          lose: { text: '傳言太多，真假難辨。你們只知道線索指向雨地。', next: 'rainbase' } },
        { label: '直接去阿爾巴那見國王', how: '隨行',
          win: { text: '你們沿著沙漠一路北上，阿爾巴那的城牆在熱浪裡晃動。', next: 'palace' } },
        { label: '去卡多雷亞找叛亂軍', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 13 },
          win: { text: '叛亂軍的哨兵起初拿槍對著你們，聽完你們的話，還是帶你們進了營地。', mark: 'rebelTrust', next: 'rebels', regard: [['kohza', 10, '願意聽叛亂軍說話的外地人']] },
          lose: { text: '哨兵不信任你們，只肯讓你們在營地外圍等。', next: 'rebels' } },
      ],
    },
    rainbase: {
      place: 'rainbase', title: '雨地的賭場',
      text: '雨地最大的賭場「夢想之家」金光閃閃，賭客們不知道，賭場的主人克洛克達爾就是巴洛克工作社的社長。聽說地下室有一間誰都不准進去的房間。',
      choices: [
        { label: '潛入地下室', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 15 }, easier: [['rumor', 2]],
          win: { text: '你們躲過巡邏，在地下室找到一本帳本：舞粉的進貨、運送，全都蓋著巴洛克工作社的章。', mark: 'ledger', next: 'palace',
            legend: ['在雨地的賭場裡翻出了巴洛克工作社的秘密', { civilian: 6 }] },
          lose: { text: '警報響了！你們從通風口逃了出來，什麼都沒拿到。', next: 'palace', regard: [['crocodile', -10, '在賭場地下室鬼鬼祟祟']] } },
        { label: '在賭桌上把情報贏過來', how: '交易', cost: 100_000, check: { attr: 'PER', skill: '觀察', dc: 14 },
          win: { text: '你們贏光了一個醉醺醺的社員，他嘴一鬆，把帳本藏在哪裡全說了出來。', mark: 'ledger', next: 'palace' },
          lose: { text: '莊家出老千，你們輸了錢，什麼也沒問到。', next: 'palace' } },
        { label: '正面挑戰克洛克達爾', how: '戰鬥', fight: { npc: 'crocodile' },
          win: { text: '沙漠的英雄倒在自己的賭場裡，所有人都看見了他的真面目。', ending: 'sandFalls' },
          lose: { text: '一陣沙暴把你們捲出了賭場。克洛克達爾冷笑著拍掉衣服上的沙。', next: 'palace', mark: 'beaten' } },
      ],
    },
    rebels: {
      place: 'katorea', title: '叛亂軍的營地',
      text: '卡多雷亞的叛亂軍有好幾萬人，首領寇沙站在高處，正在準備最後的進軍。他相信只要打進王宮，雨就會回來。',
      choices: [
        { label: '說服寇沙先等一等', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 }, easier: [['rebelTrust', 2], ['rumor', 2]],
          win: { text: '寇沙沉默了很久，終於答應晚一天出發：「給你們一天，找出真相。」', mark: 'delay', next: 'rainbase', regard: [['kohza', 20, '說服他晚一天進軍']] },
          lose: { text: '「我們等不起了！」寇沙轉身就走。', next: 'rainbase', regard: [['kohza', -5, '想阻止叛亂軍進軍']] } },
        { label: '揪出混進營地的巴洛克臥底', how: '戰鬥', fight: { name: '巴洛克工作社社員', faction: 'bandit', count: 2, lead: '巴洛克工作社的臥底' },
          win: { text: '臥底被你們當眾揪了出來，叛亂軍一片譁然。', mark: 'agents', next: 'rainbase', regard: [['kohza', 15, '揪出了混在營地裡的臥底']] },
          lose: { text: '臥底趁亂溜走了。', next: 'rainbase' } },
        { label: '跟著叛亂軍一起進軍', how: '隨行',
          win: { text: '你們混在叛亂軍裡，一路揚著沙塵殺向阿爾巴那。', mark: 'withRebels', next: 'battle', regard: [['kohza', 10, '和叛亂軍一起進軍'], ['cobra', -10, '跟著叛亂軍攻打首都']] } },
      ],
    },
    palace: {
      place: 'alubarna', title: '阿爾巴那王宮',
      text: '王宮裡，護衛隊長貝爾和寇布拉國王正在商量對策。城外已經看得見叛亂軍揚起的沙塵。',
      choices: [
        { label: '把帳本交給國王', how: '說服', needs: 'ledger',
          win: { text: '寇布拉國王翻著帳本，手在發抖。他決定親自出城，把真相告訴所有人。', ending: 'peace' } },
        { label: '說服國王出城跟叛亂軍談', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 17 }, easier: [['delay', 3], ['agents', 2]],
          win: { text: '國王答應了：「如果我的國民要的是答案，我就親自去給。」', mark: 'talks', next: 'battle', regard: [['cobra', 15, '勸他親自面對國民']] },
          lose: { text: '大臣們吵成一團，誰也不肯讓國王冒險。叛亂軍已經到了城下。', next: 'battle' } },
        { label: '守住王宮的城門', how: '戰鬥', fight: { name: '巴洛克工作社社員', faction: 'bandit', count: 2, lead: '巴洛克工作社幹部' },
          win: { text: '趁亂想打開城門的巴洛克社員被你們擋了下來。', next: 'battle', regard: [['pell', 15, '一起守住了城門']] },
          lose: { text: '城門被打開了，戰火湧進了城裡。', next: 'battle' } },
      ],
    },
    battle: {
      place: 'alubarna', title: '阿爾巴那廣場',
      text: '叛亂軍和王國軍在阿爾巴那廣場撞在一起，到處都是刀光和砲聲。有人大喊：鐘樓上架著一門巨砲，砲彈裡裝的是炸毀整座廣場的炸彈！',
      choices: [
        { label: '找出鐘樓上的炸彈', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 16 },
          win: { text: '你們在鐘樓頂找到了砲手，在倒數結束前把炸彈拖上了天空。', ending: 'bomb' },
          lose: { text: '你們找錯了方向。一聲巨響，廣場被炸開了一個大洞。', ending: 'ruin' } },
        { label: '衝進人群阻止兩軍', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 18 }, easier: [['talks', 4], ['delay', 2], ['ledger', 4]],
          win: { text: '你們擋在兩軍中間大喊真相，國王也站了出來。刀一把一把放了下來。', ending: 'peace' },
          lose: { text: '喊聲被砲聲淹沒，戰火越燒越旺。', ending: 'ruin' } },
        { label: '去找幕後的克洛克達爾', how: '戰鬥', fight: { npc: 'crocodile' },
          win: { text: '克洛克達爾倒下的那一刻，天空落下了雨。', ending: 'sandFalls' },
          lose: { text: '你們被打得爬不起來，廣場上的戰火沒有停。', ending: 'ruin' } },
      ],
    },
  },
  endings: {
    peace: { title: '雨與和平', text: '真相在流血之前傳開了。叛亂軍放下武器，國王和寇沙在廣場上握了手。那天晚上，久違的雨落在阿拉巴斯坦。',
      legend: ['揭穿了巴洛克工作社的陰謀，在阿拉巴斯坦的內戰爆發前讓兩軍停手', { civilian: 25, all: 8, marine: 5, tyrant: -10 }],
      regard: [['cobra', 40, '在內戰前揭穿了真相，救了整個國家'], ['pell', 30, '一起阻止了內戰'], ['kohza', 30, '讓叛亂軍知道了真相']], questDone: true, xp: 1, beli: 30 },
    sandFalls: { title: '沙鱷倒下', text: '王下七武海克洛克達爾被打倒了。巴洛克工作社群龍無首，陰謀跟著瓦解。',
      legend: ['打倒了王下七武海克洛克達爾，粉碎了巴洛克工作社', { civilian: 20, pirate: 12, marine: -3, government: -6 }],
      regard: [['cobra', 30, '打倒了克洛克達爾'], ['kohza', 20, '打倒了真正的敵人']], xp: 1, beli: 25 },
    bomb: { title: '保住了首都', text: '炸彈在天空爆開，廣場上的人都抬起頭。仗還是打了，但阿爾巴那保住了。',
      legend: ['在阿爾巴那廣場拆掉了要炸毀首都的炸彈', { civilian: 18, all: 5 }],
      regard: [['pell', 30, '一起保住了廣場'], ['cobra', 15, '救了阿爾巴那']], xp: .7, beli: 15 },
    ruin: { title: '戰火', text: '你們沒能阻止。阿爾巴那陷入火海，內戰還要繼續好幾天。',
      legend: ['沒能阻止阿拉巴斯坦的內戰', { civilian: -5 }], regard: [['kohza', -5, '沒能阻止戰爭']], lost: true, xp: .3, beli: 0 },
  },
}

export const chapters: Partial<Record<IslandId, Chapter>> = { alabasta, ...eastChapters, ...grandChapters, ...newWorldChapters }
