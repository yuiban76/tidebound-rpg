import type { LocationId, Weapon } from '../shared/protocol.ts'
import { tierHit, tierPct } from './growth.ts'
import type { Character } from './village.ts'

export { tierHit, tierPct }

/**
 * Shops with an anvil, and the highest tier their smiths can make. The East Blue's blacksmiths stop at 名匠; Franky's
 * workshop in Water 7 reaches 良業物; only the swordsmith of Wano's Kuri makes the 最上大業物.
 */
export const forges: Partial<Record<LocationId, { name: string, top: number }>> = {
  square: { name: '風車村鐵匠鋪', top: 3 }, goa: { name: '城下町武器鋪', top: 3 }, logueShop: { name: '一本松武器店', top: 3 },
  frankyHouse: { name: '佛朗基之家的工坊', top: 5 }, kuri: { name: '九里的刀匠工坊', top: 7 },
}
export const forgeNames = Object.entries(forges).map(([, forge]) => forge!.name)
/** Where a grade beyond what this smith can make is made: 「要到七水之都的佛朗基之家或和之國九里的刀匠工坊」. */
export const madeBeyond = (top: number) => top < 5 ? '要到七水之都的佛朗基之家或和之國九里的刀匠工坊' : '只有和之國九里的刀匠打得出來'
export const maxTier = 7
/** Money, and the character level needed, for each step (index = the tier being made). */
export const tierCost = [0, 100_000, 500_000, 2_000_000, 5_000_000, 12_000_000, 30_000_000, 80_000_000] as const
export const tierLevel = [0, 2, 6, 12, 24, 36, 55, 78] as const

/** Grades by kind of weapon: blades take the sword grades of the world, guns and staves a smith's words, fists and legs their own gear. */
const blades = ['', '精鋼', '百鍊', '名匠', '業物', '良業物', '大業物', '最上大業物'] as const
const others = ['', '精鋼', '百鍊', '名匠', '精工', '特製', '傳世', '神匠'] as const
const fists = ['徒手', '鐵護手', '精鋼拳套', '名匠拳套', '鬼鐵拳套', '黑鋼拳套', '龍紋拳套', '金剛拳套'] as const
const legs = ['腿技', '鐵靴', '精鋼戰靴', '名匠戰靴', '鬼鐵戰靴', '黑鋼戰靴', '龍紋戰靴', '金剛戰靴'] as const
const bladed = new Set<Weapon>(['sword', 'spear', 'heavy'])

export const tierOf = (c: Pick<Character, 'weapon' | 'gear'>) => c.gear?.[c.weapon] ?? 0
/** A weapon of this kind forged to this tier: 「大業物武士刀」, 「名匠拳套」. `base` is the plain item, 「普通武士刀」. */
export function forgedLabel(weapon: Weapon, tier: number, base: string) {
  if (weapon === 'fist') return fists[tier]
  if (weapon === 'kick') return legs[tier]
  return tier ? (bladed.has(weapon) ? blades : others)[tier] + base.replace(/^普通/, '') : base
}
/** The weapon as the player sees it, with its forge tier. */
export const weaponLabel = (c: Pick<Character, 'weapon' | 'gear'>, base: string) => forgedLabel(c.weapon, tierOf(c), base)
/** 「命中 +3、傷害 +30%」 for a tier, as the screen shows it. */
export const tierBonus = (tier: number) => '命中 +' + tierHit(tier) + '、傷害 +' + tierPct(tier) + '%'
/** The colour a blow of this tier glows with: steel, gold, then the hues of ever finer blades. */
export const tierColours = ['#ffffff', '#e6eef5', '#cfe3f2', '#ffd65a', '#8fd8ff', '#ff6a5a', '#c58bff', '#ffe9a0'] as const
