// The foes of a fight as cards: who they are (a medallion in their side's colour), how hurt they are (an HP bar whose
// lost part drains away after a blow), and what the last round did to them (a number that pops out, gold for a critical
// hit, MISS for a whiff). A boss gets a gold frame and its bounty, and a banner as the fight opens.
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { NpcId } from '../../packages/shared/protocol.ts'
import { tierNames } from '../../packages/world/foes.ts'
import type { Faction } from '../../packages/world/foes.ts'
import type { FoeMark } from './fight-marks.ts'
import { foeFace } from './fight-art.ts'
import './foe-cards.css'

export type FoeView = {
  id: string, name: string, npc?: NpcId, tier: number, faction: Faction, hp: number, maxHp: number
  logia?: boolean, exposed?: number, breached?: number, bounty?: number, down?: boolean, surrendered?: boolean
  /** Defence, for the chance to hit shown on the buttons. */
  def?: number
}
export type RoundMarks = { seq: number, byFoe: Record<string, FoeMark> }

const factionLook: Record<Faction, { label: string, colour: string }> = {
  marine: { label: '海軍', colour: '#2f6ea8' }, government: { label: '世界政府', colour: '#4a5568' }, pirate: { label: '海賊', colour: '#a8452c' },
  bandit: { label: '山賊', colour: '#8a6418' }, tyrant: { label: '霸主', colour: '#6b3fa0' }, beast: { label: '野獸', colour: '#3f7d4a' },
  civilian: { label: '平民', colour: '#6b7d86' },
}

/** A small mark for each side: an anchor, a skull, crossed blades, a shield, a crown, a paw, a person. */
function FactionGlyph({ faction }: { faction: Faction }) {
  const paths: Record<Faction, string> = {
    marine: 'M8 2v12M4 6h8M3 10c1 3 3 4 5 4s4-1 5-4', pirate: 'M4 7a4 4 0 1 1 8 0v2H4zM6 7h.01M10 7h.01M6 12l4 2M10 12l-4 2',
    bandit: 'M3 13L13 3M3 3l10 10M2 12l2 2M12 2l2 2', government: 'M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4z',
    tyrant: 'M2 12l1-7 3 3 2-5 2 5 3-3 1 7z', beast: 'M5 9a2 2 0 1 0 6 0c0-2-1.5-3-3-3s-3 1-3 3zM4 5h.01M7 3h.01M10 3h.01M13 5h.01',
    civilian: 'M8 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3 14c0-3 2-5 5-5s5 2 5 5',
  }
  return <svg className="foe-glyph" viewBox="0 0 16 16" aria-hidden="true"><path d={paths[faction]}/></svg>
}

/** The fight's boss, if any: the strongest named foe of officer strength or more (rules/storyteller.ts bossOf). */
export const bossOf = (foes: FoeView[]) => foes.filter(foe => foe.npc && foe.tier >= 3).sort((a, b) => b.tier - a.tier)[0]

function FoeCard({ foe, boss, mark, seq, target, onPick }: { foe: FoeView, boss: boolean, mark?: FoeMark, seq: number, target?: boolean, onPick?: () => void }) {
  const look = factionLook[foe.faction] ?? factionLook.civilian
  const share = foe.maxHp ? Math.max(0, foe.hp) / foe.maxHp : 0
  // The bar's trail: the HP the foe had before this round, which drains to the new value after a beat.
  const [trail, setTrail] = useState(share)
  useEffect(() => {
    const timer = setTimeout(() => setTrail(share), 450)
    return () => clearTimeout(timer)
  }, [share])
  const out = foe.down || foe.surrendered
  const tone = share > .5 ? 'high' : share > .2 ? 'mid' : 'low'
  // Keyed by the round, so the shake and flash play again on every hit while the HP trail above keeps its state. The
  // number that pops out is keyed by the round too: the two keys are named apart, since siblings sharing a key leave the
  // old body behind and the card fills up with copies of itself.
  const hit = mark && mark.damage > 0 ? seq : 0
  // A standing foe can be picked as the target of the panel's buttons.
  const pick = !out && onPick
  return <li className="foe-card" data-boss={boss || undefined} data-out={out || undefined} data-target={target || undefined} style={{ '--side': look.colour } as CSSProperties}
    onClick={pick ? onPick : undefined} role={pick ? 'button' : undefined} tabIndex={pick ? 0 : undefined} aria-pressed={pick ? !!target : undefined}
    onKeyDown={pick ? event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onPick() } } : undefined}>
    <div className="foe-inner" key={'body-' + hit} data-hit={hit || undefined}>
    <div className="foe-medal" aria-hidden="true"><img src={foeFace(foe.faction)} alt=""/><FactionGlyph faction={foe.faction}/></div>
    <div className="foe-body">
      <div className="foe-line">
        <strong>{foe.name}</strong>
        <small>{look.label}・{tierNames[foe.tier]}</small>
      </div>
      {boss && !!foe.bounty && <small className="foe-bounty">懸賞金 {foe.bounty.toLocaleString('en-US')} 貝里</small>}
      <div className="foe-hp" role="meter" aria-label={foe.name + ' HP'} aria-valuemin={0} aria-valuemax={foe.maxHp} aria-valuenow={foe.hp}>
        <div className="foe-hp-trail" style={{ width: trail * 100 + '%' }}/>
        <div className="foe-hp-fill" data-tone={tone} style={{ width: share * 100 + '%' }}/>
      </div>
      <div className="foe-line">
        <small>{out ? (foe.down ? '倒下' : '收手') : 'HP ' + foe.hp.toLocaleString('en-US') + '／' + foe.maxHp.toLocaleString('en-US')}</small>
        <small className="foe-flags">
          {foe.logia && <em>{foe.exposed ? '現形 ' + foe.exposed : '自然系'}</em>}
          {!!foe.breached && <em>破甲 {foe.breached}</em>}
        </small>
      </div>
    </div>
    </div>
    {mark && <span key={'pop-' + seq} className="foe-pop" data-crit={mark.crit || undefined} data-miss={mark.missed || undefined}>
      {mark.missed ? 'MISS' : (mark.crit ? '爆擊 ' : '') + '−' + mark.damage.toLocaleString('en-US')}</span>}
    {foe.down && <span className="foe-ko" aria-hidden="true">KO</span>}
  </li>
}

/** All the foes, with last round's marks (the page passes them only for rounds played since it opened). */
export function FoeCards({ foes, marks, target, onPick }: { foes: FoeView[], marks?: RoundMarks, /** The foe the buttons aim at, and how to pick another. */ target?: string, onPick?: (name: string) => void }) {
  const boss = bossOf(foes)
  return <ul className="foe-cards" aria-label="對手">
    {foes.map(foe => <FoeCard key={foe.id} foe={foe} boss={foe === boss} mark={marks?.byFoe[foe.name]} seq={marks?.seq ?? 0}
      target={target === foe.name} onPick={onPick && (() => onPick(foe.name))}/>)}
  </ul>
}

/** The boss's name, title and bounty across the top as the fight opens; it goes by itself. */
export function BossBanner({ foes, round, role }: { foes: FoeView[], round: number, role?: (npc: NpcId) => string }) {
  const boss = bossOf(foes)
  // The opening blow already settles round 1 when everyone has moved, so a fresh fight shows up at round 1 or 2.
  const [shown, setShown] = useState(round <= 2 && !!boss)
  useEffect(() => {
    if (!shown) return
    const timer = setTimeout(() => setShown(false), 2800)
    return () => clearTimeout(timer)
  }, [shown])
  if (!shown || !boss) return null
  const look = factionLook[boss.faction] ?? factionLook.civilian
  return <div className="boss-banner" style={{ '--side': look.colour } as CSSProperties} role="status">
    <small>{boss.npc && role ? role(boss.npc) : look.label}</small>
    <strong>{boss.name}</strong>
    {!!boss.bounty && <small>懸賞金 {boss.bounty.toLocaleString('en-US')} 貝里</small>}
  </div>
}
