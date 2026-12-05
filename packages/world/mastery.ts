// 武器精通: talent points the forest has no good use for go into one attack method, with no ceiling. Each rank adds damage
// with that weapon (and every tenth rank a little to hit); ranks 10, 20, 30, 40 and 50 each teach one of the weapon's arts,
// which change how a fight goes (rules/combat.ts reads them as talent effects). Ranks are spent and given back like nodes.
import type { Weapon } from '../shared/protocol.ts'
import type { Character } from './village.ts'

/** Ranks between two arts, and how many arts each weapon has. */
export const artStep = 10
/** Damage per rank stays whole up to this rank, then halves (and never stops). */
export const fullRanks = 50

/**
 * What each art does (talent effect keys, narrowed to the weapon):
 *  openingCrit – the first blow that lands in a fight is a critical hit;   flurryExtra – a flurry strikes once more;
 *  execute     – this much more damage (%) against a foe at a quarter HP or less;
 *  chain       – felling a foe turns the blade on the next one, once a round;
 *  critSplash  – a critical hit also reaches every other foe for this share (%) of its damage;
 *  pierce, aweOnHit, dodgeFirst, guard – as in the talent forest.
 */
export type Art = { rank: number, name: string, text: string, fx: Record<string, number> }
const art = (rank: number, name: string, text: string, fx: Record<string, number>): Art => ({ rank, name, text, fx })

export const masteryArts: Record<Weapon, Art[]> = {
  sword: [
    art(10, '一閃', '每場戰鬥第一次命中必定爆擊。', { openingCrit: 1 }),
    art(20, '三刀流', '連續攻擊從 2 下變成 3 下。', { flurryExtra: 1 }),
    art(30, '斬鐵閃', '對手 HP 剩四分之一以下時，傷害 +50%。', { execute: 50 }),
    art(40, '獅子歌歌', '打倒一個對手時，立刻對下一個對手再斬一刀（每回合一次）。', { chain: 1 }),
    art(50, '九山八海', '爆擊時，其他對手也受到一半傷害。', { critSplash: 50 }),
  ],
  spear: [
    art(10, '先手突', '每場戰鬥第一次命中必定爆擊。', { openingCrit: 1 }),
    art(20, '連突', '連續攻擊從 2 下變成 3 下。', { flurryExtra: 1 }),
    art(30, '貫穿一擊', '攻擊再無視 4 點護甲。', { pierce: 4 }),
    art(40, '掃槍', '爆擊時，其他對手也受到一半傷害。', { critSplash: 50 }),
    art(50, '龍之心臟', '對手 HP 剩四分之一以下時，傷害 +60%。', { execute: 60 }),
  ],
  staff: [
    art(10, '點穴手', '命中時再多 15% 機率讓對手愣住、這回合無法出手。', { aweOnHit: 15 }),
    art(20, '旋風棍', '連續攻擊從 2 下變成 3 下。', { flurryExtra: 1 }),
    art(30, '守勢', '防守架勢的防禦加成再 +3。', { guard: 3 }),
    art(40, '碎骨', '對手 HP 剩四分之一以下時，傷害 +50%。', { execute: 50 }),
    art(50, '如意棒', '爆擊時，其他對手也受到一半傷害。', { critSplash: 50 }),
  ],
  heavy: [
    art(10, '開山', '每場戰鬥第一次命中必定爆擊。', { openingCrit: 1 }),
    art(20, '斧旋', '爆擊時，其他對手也受到一半傷害。', { critSplash: 50 }),
    art(30, '處刑', '對手 HP 剩四分之一以下時，傷害 +60%。', { execute: 60 }),
    art(40, '破城', '攻擊再無視 5 點護甲。', { pierce: 5 }),
    art(50, '鬼神斬', '打倒一個對手時，立刻對下一個對手再砍一斧（每回合一次）。', { chain: 1 }),
  ],
  fist: [
    art(10, '先發拳', '每場戰鬥第一次命中必定爆擊。', { openingCrit: 1 }),
    art(20, '百裂拳', '連續攻擊從 2 下變成 3 下。', { flurryExtra: 1 }),
    art(30, '寸勁', '攻擊再無視 4 點護甲。', { pierce: 4 }),
    art(40, '震盪拳', '命中時再多 20% 機率讓對手愣住、這回合無法出手。', { aweOnHit: 20 }),
    art(50, '連鎖拳', '打倒一個對手時，立刻對下一個對手再打一拳（每回合一次）。', { chain: 1 }),
  ],
  kick: [
    art(10, '疾風腳', '每場戰鬥第一次命中必定爆擊。', { openingCrit: 1 }),
    art(20, '連環腿', '連續攻擊從 2 下變成 3 下。', { flurryExtra: 1 }),
    art(30, '嵐腳', '爆擊時，其他對手也受到一半傷害。', { critSplash: 50 }),
    art(40, '斷頭踢', '對手 HP 剩四分之一以下時，傷害 +50%。', { execute: 50 }),
    art(50, '月步', '每場戰鬥第一次被打中時，改成打空。', { dodgeFirst: 1 }),
  ],
  musket: [
    art(10, '一發必中', '每場戰鬥第一次命中必定爆擊。', { openingCrit: 1 }),
    art(20, '速射', '連續攻擊從 2 發變成 3 發。', { flurryExtra: 1 }),
    art(30, '穿甲連發', '攻擊再無視 4 點護甲。', { pierce: 4 }),
    art(40, '爆頭', '對手 HP 剩四分之一以下時，傷害 +60%。', { execute: 60 }),
    art(50, '霰彈', '爆擊時，其他對手也受到一半傷害。', { critSplash: 50 }),
  ],
  sling: [
    art(10, '必殺火藥星', '每場戰鬥第一次命中必定爆擊。', { openingCrit: 1 }),
    art(20, '連珠彈', '連續攻擊從 2 發變成 3 發。', { flurryExtra: 1 }),
    art(30, '火藥彈幕', '命中時再多 20% 機率讓對手愣住、這回合無法出手。', { aweOnHit: 20 }),
    art(40, '鉛星', '對手 HP 剩四分之一以下時，傷害 +50%。', { execute: 50 }),
    art(50, '散彈雨', '爆擊時，其他對手也受到一半傷害。', { critSplash: 50 }),
  ],
  bow: [
    art(10, '瞄準', '每場戰鬥第一次命中必定爆擊。', { openingCrit: 1 }),
    art(20, '連射', '連續攻擊從 2 箭變成 3 箭。', { flurryExtra: 1 }),
    art(30, '穿雲箭', '攻擊再無視 4 點護甲。', { pierce: 4 }),
    art(40, '百步穿楊', '對手 HP 剩四分之一以下時，傷害 +60%。', { execute: 60 }),
    art(50, '箭雨', '爆擊時，其他對手也受到一半傷害。', { critSplash: 50 }),
  ],
}

export type Mastery = Partial<Record<Weapon, number>>
export const masteryRank = (c: { mastery?: Mastery }, weapon: Weapon) => c.mastery?.[weapon] ?? 0
/** Talent points spent on every weapon's mastery together. */
export const masteryPoints = (c: { mastery?: Mastery }) => Object.values(c.mastery ?? {}).reduce((sum, rank) => sum + (rank ?? 0), 0)
/** Damage % with the weapon at a rank: one per rank up to fullRanks, half a point per rank after that. */
export const masteryDamage = (rank: number) => Math.min(rank, fullRanks) + Math.floor(Math.max(0, rank - fullRanks) / 2)
/** To hit with the weapon: one for every ten ranks. */
export const masteryHit = (rank: number) => Math.floor(rank / artStep)
/** The arts learned at this rank. */
export const artsAt = (weapon: Weapon, rank: number) => masteryArts[weapon].filter(a => a.rank <= rank)
/** The name of the art behind an effect, for the fight log (「一閃」), or undefined. */
export const artNamed = (c: Pick<Character, 'mastery'>, weapon: Weapon, key: string) =>
  artsAt(weapon, masteryRank(c, weapon)).find(a => a.fx[key])?.name

/** Every effect the character's mastery adds, as talent effects narrowed to each weapon (`dmgPct@sword`, `chain@sword`). */
export function masteryFx(mastery: Mastery | undefined): Record<string, number> {
  const fx: Record<string, number> = {}
  for (const [weapon, rank] of Object.entries(mastery ?? {}) as [Weapon, number][]) {
    if (!rank) continue
    fx['dmgPct@' + weapon] = (fx['dmgPct@' + weapon] ?? 0) + masteryDamage(rank)
    if (masteryHit(rank)) fx['hit@' + weapon] = (fx['hit@' + weapon] ?? 0) + masteryHit(rank)
    for (const a of artsAt(weapon, rank)) for (const [key, value] of Object.entries(a.fx)) fx[key + '@' + weapon] = (fx[key + '@' + weapon] ?? 0) + value
  }
  return fx
}
