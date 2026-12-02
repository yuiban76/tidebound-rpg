// The economy in canon beli: what the guild merchants sell beyond the basics (each island's specialty, armor and
// forged weapons), who buys bounty slips, where the Marines pay bounties, and how reputation changes a price.
// Bounty hunters cash slips in full at a Marine base; pirates (anyone with a bounty of their own) can only sell
// them to an underground broker for a fraction, or live on loot, crew treasure and selling goods.
import type { LocationId, NpcId, Weapon } from '../shared/protocol.ts'
import type { TraderId } from './traders.ts'
import type { Character, World } from './village.ts'
import { tierBonus, tierLevel } from './forge.ts'

export type Special = {
  label: string, price: number
  kind: 'food' | 'heal' | 'armor' | 'weapon' | 'combat' | 'ship'
  /** Food and medicine: STA, and HP before the number scale (medicine adds the user's level too). */
  sta?: number, hp?: number
  /** Armor: defense bonus, and an agility cost for heavy pieces. Only the best piece a character carries counts. */
  def?: number, agi?: number
  /** A forged weapon: the kind, and the forge tier it comes with (see forge.ts). */
  weapon?: Exclude<Weapon, 'fist' | 'kick'>, tier?: number
  /** Combat item effect. */
  effect?: 'blind' | 'escape' | 'burn' | 'salt'
  /** Only sold to people without a bounty (Marine supplies). */
  lawful?: true
  text: string
}

/** A forged weapon a merchant sells: the plain weapon already at this tier. */
const arm = (label: string, price: number, weapon: Exclude<Weapon, 'fist' | 'kick'>, tier: number, about: string): Special =>
  ({ label, price, kind: 'weapon', weapon, tier, text: about + '：每一擊' + tierBonus(tier) + '（需等級 ' + tierLevel[tier] + '）' })

export const specials = {
  meat: { label: '帶骨肉', price: 3_000, kind: 'food', sta: 20, hp: 5, text: '大塊的帶骨烤肉，隨時能吃：STA +20、HP 少量回復' },
  riceBall: { label: '飯糰', price: 800, kind: 'food', sta: 12, hp: 3, text: '鎮上小女孩教的做法，又鹹又甜：STA +12' },
  orange: { label: '貝爾梅爾的橘子', price: 500, kind: 'food', sta: 8, hp: 2, text: '可可亞西村的橘子：STA +8' },
  bento: { label: '海上便當', price: 5_000, kind: 'food', sta: 24, hp: 8, text: '巴拉蒂廚師做的便當，出海也吃得到熱食：STA +24、HP 回復' },
  dinoMeat: { label: '恐龍肉', price: 6_000, kind: 'food', sta: 30, hp: 10, text: '小花園的恐龍肉，一塊能撐很久：STA +30、HP 回復' },
  sakura: { label: '櫻花藥', price: 30_000, kind: 'heal', hp: 25, text: '磁鼓島的醫生調的藥，比傷藥強得多' },
  starPowder: { label: '火藥星', price: 8_000, kind: 'combat', effect: 'blind', text: '戰鬥中丟向一個對手，讓他這回合睜不開眼、無法出手' },
  smokeBomb: { label: '煙霧彈', price: 20_000, kind: 'combat', effect: 'escape', text: '戰鬥中使用，全隊必定脫離戰鬥（海上也甩得掉）' },
  flameDial: { label: '火焰貝', price: 120_000, kind: 'combat', effect: 'burn', text: '空島的貝殼，噴出一道火焰，造成一次大傷害' },
  salt: { label: '鹽', price: 1_000, kind: 'combat', effect: 'salt', text: '塞進殭屍嘴裡，影子就會離開，殭屍當場倒下' },
  leather: { label: '皮甲', price: 200_000, kind: 'armor', def: 1, text: '輕便的皮甲：防禦 +1' },
  cloak: { label: '沙漠斗篷', price: 250_000, kind: 'armor', def: 1, text: '擋得住風沙也擋得住刀：防禦 +1' },
  iron: { label: '鐵甲', price: 800_000, kind: 'armor', def: 3, agi: -1, text: '厚重的鐵甲：防禦 +3，但敏捷 −1（實際防禦 +2，出手和閃躲較慢）' },
  snakeskin: { label: '蛇皮護甲', price: 1_500_000, kind: 'armor', def: 2, text: '九蛇島的蛇皮護甲，又輕又韌：防禦 +2' },
  marineArmor: { label: '海軍制式護甲', price: 1_200_000, kind: 'armor', def: 2, lawful: true, text: '海軍的制式護甲：防禦 +2；軍需商不賣給有懸賞金的人' },
  adamWood: { label: '亞當木', price: 2_000_000, kind: 'ship', text: '傳說中的寶樹木材：在船邊使用，船體一次修滿；三份可以打造亞當木大帆船' },
  steelSword: arm('精鋼武士刀', 200_000, 'sword', 1, '鍛過一次的武士刀'),
  steelSpear: arm('精鋼長槍', 180_000, 'spear', 1, '鍛過一次的長槍'),
  steelMusket: arm('精鋼火槍', 240_000, 'musket', 1, '槍管加厚的火槍'),
  fineSword: arm('百鍊武士刀', 800_000, 'sword', 2, '千錘百鍊的武士刀'),
  fineSpear: arm('百鍊長槍', 750_000, 'spear', 2, '千錘百鍊的長槍'),
  fineMusket: arm('百鍊火槍', 900_000, 'musket', 2, '準星校得很準的火槍'),
  masterSword: arm('名匠武士刀', 3_000_000, 'sword', 3, '名匠打的刀'),
  masterSpear: arm('名匠長槍', 2_800_000, 'spear', 3, '名匠打的十文字槍'),
  masterMusket: arm('名匠火槍', 3_200_000, 'musket', 3, '名匠打的鐵砲'),
  // The Grand Line and the New World: the world's sword grades, rarer and dearer the further the voyage goes.
  wazaSword: arm('業物武士刀', 7_500_000, 'sword', 4, '列名「業物」的刀，劍士之間開始有人認得'),
  wazaSpear: arm('業物長槍', 7_000_000, 'spear', 4, '業物等級的長槍'),
  wazaMusket: arm('精工火槍', 8_000_000, 'musket', 4, '偉大航路槍匠的精工火槍'),
  ryoSword: arm('良業物武士刀', 18_000_000, 'sword', 5, '全世界只有五十把的「良業物」'),
  ryoSpear: arm('良業物長槍', 17_000_000, 'spear', 5, '良業物等級的長槍'),
  ryoMusket: arm('特製火槍', 19_000_000, 'musket', 5, '為狙擊手量身打造的特製火槍'),
  oSword: arm('大業物武士刀', 45_000_000, 'sword', 6, '二十一把最上大業物之下、五十把「大業物」之一'),
  oSpear: arm('大業物長槍', 42_000_000, 'spear', 6, '大業物等級的長槍'),
  oMusket: arm('傳世火槍', 48_000_000, 'musket', 6, '代代相傳的名槍'),
  saijoSword: arm('最上大業物武士刀', 120_000_000, 'sword', 7, '和之國的刀匠傾盡一生打的刀，世上最高的等級'),
  saijoSpear: arm('最上大業物長槍', 110_000_000, 'spear', 7, '和之國的最上大業物十文字槍'),
  saijoMusket: arm('神匠火槍', 125_000_000, 'musket', 7, '和之國鐵砲匠的傳世之作'),
  // The New World.
  seaKingSteak: { label: '海王類肉排', price: 8_000, kind: 'food', sta: 36, hp: 12, text: '魚人島的名菜，一大塊就飽：STA +36、HP 回復' },
  totoCake: { label: '托特蘭蛋糕', price: 10_000, kind: 'food', sta: 40, hp: 15, text: '萬國的蛋糕，甜得發膩：STA +40、HP 回復' },
  minkHerb: { label: '毛皮族草藥', price: 60_000, kind: 'heal', hp: 40, text: '佐烏的草藥，連毒氣的傷也治得好，比櫻花藥更強' },
  colosseumArmor: { label: '鬥士鎧甲', price: 3_000_000, kind: 'armor', def: 3, text: '科羅西姆鬥士穿的鎧甲，重量剛好：防禦 +3' },
  laserGun: { label: '試作光束槍', price: 300_000, kind: 'combat', effect: 'burn', text: '蛋頭島的試作品，射出一道光束，造成一次大傷害' },
} as const satisfies Record<string, Special>
export type SpecialId = keyof typeof specials

const steel: SpecialId[] = ['steelSword', 'steelSpear', 'steelMusket']
const fine: SpecialId[] = ['fineSword', 'fineSpear', 'fineMusket']
const master: SpecialId[] = ['masterSword', 'masterSpear', 'masterMusket']
const waza: SpecialId[] = ['wazaSword', 'wazaSpear', 'wazaMusket']
const ryo: SpecialId[] = ['ryoSword', 'ryoSpear', 'ryoMusket']
const great: SpecialId[] = ['oSword', 'oSpear', 'oMusket']
const supreme: SpecialId[] = ['saijoSword', 'saijoSpear', 'saijoMusket']
/** Each merchant's specialties, on top of the standard wares every merchant carries. Later islands sell better arms. */
export const traderSpecials: Record<TraderId, SpecialId[]> = {
  traderWind: ['meat'], traderShells: ['riceBall'], traderOrange: ['leather'], traderSyrup: ['starPowder'],
  traderBaratie: ['bento'], traderCocoyasi: ['orange'], traderLogue: [...steel, ...fine, 'leather'], traderTwin: ['smokeBomb'],
  traderWhisky: [...fine, ...master], traderGarden: ['dinoMeat'], traderDrum: ['sakura'], traderAlabasta: ['cloak'],
  traderJaya: ['smokeBomb', 'starPowder'], traderSkypiea: ['flameDial'], traderWater7: ['adamWood', 'iron', ...master],
  traderEnies: ['iron'], traderThriller: ['salt'], traderSabaody: [...waza, 'smokeBomb'], traderAmazon: ['snakeskin'],
  traderImpel: ['smokeBomb', 'sakura'], traderMarineford: ['marineArmor', ...waza],
  traderFishman: ['seaKingSteak', 'sakura', ...ryo], traderPunk: ['smokeBomb', 'sakura'], traderDressrosa: ['colosseumArmor', ...ryo, ...great],
  traderZou: ['minkHerb'], traderCake: ['totoCake'], traderWano: [...great, ...supreme], traderEgghead: ['laserGun', 'minkHerb'],
}

/** Underground brokers buy bounty slips for a share of the bounty: less in the orderly East Blue, more further out. */
export const brokers: Partial<Record<NpcId, number>> = {
  traderOrange: .25, traderLogue: .25, traderWhisky: .3, traderJaya: .3, zambai: .3, disco: .35, traderImpel: .35,
}
/** Where the Marines pay bounties in full (only to people who are not wanted themselves). */
export const marineOffices: LocationId[] = ['marineBase', 'marine16', 'logueBase', 'hqFortress']

/** Bounty slips are inventory items whose name carries the target and the amount. */
export const slipName = (target: string, bounty: number) => '賞金單：' + target + '（' + bounty.toLocaleString('en-US') + ' 貝里）'
export const slipValue = (item: string) => item.startsWith('賞金單：') ? Number(/（([\d,]+) 貝里）$/.exec(item)?.[1].replaceAll(',', '') ?? 0) : 0
export const slipsOf = (c: Pick<Character, 'inventory'>) => Object.keys(c.inventory).filter(item => slipValue(item) > 0)

/** What a piece adds to defense once its agility cost (which lowers defense too) is paid. */
const protection = (item: Special) => (item.def ?? 0) + (item.agi ?? 0)
/** The armor a character carries that protects best; of two equals, the lighter one (armor is not equipped: carrying it is enough). */
export function armorOf(c: Pick<Character, 'inventory'>): Special | undefined {
  return (Object.values(specials) as Special[]).filter(item => item.kind === 'armor' && c.inventory[item.label])
    .sort((a, b) => protection(b) - protection(a) || (b.agi ?? 0) - (a.agi ?? 0))[0]
}

export const specialByLabel = (label: string) =>
  (Object.keys(specials) as SpecialId[]).find(id => specials[id].label === label)

/**
 * What a merchant charges this character: 10% off on an island that likes the party, 20% more where they bullied
 * people, and the Impel Down guard takes a cut from everyone.
 */
export function priceFor(world: Pick<World, 'renown'>, island: string, seller: NpcId | undefined, base: number) {
  const rep = world.renown?.islandRep[island as keyof NonNullable<World['renown']>['islandRep']] ?? 0
  const factor = (rep >= 20 ? .9 : rep < 0 ? 1.2 : 1) * (seller === 'traderImpel' ? 1.3 : 1)
  return Math.round(base * factor / 100) * 100 || base
}
/** Merchants buy goods back for half of the list price. */
export const resale = (price: number) => Math.floor(price / 2)

/** One-time crew treasure found when the captain is beaten (who gets there first takes it). */
export const crewTreasure: Record<string, { amount: number, text: string }> = {
  buggy: { amount: 5_000_000, text: '巴其搶來的寶藏' },
  krieg: { amount: 10_000_000, text: '克利克艦隊剩下的財寶' },
  arlong: { amount: 100_000_000, text: '惡龍樂園金庫裡的一億貝里' },
  wapol: { amount: 20_000_000, text: '瓦波爾帶走的王國財寶' },
  bellamy: { amount: 5_000_000, text: '貝拉米從莫克鎮收來的錢' },
  baroque: { amount: 50_000_000, text: '克洛克達爾賭場地下的金庫' },
  enel: { amount: 200_000_000, text: '黃金鄉香朵拉的黃金' },
  moria: { amount: 30_000_000, text: '摩利亞船上堆積的財寶' },
}
