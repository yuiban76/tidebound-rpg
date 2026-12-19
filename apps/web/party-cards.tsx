// Our side of a fight, above the foe cards: each player in it, the companions at their side and Luffy's crew, with HP and STA, and
// whether they have picked this round's action yet (everyone acts at once when all have).
import type { CSSProperties } from 'react'
import { MemberAvatar } from './portrait.tsx'
import './party-cards.css'

export type Ally = {
  id: string, name: string, hp: number, max: number, sta?: number, staMax?: number
  /** Picked this round's action. Companions follow the players and have nothing to pick. */
  locked?: boolean, you?: boolean, companion?: boolean
  /** One of Luffy's crew, and whether they are in the line this round (「上場」) or waiting their turn (「待命」). */
  crew?: boolean, state?: string
}

export function PartyCards({ allies }: { allies: Ally[] }) {
  if (!allies.length) return null
  return <ul className="party-cards" aria-label="我方">
    {allies.map(ally => {
      const share = ally.max ? Math.min(1, Math.max(0, ally.hp) / ally.max) : 0
      const tone = share > .5 ? 'high' : share > .2 ? 'mid' : 'low'
      return <li key={ally.id} className="party-card" data-you={ally.you || undefined} data-crew={ally.crew || undefined} data-down={ally.hp <= 0 || undefined}>
        {ally.companion ? <span className="party-medal" aria-hidden="true">{ally.name.slice(0, 1)}</span> : <MemberAvatar id={ally.id} name={ally.name} size="tiny"/>}
        <div className="party-body">
          <div className="party-line">
            <strong>{ally.name}{ally.you && <small>（你）</small>}</strong>
            {!ally.companion && <span className="party-state" data-locked={ally.locked || undefined}>{ally.hp <= 0 ? '倒下' : ally.locked ? '已出招 ✓' : '思考中…'}</span>}
            {ally.companion && <span className="party-state">{ally.hp <= 0 ? '倒下' : ally.state ?? '夥伴'}</span>}
          </div>
          <div className="party-bar" title={'HP ' + Math.max(0, ally.hp) + '／' + ally.max}>
            <i data-tone={tone} style={{ '--w': share * 100 + '%' } as CSSProperties}/>
          </div>
          {ally.staMax !== undefined && <div className="party-bar party-sta" title={'STA ' + ally.sta + '／' + ally.staMax}>
            <i style={{ '--w': Math.max(0, ally.sta ?? 0) / ally.staMax * 100 + '%' } as CSSProperties}/>
          </div>}
        </div>
      </li>
    })}
  </ul>
}
