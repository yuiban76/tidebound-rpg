import { npcs } from '../../packages/shared/protocol.ts'
import { brokers, marineOffices, priceFor, slipValue, slipsOf, specials, traderSpecials } from '../../packages/world/market.ts'
import { beli } from '../../packages/world/scale.ts'
import { forgedLabel, tierBonus } from '../../packages/world/forge.ts'
import { weaponNames } from '../../packages/world/village.ts'
import { islandAt } from '../../packages/world/sea.ts'
import { isTrader, traderWares } from '../../packages/world/traders.ts'
import { goods, npcsAt, shops } from '../../packages/world/village.ts'
import type { Good } from '../../packages/world/village.ts'
import { Card, Fold, meIn, Row, Rows } from './side.tsx'
import type { PanelProps } from './side.tsx'
import './market.css'

/** The shop and the merchant on this spot with every ware and price, and where bounty slips in the bag can be cashed here. */
export function MarketPanel({ world, player, suggest }: PanelProps) {
  const character = meIn(world, player)
  const here = npcsAt(world, character.place).filter(npc => (world.npcDown?.[npc] ?? 0) <= world.minute)
  const trader = here.find(isTrader)
  const broker = here.find(npc => brokers[npc])
  const slips = slipsOf(character)
  const value = slips.reduce((sum, slip) => sum + slipValue(slip) * character.inventory[slip], 0)
  const office = marineOffices.includes(character.place)
  const wanted = office && character.bounty > 0
  const island = islandAt(character.place)
  const price = (base: number) => priceFor(world, island, trader, base)
  const stocked = (Object.keys(goods) as Good[]).filter(id => goods[id].shop === character.place)
  /** Lots offered beside the single price: 5 and 10, or all that is left when the shop has fewer. */
  const lots = (left?: number) => left === undefined ? [5, 10] : left > 1 ? [...[5, 10].filter(n => n < left), left] : []
  const ware = (label: string, cost: number, note?: string, left?: number, bulk = false, useless = false) => <Row key={label} title={label} note={note}>
    <button type="button" className="light price" data-poor={character.money < cost || undefined} disabled={left === 0 || useless}
      aria-label={'買' + label + '，' + beli(cost)} onClick={() => suggest('買' + label)}>{left === 0 ? '賣完了' : useless ? '用不到' : beli(cost)}</button>
    {bulk && lots(left).length > 0 && <span className="lots">{lots(left).map(n => <button key={n} type="button" className="light slim lot"
      data-poor={character.money < cost * n || undefined} title={'共 ' + beli(cost * n)} aria-label={'買 ' + n + ' 個' + label + '，共 ' + beli(cost * n)}
      onClick={() => suggest('買' + n + '個' + label)}>{n === left ? '全買 ×' + n : '×' + n}</button>)}</span>}</Row>
  /** Supplies come in lots; weapons, armor and gear one at a time. */
  const consumable = new Set<string>(['bandage', 'bullets', 'tonic', 'waterskin'])
  return <>
    {slips.length > 0 && (office || broker) && <Card title="賞金單" meta={slips.length + ' 張'} tone="gold">
      <p>共 {beli(value)}。{wanted ? '海軍不付錢給有懸賞金的人。' : office ? '這裡的海軍付全額。'
        : npcs[broker!] + '用 ' + Math.round(brokers[broker!]! * 100) + '% 收購。'}</p>
      {!wanted && <button type="button" onClick={() => suggest('兌換賞金單')}>兌換賞金單</button>}
    </Card>}
    {stocked.length > 0 && <Fold id="shop" title={shops[character.place]} meta={stocked.length + ' 項商品'}>
      <Rows>{stocked.map(id => ware(goods[id].label, goods[id].price, '剩 ' + world.stock[id], world.stock[id], consumable.has(id)))}</Rows>
    </Fold>}
    {trader && <Fold id="trader" title={npcs[trader] + '的貨'} meta={traderWares.length + traderSpecials[trader].length + ' 項商品'}>
      <h4>這裡的特產</h4>
      <Rows>{traderSpecials[trader].map(id => {
        const item = specials[id]
        // A forged weapon is compared with the one of that kind already forged: tiers stay with the kind of weapon.
        const owned = item.kind === 'weapon' ? character.gear?.[item.weapon!] ?? 0 : 0
        const useless = item.kind === 'weapon' && owned >= item.tier!
        const note = item.kind !== 'weapon' ? item.text : useless ? '你的已經是「' + forgedLabel(item.weapon!, owned, weaponNames[item.weapon!]) + '」（' + tierBonus(owned) + '），這把沒有比較好'
          : item.text + (owned ? '；你現在的「' + forgedLabel(item.weapon!, owned, weaponNames[item.weapon!]) + '」是' + tierBonus(owned) : '')
        return ware(item.label, price(item.price), note, undefined, item.kind !== 'weapon' && item.kind !== 'armor', useless)
      })}</Rows>
      <h4>常備貨</h4>
      <Rows>{traderWares.map(id => ware(goods[id].label, price(goods[id].price), undefined, undefined, consumable.has(id)))}</Rows>
      <p className="hint">補給品可以一次買很多，例如輸入「買 20 發火槍彈藥」。行商用半價收購，例如輸入「賣掉普通長槍」。</p>
    </Fold>}
  </>
}
