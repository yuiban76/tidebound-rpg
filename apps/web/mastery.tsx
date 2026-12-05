// 武器精通 (world/mastery.ts): where talent points the forest has no use for go. One attack method at a time: its rank,
// what it adds, the five arts and how far the next one is, and buttons to put points in or take them back.
import { useState } from 'react'
import type { Message, Weapon } from '../../packages/shared/protocol.ts'
import { weapons } from '../../packages/shared/protocol.ts'
import { artStep, fullRanks, masteryArts, masteryDamage, masteryHit, masteryRank } from '../../packages/world/mastery.ts'
import { talentPointsLeft } from '../../packages/world/talents.ts'
import type { Character } from '../../packages/world/village.ts'
import { Card, Pill } from './side.tsx'
import './mastery.css'

const weaponWords: Record<Weapon, string> = { fist: '徒手', kick: '腿技', sword: '刀劍', spear: '長槍', staff: '鐵棍', heavy: '大斧', musket: '火槍', sling: '彈弓', bow: '弓' }

export function MasteryCard({ c, post, locked }: { c: Character, post: (msg: Message) => void, locked: boolean }) {
  const [weapon, setWeapon] = useState<Weapon>(c.weapon)
  const rank = masteryRank(c, weapon)
  const left = talentPointsLeft(c)
  const next = masteryArts[weapon].find(a => a.rank > rank)
  const others = weapons.filter(w => w !== weapon && masteryRank(c, w) > 0)
  const put = (count: number) => post({ kind: 'mastery', weapon, count })
  return <Card title="武器精通" meta={left > 0 ? <Pill tone="gold">可用 {left} 點</Pill> : undefined}>
    <p className="hint">天賦林點不到想要的東西時，把點數投進武器精通：每 1 點 +1 級，沒有上限，點數不會浪費。</p>
    <div className="mastery-head">
      <select value={weapon} onChange={e => setWeapon(e.target.value as Weapon)} aria-label="要精通的攻擊方式">
        {weapons.map(w => <option key={w} value={w}>{weaponWords[w]}{w === c.weapon ? '（目前）' : ''}{masteryRank(c, w) ? '・' + masteryRank(c, w) + ' 級' : ''}</option>)}
      </select>
      <strong>{rank} 級</strong>
      <span>{weaponWords[weapon]}傷害 +{masteryDamage(rank)}%{masteryHit(rank) ? '・命中 +' + masteryHit(rank) : ''}</span>
    </div>
    {next && <div className="mastery-next">
      <small>距離奧義「{next.name}」還有 {next.rank - rank} 級</small>
      <meter min={next.rank - artStep} max={next.rank} value={rank} aria-label={'到「' + next.name + '」的進度'}/>
    </div>}
    <ol className="mastery-arts">{masteryArts[weapon].map(a => <li key={a.name} data-learned={rank >= a.rank || undefined}>
      <strong>{a.name}</strong><small>{a.rank} 級・{a.text}</small>
    </li>)}</ol>
    <div className="button-row">
      <button type="button" disabled={locked || left < 1} onClick={() => put(1)}>投入 1 點</button>
      <button type="button" className="light" disabled={locked || left < 5} onClick={() => put(5)}>投入 5 點</button>
      <button type="button" className="light" disabled={locked || left < 1} onClick={() => put(left)}>全部投入（{left}）</button>
      <button type="button" className="light" disabled={locked || rank < 1} onClick={() => put(-1)}>退回 1 點</button>
    </div>
    <p className="hint">每級傷害 +1%（{fullRanks} 級以後每級 +0.5%），每 {artStep} 級命中 +1；10、20、30、40、50 級各學會一招奧義。退回不用錢，在港口全部重置天賦時也會一起退回。</p>
    {others.length > 0 && <p className="hint">其他精通：{others.map(w => weaponWords[w] + ' ' + masteryRank(c, w) + ' 級').join('、')}。</p>}
  </Card>
}
