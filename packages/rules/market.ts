// Buying, selling, cashing bounty slips and using supplies (data in world/market.ts).
import { addDeed, regardPrice } from '../world/regard.ts'
import { locations, npcs } from '../shared/protocol.ts'
import type { NpcId } from '../shared/protocol.ts'
import { forgedLabel, tierBonus, tierLevel, weaponLabel } from '../world/forge.ts'
import { brokers, marineOffices, priceFor, resale, slipValue, slipsOf, specialByLabel, specials, traderSpecials } from '../world/market.ts'
import type { Special, SpecialId } from '../world/market.ts'
import { scale } from '../world/scale.ts'
import { islandAt, islands } from '../world/sea.ts'
import { shipName } from '../world/ships.ts'
import { isTrader, traders, traderWares } from '../world/traders.ts'
import { discountOf } from './storyteller.ts'
import type { TraderId } from '../world/traders.ts'
import { goods, itemFor, npcsAt, shops, weaponItems, weaponNames } from '../world/village.ts'
import type { Character, Good, Member, World } from '../world/village.ts'
import { isDown } from './combat.ts'
import { maxHP, maxSTA } from './engine.ts'
import { fxOf, pct } from '../world/talents.ts'

const reject = (text: string) => ({ text, rejected: true as const })
const beli = (n: number) => n.toLocaleString('en-US') + ' 貝里'

const goodByName = (name: string) => (Object.keys(goods) as Good[]).find(id => id === name || goods[id].label === name)
const specialByName = (name: string) => (Object.keys(specials) as SpecialId[]).find(id => id === name) ?? specialByLabel(name)
/** The merchant standing on this spot, if any (a knocked-out one is not selling). */
const traderHere = (world: World, c: Character) => npcsAt(world, c.place).find(npc => isTrader(npc) && !isDown(world, npc)) as TraderId | undefined
/** Who sells a specialty, for the "where can I get it" answer. */
const sellersOf = (id: SpecialId) => (Object.keys(traderSpecials) as TraderId[]).filter(trader => traderSpecials[trader].includes(id))
  .map(trader => islands[traders[trader].island].name).join('、')

/** The Marines' supplier will not trade with wanted people. */
function refuses(trader: TraderId | undefined, c: Character, lawful?: boolean) {
  if ((trader === 'traderMarineford' || lawful) && c.bounty > 0)
    return '軍需商看了看你的懸賞單，說海軍的東西不賣給通緝犯。'
}

/** At most this many of one thing in a single purchase. */
export const bulkLimit = 99

/**
 * Buys `count` of one ware (one by default). The shop's stock caps it: what is left is sold and the text says so.
 * Money never stretches: when the whole lot costs more than the character has, nothing is bought and the text says how
 * many they can afford. Weapons, armor and forged pieces come one at a time.
 */
export function buyWare(world: World, actor: Member, name: string, count = 1) {
  const c = actor.character!
  const wanted = Math.max(1, Math.min(bulkLimit, Math.floor(count) || 1))
  /** "繃帶" for one, "繃帶 ×5" for a lot. */
  const lot = (label: string, n: number) => n > 1 ? label + ' ×' + n : label
  /** Why a lot of n at this unit price cannot be paid for, or undefined. */
  const short = (label: string, unit: number, n: number) => c.money >= unit * n ? undefined
    : lot(label, n) + '要 ' + beli(unit * n) + '，你只有 ' + beli(c.money) + (c.money >= unit ? '，最多買得起 ' + Math.floor(c.money / unit) + ' 個。' : '。')
  const trader = traderHere(world, c)
  const island = islandAt(c.place)
  const good = goodByName(name)
  if (good) {
    const item = goods[good]
    const fromTrader = trader && (traderWares as readonly string[]).includes(good) ? trader : undefined
    if (c.place !== item.shop && !fromTrader) return reject(item.label + '在' + locations[item.shop] + '的' + shops[item.shop] + '販售' +
      ((traderWares as readonly string[]).includes(good) ? '，各島港口的潮行商會行商也有賣' : '') + '。')
    const refused = fromTrader && refuses(fromTrader, c)
    if (refused) return reject(refused)
    const weapon = (Object.keys(weaponItems) as (keyof typeof weaponItems)[]).find(id => weaponItems[id] === item.label)
    let n = weapon ? 1 : wanted
    let soldOut = ''
    if (!fromTrader) {
      world.stock[good] ??= item.initial
      if (!world.stock[good]) return reject(item.label + '已售完。')
      if (world.stock[good] < n) { soldOut = '店裡只剩 ' + world.stock[good] + ' 個，全部買下了。'; n = world.stock[good] }
    }
    const feeling = fromTrader ? regardPrice(world, fromTrader) : 1
    if (feeling === 'refuse') return reject(npcs[fromTrader!] + '冷冷地看著你們：「我不做你們的生意。」')
    // A merchant talked into a deal today takes that much off (rules/storyteller.ts).
    const price = Math.round(priceFor(world, island, fromTrader, item.price) * pct(fxOf(c, 'shopPct') - discountOf(world, fromTrader)) * feeling)
    const broke = short(item.label, price, n)
    if (broke) return reject(broke)
    if (!fromTrader) world.stock[good] -= n
    c.money -= price * n
    c.inventory[item.label] = (c.inventory[item.label] ?? 0) + n
    let note = weapon && wanted > 1 ? '武器一次只買一把。' : ''
    if (weapon && c.weapon === 'fist') { c.weapon = weapon; note += '你改用' + item.label + '。' }
    else if (weapon && c.weapon !== weapon) note += '可輸入「改用' + item.label + '」換武器。'
    return { text: (fromTrader ? npcs[fromTrader] + '把' + lot(item.label, n) + '交給你。' : '') + soldOut + '購入' + lot(item.label, n) + '，支出 ' + beli(price * n) +
      (n > 1 ? '（每個 ' + beli(price) + '）' : '') + '。' + note, minutes: 3 }
  }
  const id = specialByName(name)
  if (!id) return reject('沒有叫「' + name + '」的商品。')
  const ware: Special = specials[id]
  if (!trader || !traderSpecials[trader].includes(id)) return reject(ware.label + '是特產，只有' + sellersOf(id) + '的行商有賣。')
  const refused = refuses(trader, c, ware.lawful)
  if (refused) return reject(refused)
  if (ware.kind === 'weapon' && c.level < tierLevel[ware.tier!]) return reject(ware.label + '要等級 ' + tierLevel[ware.tier!] + ' 才駕馭得了，你目前是 ' + c.level + '。')
  // Tiers live on the kind of weapon, so a piece no better than the one already forged would be money thrown away.
  const owned = ware.kind === 'weapon' ? c.gear?.[ware.weapon!] ?? 0 : 0
  if (ware.kind === 'weapon' && owned >= ware.tier!)
    return reject('你的' + weaponNames[ware.weapon!].replace(/^普通/, '') + '已經是「' + forgedLabel(ware.weapon!, owned, weaponNames[ware.weapon!]) + '」（' + tierBonus(owned) + '），' + ware.label + '沒有比較好，不用花這個錢。')
  const feeling = regardPrice(world, trader)
  if (feeling === 'refuse') return reject(npcs[trader] + '冷冷地看著你們：「我不做你們的生意。」')
  const price = Math.round(priceFor(world, island, trader, ware.price) * pct(fxOf(c, 'shopPct') - discountOf(world, trader)) * feeling)
  // Food, medicine and supplies come in lots; a weapon or a set of armor is one piece.
  const n = ware.kind === 'weapon' || ware.kind === 'armor' ? 1 : wanted
  const broke = short(ware.label, price, n)
  if (broke) return reject(broke)
  c.money -= price * n
  let note = n < wanted ? (ware.kind === 'weapon' ? '武器' : '防具') + '一次只買一件。' : ''
  if (ware.kind === 'weapon') {
    // A forged weapon: the plain weapon item plus its forge tier (forge.ts keeps tiers per weapon kind).
    const base = weaponItems[ware.weapon!]
    c.inventory[base] = (c.inventory[base] ?? 0) + 1
    ;(c.gear ??= {})[ware.weapon!] = Math.max(c.gear[ware.weapon!] ?? 0, ware.tier!)
    if (c.weapon === 'fist' || c.weapon === ware.weapon) { c.weapon = ware.weapon!; note = '你握上' + weaponLabel(c, weaponNames[c.weapon]) + '。' + (owned ? '（原本的「' + forgedLabel(ware.weapon!, owned, base) + '」只有' + tierBonus(owned) + '）' : '') }
    else note = '可輸入「改用' + base + '」換上它。'
  } else c.inventory[ware.label] = (c.inventory[ware.label] ?? 0) + n
  addDeed(world, trader, c.name + '常來光顧', 2, 'customer', 12)
  return { text: npcs[trader] + '把' + lot(ware.label, n) + '交給你。購入' + lot(ware.label, n) + '，支出 ' + beli(price * n) + (n > 1 ? '（每個 ' + beli(price) + '）' : '') + '。' +
    ware.text + '。' + note, minutes: 3 }
}

/** Merchants buy goods and specialties back for half the list price. Bounty slips go to the Marines or a broker instead. */
export function sellWare(world: World, actor: Member, name: string, count = 1) {
  const c = actor.character!
  const trader = traderHere(world, c)
  if (!trader) return reject('這裡沒有收購東西的人。各島港口的潮行商會行商都會用半價收購。')
  if (name.includes('賞金單')) return reject('賞金單要到海軍基地兌換，或找地下掮客：輸入「兌換賞金單」。')
  const item = Object.keys(c.inventory).find(key => key === name) ?? Object.keys(c.inventory).find(key => key.includes(name) || name.includes(key))
  if (!item) return reject('你的背包裡沒有「' + name + '」。')
  const good = goodByName(item)
  const special = specialByLabel(item)
  const price = good ? goods[good].price : special ? specials[special].price : 0
  if (!price) return reject(npcs[trader] + '搖搖頭：「' + item + '我不收。」')
  if (c.inventory[item] < count) return reject('你只有 ' + c.inventory[item] + ' 個' + item + '。')
  c.inventory[item] -= count
  if (!c.inventory[item]) delete c.inventory[item]
  let note = ''
  if (itemFor(c.weapon) === item && !c.inventory[item]) {
    c.weapon = 'fist'
    note = '你改為徒手。'
  }
  const paid = Math.round(resale(price) * count * pct(fxOf(c, 'sellPct')))
  c.money += paid
  return { text: npcs[trader] + '收下' + item + (count > 1 ? ' × ' + count : '') + '，付給你 ' + beli(paid) + '。' + note, minutes: 3 }
}

/** Bounty slips: the Marines pay in full to anyone without a bounty; an underground broker pays a share to anyone. */
export function cashSlips(world: World, actor: Member) {
  const c = actor.character!
  const slips = slipsOf(c)
  if (!slips.length) return reject('你身上沒有賞金單。打倒有懸賞金的海賊或惡徒時，最後出手的人會拿到。')
  const total = Math.round(slips.reduce((sum, slip) => sum + slipValue(slip) * c.inventory[slip], 0) * pct(fxOf(c, 'slipPct')))
  const clear = () => { for (const slip of slips) delete c.inventory[slip] }
  if (marineOffices.includes(c.place)) {
    if (c.bounty > 0) return reject('海軍看了看你的臉，又看了看牆上的懸賞單……他們不會付錢給通緝犯。有懸賞金的人只能找地下掮客換錢。')
    clear()
    c.money += total
    return { text: '海軍核對了賞金單，付給你 ' + beli(total) + '。', minutes: 20, announce: true }
  }
  const broker = npcsAt(world, c.place).find(npc => brokers[npc] && !isDown(world, npc)) as NpcId | undefined
  if (broker) {
    const paid = Math.floor(total * brokers[broker]!)
    clear()
    c.money += paid
    return { text: npcs[broker] + '把賞金單收進懷裡，用 ' + Math.round(brokers[broker]! * 100) + '% 的價格付給你 ' + beli(paid) + '，什麼也沒多問。', minutes: 15 }
  }
  return reject('這裡兌換不了賞金單。海軍基地（' + marineOffices.map(place => locations[place]).join('、') + '）付全額；' +
    '地下掮客（' + (Object.keys(brokers) as NpcId[]).map(npc => npcs[npc]).join('、') + '）用兩成五到三成五的價格收購。')
}

/** Food, medicine and Adam wood out of combat. Returns undefined when the item is not one of these. */
export function useSupply(world: World, c: Character, name: string) {
  const id = specialByName(name)
  if (!id) return undefined
  const ware: Special = specials[id]
  if (!['food', 'heal', 'ship'].includes(ware.kind)) return undefined
  if (!c.inventory[ware.label]) return reject('你的背包裡沒有' + ware.label + '。')
  if (ware.kind === 'ship') {
    if (!world.ship) return reject('你們還沒有船。')
    if (c.place !== world.ship.port) return reject('要在停船的' + locations[world.ship.port] + '才能用亞當木修船。')
    if (world.ship.hull >= 100) return reject('船體已是 100／100。')
    world.ship.hull = 100
    if (!--c.inventory[ware.label]) delete c.inventory[ware.label]
    return { text: '工匠們用亞當木把' + shipName(world.ship) + '修得比新的還結實，船體 100／100。', minutes: 60, announce: true }
  }
  if (c.hp >= maxHP(c) && c.sta >= maxSTA(c)) return reject('你現在沒有需要恢復的地方。')
  // Talents: a packed lunch once a day, a cook who wastes nothing, a big appetite, a healer who doubles what medicine does.
  const day = Math.floor(world.minute / 1440)
  const bento = ware.kind === 'food' && fxOf(c, 'bento') > 0 && c.bentoDay !== day
  const saved = ware.kind === 'food' && !bento && chance(world, c, fxOf(c, 'foodSave'))
  if (bento) c.bentoDay = day
  if (!bento && !saved && !--c.inventory[ware.label]) delete c.inventory[ware.label]
  // Food fills a bigger body more (+10% a level), so a meal still matters at level 80.
  const boost = ware.kind === 'food' ? (fxOf(c, 'foodX2') ? 2 : 1) * (1 + c.level / 10) : pct(fxOf(c, 'potionPct'))
  const hp = Math.round(((ware.hp ?? 0) + (ware.kind === 'heal' ? c.level : 0)) * boost) * scale
  if (c.hp > 0) c.hp = Math.min(maxHP(c), c.hp + hp)
  c.sta = Math.min(maxSTA(c), c.sta + Math.round((ware.sta ?? 0) * boost))
  return { text: (ware.kind === 'food' ? '你吃了' : '你用了') + ware.label + (bento ? '（今天的便當，不消耗）' : saved ? '（一點也沒浪費，沒有消耗）' : '') +
    '，目前 HP ' + c.hp + '、STA ' + c.sta + '。', minutes: ware.kind === 'food' ? 10 : 2 }
}

/** A fixed-chance event that depends only on the moment and the person, so replays and tests agree. */
function chance(world: World, c: Character, percent: number) {
  if (percent <= 0) return false
  let seed = world.minute + 17
  for (const char of c.name + Object.keys(c.inventory).length) seed = (seed * 31 + char.codePointAt(0)!) >>> 0
  return seed % 100 < percent
}
