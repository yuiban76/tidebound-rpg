import { z } from 'zod'
import { addedLocations, canonIslandIds, canonLocations, canonNpcs, castNpcs, traderNpcs } from './atlas.ts'

export const attributes = ['STR', 'AGI', 'CON', 'PER', 'INT', 'WIL'] as const
export const attributeLabels = { STR: '力量', AGI: '敏捷', CON: '體魄', PER: '感知', INT: '智識', WIL: '意志' }
export const races = ['人類', '魚人', '人魚', '毛皮族', '空島居民', '長手族', '長腿族', '小人族', '巨人'] as const
export type Race = (typeof races)[number]
export type Attribute = (typeof attributes)[number]
export const skills = ['格鬥', '劍術', '長兵器', '射擊', '閃避', '觀察', '說服', '醫術', '航海', '工藝', '採集', '烹飪'] as const
export type Skill = (typeof skills)[number]
/** Learned in the two years of training; raised with skill points like the others. */
export const hakiSkills = ['武裝色', '見聞色'] as const
export type HakiSkill = (typeof hakiSkills)[number]
export const locations = {
  square: '風車村廣場', tavern: '派對酒吧', dock: '風車村港口', road: '村外小路', hill: '科爾波山山道',
  goa: '哥亞王國城下町',
  shellsPort: '謝爾茲鎮港口', shellsTown: '謝爾茲鎮大街', marineBase: '海軍第153分部',
  orangePort: '橘子鎮港口', orangeStreet: '橘子鎮大街', petShop: '寵物店',
  ...canonLocations,
  ...addedLocations,
}
export const npcs = { keeper: '瑪琪諾', mayor: '村長',
  rika: '莉卡', zoro: '索隆', boodle: '布德鎮長', chouchou: '修修', ...canonNpcs, ...castNpcs, ...traderNpcs }
export const weapons = ['fist', 'kick', 'sword', 'spear', 'staff', 'heavy', 'musket', 'sling', 'bow'] as const
export const attackStyles = ['normal', 'power', 'special', 'advanced', 'flurry'] as const
export type AttackStyle = (typeof attackStyles)[number]
export type Weapon = (typeof weapons)[number]
/** The job aboard (world/professions.ts). */
export const professionIds = ['fighter', 'navigator', 'doctor', 'cook', 'shipwright', 'sniper', 'archaeologist', 'musician'] as const
export type Profession = (typeof professionIds)[number]
const locationIds = Object.keys(locations) as (keyof typeof locations)[]
const npcIds = Object.keys(npcs) as (keyof typeof npcs)[]
export const islandIds = ['wind', 'shells', 'orange', ...canonIslandIds] as const
export type IslandId = (typeof islandIds)[number]
export const sailingPaces = ['steady', 'fast'] as const
export type SailingPace = (typeof sailingPaces)[number]
const text = (length: number) => z.string().trim().min(1).max(length)
const identifier = z.uuid()
/** A talent forest node id, such as 「w.sword.iron」 or 「c.core.3」. */
const talentId = z.string().regex(/^[a-zA-Z0-9.]{1,40}$/)
const stats = z.strictObject({
  STR: z.number().int().min(2).max(4), AGI: z.number().int().min(2).max(4),
  CON: z.number().int().min(2).max(4), PER: z.number().int().min(2).max(4),
  INT: z.number().int().min(2).max(4), WIL: z.number().int().min(2).max(4),
})

export const characterInput = z.strictObject({
  name: text(24),
  race: z.enum(races),
  /** 攻擊方式: the starting weapon, and a bonus whenever the character fights that way. */
  fighting: z.enum(weapons),
  stats,
  /** 職業: the job aboard, which brings the starting skills. */
  profession: z.enum(professionIds),
}).superRefine((value, ctx) => {
  if (Object.values(value.stats).reduce((a, b) => a + b, 0) !== 18)
    ctx.addIssue({ code: 'custom', path: ['stats'], message: '六項屬性合計必須是 18。' })
})
export type CharacterInput = z.infer<typeof characterInput>
export type LocationId = keyof typeof locations
export type NpcId = keyof typeof npcs

export const aiInput = z.strictObject({
  baseUrl: z.url({ protocol: /^https?$/ }).max(500),
  model: text(180),
  apiKey: z.string().trim().max(1024).optional(),
})
export type AiInput = z.infer<typeof aiInput>
export const aiErrorCategories = ['refused', 'notFound', 'auth', 'model', 'timeout', 'empty', 'format', 'interrupted', 'http'] as const
export type AiErrorCategory = (typeof aiErrorCategories)[number]
export type AiStatus = {
  state: 'unconfigured' | 'testing' | 'passed' | 'failed' | 'lost'
  model?: string
  lastSuccessfulTest?: string
  reason?: string
  errorCategory?: AiErrorCategory
}

export const shipModels = ['boat', 'caravel', 'brig', 'adam'] as const
export type ShipModel = (typeof shipModels)[number]
export const shipParts = ['armor', 'sail', 'cannon', 'lookout', 'cabin'] as const
export type ShipPart = (typeof shipParts)[number]
export const freeDifficulties = ['easy', 'normal', 'hard', 'extreme'] as const
/** How the player's words to someone land: thanks or care, praise, an offer of help, an apology, flattery, mockery, insult, a threat. */
export const talkTones = ['kind', 'praise', 'help', 'apology', 'flatter', 'rude', 'insult', 'threat'] as const
/** What a player tries to get out of someone while talking (rules/storyteller.ts): what they know, a better price, a favour. */
export const talkAsks = ['secret', 'discount', 'favor'] as const
export type TalkAsk = (typeof talkAsks)[number]
export type TalkTone = (typeof talkTones)[number]
export const intentSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('move'), to: z.enum(locationIds), talkTo: z.enum(npcIds).optional() }),
  z.strictObject({ kind: z.literal('guide') }),
  z.strictObject({ kind: z.literal('location') }),
  // tone: how the player's words land on the one spoken to (world/regard.ts turns it into a change of heart).
  z.strictObject({ kind: z.literal('talk'), npc: z.enum(npcIds), tone: z.enum(talkTones).optional(), ask: z.enum(talkAsks).optional() }),
  z.strictObject({ kind: z.literal('meal'), dish: z.enum(['bread', 'rice']) }),
  z.strictObject({ kind: z.literal('crew') }),
  // An NPC joins the party (or leaves it). Only the rules core can make this true; a spoken "yes" in the story is not enough.
  z.strictObject({ kind: z.literal('recruit'), npc: z.enum(npcIds) }),
  z.strictObject({ kind: z.literal('dismiss'), npc: z.enum(npcIds) }),
  z.strictObject({ kind: z.literal('handover'), npc: z.enum(npcIds), to: z.string().trim().min(1).max(24) }),
  z.strictObject({ kind: z.literal('sail'), order: z.enum(['buy', 'materials', 'repair', 'vote', 'ready', 'unready', 'depart']), destination: z.enum(islandIds).optional(), pace: z.enum(sailingPaces).optional() }),
  // Orders about the ship herself: her name, a new hull, better parts, the shared hold and safe.
  z.strictObject({
    kind: z.literal('ship'), order: z.enum(['name', 'refit', 'upgrade', 'store', 'take', 'coat']),
    name: z.string().trim().min(1).max(24).optional(), model: z.enum(shipModels).optional(), part: z.enum(shipParts).optional(),
    item: z.string().trim().min(1).max(60).optional(), count: z.number().int().min(1).max(99).optional(),
    money: z.number().int().min(1).max(10_000_000_000).optional(),
  }),
  z.strictObject({ kind: z.literal('islandTask'), step: z.enum(['accept', 'search', 'deliver']) }),
  z.strictObject({ kind: z.literal('check'), method: z.enum(['observe', 'climb', 'search', 'sneak']) }),
  // style: normal 0 STA, power 2, special 3, advanced 5, flurry 7 (spec §7.4). technique names a self-made move.
  z.strictObject({
    kind: z.literal('attack'), target: z.string().trim().min(1).max(24).optional(),
    style: z.enum(attackStyles).optional(), technique: z.string().trim().min(1).max(12).optional(),
  }),
  z.strictObject({ kind: z.literal('negotiate'), target: z.string().trim().min(1).max(24).optional() }),
  z.strictObject({ kind: z.literal('useItem'), item: z.string().trim().min(1).max(24), target: z.string().trim().min(1).max(24).optional() }),
  // Fire one of the ship's cannons in a sea fight.
  z.strictObject({ kind: z.literal('cannon'), target: z.string().trim().min(1).max(24).optional() }),
  z.strictObject({ kind: z.literal('guard') }),
  // Conqueror's haki: once a fight, knocks the weak out cold and makes the rest falter.
  z.strictObject({ kind: z.literal('conqueror') }),
  z.strictObject({ kind: z.literal('flee') }),
  z.strictObject({ kind: z.literal('rest'), sleep: z.boolean() }),
  z.strictObject({ kind: z.literal('aid'), patient: z.string().min(1).max(24) }),
  /** A goods id or name (village.ts goods), or a merchant specialty id or name (world/market.ts). */
  z.strictObject({ kind: z.literal('buy'), item: z.string().trim().min(1).max(30), count: z.number().int().min(1).max(99).optional() }),
  z.strictObject({ kind: z.literal('sell'), item: z.string().trim().min(1).max(40), count: z.number().int().min(1).max(99).optional() }),
  z.strictObject({ kind: z.literal('bounty') }),
  // Reforge the held weapon at a forge; use eats or drinks a carried restorative (傷藥).
  z.strictObject({ kind: z.literal('upgrade') }),
  z.strictObject({ kind: z.literal('use'), item: z.string().trim().min(1).max(24) }),
  z.strictObject({ kind: z.literal('gather') }),
  // Fight the crew that guards this island (needed to sail on), or pick a training fight anywhere on an island.
  z.strictObject({ kind: z.literal('challenge') }),
  z.strictObject({ kind: z.literal('hunt') }),
  // Answer the sea event waiting since landing (1, 2 or 3), or read / take a wanted person off the port's bounty board.
  z.strictObject({ kind: z.literal('seaChoice'), option: z.number().int().min(1).max(3) }),
  z.strictObject({ kind: z.literal('board'), target: z.string().trim().min(1).max(24).optional() }),
  z.strictObject({ kind: z.literal('goal'), goal: z.string().trim().min(1).max(40) }),
  z.strictObject({ kind: z.literal('train') }),
  z.strictObject({ kind: z.literal('war'), side: z.enum(['whitebeard', 'marine', 'none']).optional(), goal: z.string().trim().min(1).max(40).optional() }),
  z.strictObject({ kind: z.literal('wait'), hours: z.number().int().min(1).max(240) }),
  z.strictObject({
    kind: z.literal('give'), to: z.string().trim().min(1).max(24),
    item: z.string().trim().min(1).max(24).optional(), count: z.number().int().min(1).max(99).optional(),
    money: z.number().int().min(1).max(10_000_000_000).optional(),
  }),
  z.strictObject({ kind: z.literal('equip'), weapon: z.enum(weapons) }),
  // Eat (take: true) or let go of a devil fruit dropped by a defeated NPC; buyFruit buys a drifted one at the Sabaody auction.
  z.strictObject({ kind: z.literal('fruit'), take: z.boolean(), fruit: z.string().trim().min(1).max(24).optional() }),
  z.strictObject({ kind: z.literal('buyFruit'), fruit: z.string().trim().min(1).max(24).optional() }),
  // Hand a dropped fruit's decision (eat or let go) to a party member on the same spot.
  z.strictObject({ kind: z.literal('passFruit'), to: z.string().trim().min(1).max(24), fruit: z.string().trim().min(1).max(24).optional() }),
  z.strictObject({ kind: z.literal('social') }),
  z.strictObject({
    kind: z.literal('free'),
    /** Present when the outcome is uncertain: the rules roll D20 + attribute + skill against the difficulty. */
    check: z.strictObject({ attr: z.enum(attributes), skill: z.enum(skills).optional(), difficulty: z.enum(freeDifficulties) }).optional(),
    /** The NPC on the scene the action is aimed at, whose knowledge records the outcome. */
    npc: z.enum(npcIds).optional(),
  }),
  z.strictObject({ kind: z.literal('unsupported') }),
])
export type Intent = z.infer<typeof intentSchema>
export const proposals = ['formCrew', 'ordinary', 'depart', 'sellShip', 'timeskip'] as const
/** Longest portrait as a data URL. It has to fit into one request of a remote player (see bridge in network.ts). */
export const portraitLimit = 14_000
export const messageSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('character'), character: characterInput }),
  z.strictObject({ kind: z.literal('ready'), ready: z.boolean(), agree: z.boolean() }),
  // The host picks how the room plays before the story starts (world/strawhat.ts).
  z.strictObject({ kind: z.literal('mode'), mode: z.enum(['free', 'strawhat']) }),
  z.strictObject({ kind: z.literal('sync'), after: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER) }),
  z.strictObject({ kind: z.literal('history'), before: z.number().int().positive().max(Number.MAX_SAFE_INTEGER) }),
  z.strictObject({ kind: z.literal('act'), id: identifier, version: z.number().int().nonnegative(), text: text(1000) }),
  z.strictObject({ kind: z.literal('cancel'), id: identifier }),
  z.strictObject({ kind: z.literal('chat'), id: identifier, text: text(500) }),
  // Ask for a code that moves this seat to another device.
  z.strictObject({ kind: z.literal('transfer') }),
  // The player's own portrait (null takes it away), and the pictures of the room by revision.
  z.strictObject({ kind: z.literal('portrait'), image: z.string().max(portraitLimit).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/).nullable() }),
  z.strictObject({ kind: z.literal('portraits'), want: z.array(z.string().regex(/^[a-f0-9]{16}$/)).min(1).max(4) }),
  z.strictObject({ kind: z.literal('propose'), type: z.enum(proposals), title: text(60) }),
  z.strictObject({ kind: z.literal('vote'), id: identifier, yes: z.boolean() }),
  z.strictObject({ kind: z.literal('allocate'), attr: z.enum(attributes) }),
  z.strictObject({ kind: z.literal('train'), skill: z.enum([...skills, ...hakiSkills]) }),
  // The talent forest (world/talents.ts): learn a path of nodes in order, give one back, or wipe it all at a port.
  z.strictObject({ kind: z.literal('learnTalents'), ids: z.array(talentId).min(1).max(80) }),
  z.strictObject({ kind: z.literal('refundTalent'), id: talentId }),
  z.strictObject({ kind: z.literal('resetTalents') }),
  // 武器精通: points into (or, negative, back out of) one attack method's mastery.
  z.strictObject({ kind: z.literal('mastery'), weapon: z.enum(weapons), count: z.number().int().min(-50).max(50) }),
  // A self-made move: a name, a cost tier and an optional effect (橫掃 never comes as a flurry). forgetTechnique frees its slot.
  z.strictObject({ kind: z.literal('technique'), name: text(12), style: z.enum(['special', 'advanced', 'flurry']), effect: z.enum(['sweep', 'breach']).optional() }),
  z.strictObject({ kind: z.literal('forgetTechnique'), name: text(12) }),
])
export type Message = z.infer<typeof messageSchema>
/** A device code as typed: eight characters, with or without the dash, in either case. */
export const transferCode = z.string().trim().min(8).max(12).regex(/^[A-Za-z0-9 -]+$/)
export const peerRequest = z.strictObject({
  id: identifier,
  body: z.union([
    z.strictObject({ kind: z.literal('hello'), token: z.string().regex(/^[a-f0-9]{64}$/).optional(), claim: transferCode.optional() }),
    messageSchema,
  ]),
})
export type PeerRequest = z.infer<typeof peerRequest>

export const aiLabels: Record<AiStatus['state'], string> = {
  unconfigured: '未設定', testing: '連線檢查中', passed: '已連線',
  failed: '測試失敗', lost: '遊戲中失聯',
}
export const aiCategoryLabels: Record<AiErrorCategory, string> = {
  refused: '連線被拒', notFound: '找不到端點', auth: '認證失敗', model: '模型不存在或參數無效',
  timeout: '逾時', empty: '空白輸出', format: '格式不符', interrupted: '推論中斷', http: 'HTTP 錯誤',
}
