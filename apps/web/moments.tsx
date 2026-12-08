// The moments worth celebrating: a won fight, a level, a higher bounty, a new companion, a new island, a chapter or a sea
// behind the party, and every coin, point of XP and item that comes in. The page compares the player's state before and
// after each change of the world, so the rules and the narrator know nothing of it. Each player sees their own.
import { useEffect, useRef, useState } from 'react'
import type { Weapon } from '../../packages/shared/protocol.ts'
import { downloadPoster } from './poster.ts'
import type { CSSProperties } from 'react'
import { npcs } from '../../packages/shared/protocol.ts'
import { xpToNext } from '../../packages/rules/engine.ts'
import { chapters } from '../../packages/world/chapters.ts'
import { recruitable } from '../../packages/world/companions.ts'
import { levelCaps, seaNames } from '../../packages/world/growth.ts'
import { seaOf } from '../../packages/world/gates.ts'
import { islands } from '../../packages/world/sea.ts'
import { luffyFight } from '../../packages/world/strawhat.ts'
import { talentsPerLevel } from '../../packages/world/talents.ts'
import type { Character } from '../../packages/world/village.ts'
import type { View } from './network.ts'
import { compare, snapshot } from './moment-rules.ts'
import type { Moment, Notice, Snapshot } from './moment-rules.ts'
import type { Entry } from '../host/store.ts'
import { IslandArt } from './island-art.tsx'
import { sfx } from './sfx.ts'
import './moments.css'

export type { Moment }
export type Toast = Notice & { id: number }
export type Float = { id: number, text: string, up: boolean }

/** Watches the world and hands out moments, notices and the status bar's little numbers. */
export function useMoments(world: View['world'], player: string, entries: Entry[]) {
  const [queue, setQueue] = useState<Moment[]>([])
  const [toasts, setToasts] = useState<Toast[]>([])
  const [money, setMoney] = useState<Float[]>([])
  const [xp, setXp] = useState<Float[]>([])
  const [hurt, setHurt] = useState<{ kind: 'hurt' | 'heal', key: number }>()
  const last = useRef<Snapshot | undefined>(undefined)
  const latest = useRef(entries)
  latest.current = entries
  const ids = useRef(0)

  useEffect(() => {
    const now = snapshot(world, player, latest.current.at(-1)?.seq ?? 0)
    const before = last.current
    last.current = now
    // The first look is the state the page opened on: nothing in it is news.
    if (!before || !now) return
    const said = latest.current.filter(entry => entry.seq > before.seq && (entry.actor === player || entry.actor === null)).map(entry => entry.text).join('\n')
    const change = compare(before, now, said, Object.fromEntries((world.requests ?? []).map(request => [request.id, request.title])))
    const id = () => ++ids.current
    if (change.moments.length) setQueue(list => [...list, ...change.moments])
    if (change.notices.length) setToasts(list => [...list, ...change.notices.map(notice => ({ ...notice, id: id() }))])
    if (change.money) setMoney(list => [...list.slice(-2), { id: id(), text: (change.money > 0 ? '+' : '−') + Math.abs(change.money).toLocaleString('en-US'), up: change.money > 0 }])
    if (change.xp > 0) setXp(list => [...list.slice(-2), { id: id(), text: '+' + change.xp.toLocaleString('en-US') + ' XP', up: true }])
    if (change.hp) setHurt({ kind: change.hp, key: id() })
    if (change.sound === 'item') sfx.item()
    else if (change.sound === 'gain') sfx.coins(true, Math.log10(change.money) - 3)
    else if (change.sound === 'spend') sfx.coins(false)
    else if (change.sound === 'xp') sfx.xp()
  }, [world, player])

  return {
    moment: queue[0], next: () => setQueue(list => list.slice(1)),
    toasts, dropToast: (id: number) => setToasts(list => list.filter(t => t.id !== id)),
    money, xp, hurt,
  }
}

/** A number that rolls to its new value. */
export function Rolling({ value, from, ms = 900, format = (n: number) => n.toLocaleString('en-US') }: { value: number, from?: number, ms?: number, format?: (n: number) => string }) {
  const [shownValue, setShown] = useState(from ?? value)
  const start = useRef(from ?? value)
  useEffect(() => {
    const begin = start.current
    if (begin === value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(value); start.current = value; return }
    const t0 = performance.now()
    let frame = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms)
      const eased = 1 - (1 - k) ** 3
      const v = Math.round(begin + (value - begin) * eased)
      setShown(v)
      start.current = v
      if (k < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{format(shownValue)}</>
}

/** Numbers that rise out of the status bar and fade. */
export function Floats({ list, className }: { list: Float[], className: string }) {
  return <span className={'floats ' + className} aria-hidden="true">{list.map(f =>
    <b key={f.id} data-up={f.up || undefined}>{f.text}</b>)}</span>
}

/** Item, forge and escape notices in a corner, each gone after a few seconds. */
export function Toasts({ list, onGone }: { list: Toast[], onGone: (id: number) => void }) {
  useEffect(() => {
    if (!list.length) return
    const timer = setTimeout(() => onGone(list[0].id), 2600)
    return () => clearTimeout(timer)
  }, [list])
  return <div className="moment-toasts" role="status" aria-live="polite">{list.slice(0, 4).map(t =>
    <p key={t.id} data-icon={t.icon}><span aria-hidden="true">{t.icon === 'item' ? '✦' : t.icon === 'forge' ? '⚒' : t.icon === 'team' ? '★' : t.icon === 'win' ? '⚔' : '💨'}</span>{t.text}</p>)}</div>
}

const artWeapon: Record<Weapon, string> = { fist: '徒手', kick: '腿技', sword: '刀劍', spear: '長槍', staff: '鐵棍', heavy: '大斧', musket: '火槍', sling: '彈弓', bow: '弓' }
const lasts: Record<Moment['kind'], number> = { victory: 3400, defeat: 2800, level: 4600, bounty: 5600, join: 4200, island: 3600, sea: 4200, chapter: 4200, art: 3800 }

/** One card at a time over the page: tap, click or Escape moves on, and each also goes by itself. */
export function MomentStage({ moment, name, portrait, onDone, onTalents }: {
  moment: Moment, name: string, portrait?: string, onDone: () => void, /** Opens the talent forest's tab. */ onTalents: () => void,
}) {
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const play = { victory: sfx.victory, defeat: sfx.defeat, level: sfx.level, bounty: sfx.poster, join: sfx.join, island: sfx.island, sea: sfx.milestone, chapter: sfx.milestone, art: sfx.level }[moment.kind]
    play()
    const timer = setTimeout(() => done.current(), lasts[moment.kind])
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' || event.key === 'Enter') done.current() }
    window.addEventListener('keydown', key)
    return () => { clearTimeout(timer); window.removeEventListener('keydown', key) }
  }, [moment])
  return <div className="moment" data-kind={moment.kind} onClick={() => done.current()} role="dialog" aria-label={label(moment, name)}>
    <div className="moment-card">{body(moment, name, portrait, onTalents)}</div>
    <p className="moment-skip">點一下繼續</p>
  </div>
}

function label(m: Moment, name: string) {
  switch (m.kind) {
    case 'victory': return '戰鬥勝利'
    case 'defeat': return '戰鬥失利'
    case 'level': return name + '升到等級 ' + m.to
    case 'bounty': return name + '的懸賞金提高到 ' + m.to.toLocaleString('en-US') + ' 貝里'
    case 'join': return npcs[m.npc] + '加入了'
    case 'island': return '抵達' + islands[m.island].name
    case 'sea': return '進入' + seaNames[m.sea]
    case 'chapter': return chapters[m.island]!.title + '完結'
    case 'art': return name + '學會了奧義「' + m.name + '」'
  }
}

function body(m: Moment, name: string, portrait: string | undefined, onTalents: () => void) {
  switch (m.kind) {
    case 'victory': return <>
      <div className="mo-rays" aria-hidden="true"/>
      <h2 className="mo-title">勝利！</h2>
      <ul className="mo-rewards">
        {m.xp > 0 && <li style={{ '--i': 0 } as CSSProperties}><span>經驗值</span><b>+<Rolling value={m.xp} from={0}/></b></li>}
        {m.money > 0 && <li style={{ '--i': 1 } as CSSProperties}><span>貝里</span><b>+<Rolling value={m.money} from={0}/></b></li>}
        {m.items.slice(0, 4).map(([item, n], i) => <li key={item} style={{ '--i': 2 + i } as CSSProperties}><span>戰利品</span><b>{item}{n > 1 ? ' ×' + n : ''}</b></li>)}
      </ul>
    </>
    case 'defeat': return <>
      <h2 className="mo-title">戰敗……</h2>
      <p className="mo-text">倒下的人要在安全的地方睡一覺才能起身。</p>
    </>
    case 'level': return <>
      <div className="mo-rays" aria-hidden="true"/>
      <p className="mo-kicker">LEVEL UP</p>
      <h2 className="mo-level"><span>{m.from}</span><i aria-hidden="true">→</i><b>{m.to}</b></h2>
      <ul className="mo-rewards">
        <li style={{ '--i': 0 } as CSSProperties}><span>HP 上限</span><b>{m.hp[0]} → <Rolling value={m.hp[1]} from={m.hp[0]}/></b></li>
        <li style={{ '--i': 1 } as CSSProperties}><span>STA 上限</span><b>{m.sta[0]} → <Rolling value={m.sta[1]} from={m.sta[0]}/></b></li>
        <li style={{ '--i': 2 } as CSSProperties}><span>天賦點</span><b>+{talentsPerLevel * (m.to - m.from)}</b></li>
      </ul>
      <button type="button" className="mo-act" onClick={event => { event.stopPropagation(); onTalents() }}>去天賦林</button>
    </>
    case 'bounty': return <div className="mo-poster">
      <p className="mo-wanted">WANTED</p>
      <div className="mo-photo">{portrait ? <img src={portrait} alt=""/> : <span>{name.slice(0, 1)}</span>}</div>
      <p className="mo-dead">DEAD OR ALIVE</p>
      <p className="mo-name">{name}</p>
      <p className="mo-amount"><Rolling value={m.to} from={m.from} ms={1600}/><small>貝里</small></p>
      <p className="mo-marine">MARINE</p>
      <span className="mo-stamp">懸賞金提高</span>
      <button type="button" className="mo-act mo-save" onClick={event => { event.stopPropagation(); void downloadPoster(name, m.to, portrait) }}>下載海報</button>
    </div>
    case 'join': {
      const mate = m.npc === 'luffy' ? undefined : recruitable[m.npc]
      return <>
        <div className="mo-avatar" aria-hidden="true">{npcs[m.npc].slice(0, 1)}</div>
        <p className="mo-kicker">新夥伴</p>
        <h2 className="mo-title">{npcs[m.npc]} 加入了！</h2>
        {mate && <p className="mo-text">{mate.trait}</p>}
        <p className="mo-move">招式「{mate?.fight.move ?? luffyFight.move}」</p>
      </>
    }
    case 'island': return <>
      <svg className="mo-island" viewBox="-52 -40 104 72" aria-hidden="true"><IslandArt id={m.island}/></svg>
      <p className="mo-kicker">抵達</p>
      <h2 className="mo-title">{islands[m.island].name}</h2>
      <p className="mo-text">{seaNames[seaOf(m.island)]}</p>
    </>
    case 'sea': return <>
      <div className="mo-waves" aria-hidden="true"/>
      <p className="mo-kicker">新的海域</p>
      <h2 className="mo-title">{seaNames[m.sea]}</h2>
      <p className="mo-text">等級上限提高到 {levelCaps[m.sea]}</p>
    </>
    case 'chapter': {
      const chapter = chapters[m.island]!
      const ending = chapter.endings[m.ending]
      return <>
        <p className="mo-kicker">{islands[m.island].name}</p>
        <h2 className="mo-title">{chapter.title}</h2>
        <p className="mo-text">{ending.title}</p>
        <span className="mo-stamp" data-lost={ending.lost || undefined}>{ending.lost ? '落幕' : '完'}</span>
      </>
    }
    case 'art': return <>
      <div className="mo-rays" aria-hidden="true"/>
      <p className="mo-kicker">{artWeapon[m.weapon]}精通・奧義習得</p>
      <h2 className="mo-title mo-art">{m.name}</h2>
      <p className="mo-text">{m.text}</p>
    </>
  }
}

/** A thin XP bar under the status strip. */
export function XpBar({ c, floats }: { c: Character, floats: Float[] }) {
  const need = xpToNext(c.level)
  return <div className="xp-bar" title={'XP ' + c.xp + '／' + need}>
    <span>Lv {c.level}</span>
    <div className="xp-track"><div className="xp-fill" style={{ width: Math.min(100, c.xp / need * 100) + '%' }}/></div>
    <small>{c.xp.toLocaleString('en-US')}／{need.toLocaleString('en-US')}</small>
    <Floats list={floats} className="floats-xp"/>
  </div>
}

