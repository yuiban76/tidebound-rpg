import { conquerorCost, hitChance } from '../../packages/rules/combat.ts'
import type { AttackStyle } from '../../packages/shared/protocol.ts'
import { PartyCards } from './party-cards.tsx'
import type { Ally } from './party-cards.tsx'
import { fxOf } from '../../packages/world/talents.ts'
import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import type { Message, NpcId } from '../../packages/shared/protocol.ts'
import { BossBanner, FoeCards } from './foe-cards.tsx'
import type { RoundMarks } from './foe-cards.tsx'
import type { Character, Technique, TechniqueEffect } from '../../packages/world/village.ts'
import { effectLabels, selfMade, techniqueEffects } from '../../packages/world/village.ts'
import type { View } from './network.ts'
import { Field } from './lobby.tsx'
import { Card, More } from './side.tsx'

type Combat = NonNullable<View['world']['combat']>
const styleLabels = { special: '基礎特殊招式・3 STA', advanced: '進階招式・5 STA', flurry: '連續攻擊・7 STA' }
/** What makes a logia body solid for a few rounds, and what the button says. */
const soaks = [{ label: '水壺', weakness: 'water', command: '潑水：' }, { label: '衝擊貝', weakness: 'dial', command: '衝擊貝震：' }] as const

/** The fight in progress: both sides, the target, and this round's moves in groups with their cost and chance to hit. */
export function CombatPanel({ combat, guns, character, player, suggest, marks, role, allies = [] }: {
  combat: Combat, /** Cannons the ship can fire this round (0 on land). */ guns: number, character: Character, player: string, suggest: (command: string) => void,
  /** What the party's blows did last round (apps/web/fight-marks.ts), and how to name a boss. */ marks?: RoundMarks, role?: (npc: NpcId) => string,
  /** Our side: the players in the fight and their companions. */ allies?: Ally[]
}) {
  const title = useId()
  const standing = combat.foes.filter(foe => !foe.down && !foe.surrendered)
  const [picked, setPicked] = useState<string>()
  const [more, setMore] = useState(false)
  const aim = standing.find(foe => foe.name === picked) ?? standing[0]
  const target = aim?.name ?? ''
  const locked = combat.locked.includes(player)
  /** How likely a blow of this style lands on the target, in percent (rules/combat.ts hitChance). */
  const chance = (style: AttackStyle) => aim?.def === undefined ? undefined : Math.round(hitChance(character, aim.def, style, combat.atSea) * 100)
  const move = (label: string, command: string, cost: number, style?: AttackStyle, note?: string, key = label) => {
    const short = character.sta < cost
    const odds = style && chance(style)
    return <button key={key} type="button" className="light move-button" disabled={short} onClick={() => suggest(command)}>
      <b>{label}</b>
      <small>{short ? '差 ' + (cost - character.sta) + ' STA' : cost ? cost + ' STA' : '不耗 STA'}
        {odds !== undefined && <em data-low={odds < 40 || undefined}>命中約 {odds}%</em>}{note && <span>{note}</span>}</small>
    </button>
  }
  return <section className="panel combat-panel" aria-labelledby={title}>
    <div className="section-head">
      <h2 id={title}>{combat.atSea ? '海上戰鬥' : '戰鬥'} · 第 {combat.round} 回合</h2>
      <span>{combat.locked.length}／{combat.participants.length} 已出招</span>
    </div>
    <PartyCards allies={allies}/>
    <BossBanner foes={combat.foes} round={combat.round} role={role}/>
    <FoeCards foes={combat.foes} marks={marks} target={locked ? undefined : target} onPick={locked ? undefined : setPicked}/>
    <p className="hint" role="status">{combat.waitingForConnection ? '等待離線的參戰者重連。'
      : locked ? '你已鎖定這回合的行動，等待其他參戰者。'
      : '你的 STA ' + character.sta + '。所有參戰者鎖定後同時結算。'}</p>
    {!locked && <>
      {standing.length > 1 && <p className="combat-target">目標：<strong>{target}</strong>（點對手卡片換目標）</p>}
      <div className="combat-groups" data-more={more || undefined}>
        <div className="combat-group">
          <h3>攻擊</h3>
          <div className="button-row">
            {move('攻擊' + (standing.length > 1 ? '' : target), '攻擊' + target, 0, 'normal')}
            {move('強力攻擊', '強力攻擊 ' + target, 2, 'power', '傷害 +2')}
            {move('連續攻擊', '連續攻擊 ' + target, 7, 'flurry', '打兩下')}
            {guns > 0 && move('開砲（' + guns + ' 門）', '對' + target + '開砲', 0)}
          </div>
        </div>
        {character.techniques.length > 0 && <div className="combat-group">
          <h3>招式</h3>
          <div className="button-row">
            {character.techniques.map(m => move('「' + m.name + '」', '用「' + m.name + '」攻擊 ' + target, moveCost[m.style], m.style, m.effect ? effectLabels[m.effect] : undefined, m.name))}
          </div>
        </div>}
        <div className="combat-group" data-extra>
          <h3>支援</h3>
          <div className="button-row">
            {move('防守', '防守', 0, undefined, '防禦提高')}
            {!!character.inventory['繃帶'] && move('使用繃帶', '使用繃帶', 0, undefined, '剩 ' + character.inventory['繃帶'])}
            {/* A logia foe that water or a dial makes solid: the thing has to be used, carrying it does nothing. */}
            {soaks.map(({ label, weakness, command }) => {
              const foe = standing.find(f => f.logia && f.weak?.includes(weakness) && !f.exposed)
              return !!character.inventory[label] && foe ? move(command + foe.name, '用' + label + '對' + foe.name, 0, undefined, label + ' ×' + character.inventory[label], label) : null
            })}
            {fxOf(character, 'conquer') > 0 && move('霸王色', '霸王色', conquerorCost(character), undefined, '震懾全場')}
          </div>
        </div>
        <div className="combat-group" data-extra>
          <h3>其他</h3>
          <div className="button-row">
            {standing.length > 0 && move('交涉', '和' + target + '交涉', 0, undefined, '勸對方住手')}
            {move(combat.atSea ? '甩開對手' : '撤退', '撤退', 0)}
          </div>
        </div>
        <button type="button" className="light combat-more" onClick={() => setMore(open => !open)}>{more ? '收起' : '更多動作：防守、道具、交涉、撤退'}</button>
      </div>
    </>}
  </section>
}

/** STA a self-made move of each tier costs (rules/combat.ts styles). */
const moveCost = { special: 3, advanced: 5, flurry: 7 } as const

/** What each effect does, in the player's words (rules: packages/rules/combat.ts effectRules). */
const effectHints: Record<'' | TechniqueEffect, string> = {
  '': '單體：打一名對手，等級的加成全拿。',
  sweep: '橫掃：每名站著的對手各打一次；命中 −2，等級的傷害加成不算。不能搭配連續攻擊。',
  breach: '破甲：傷害 −2；打中後對手防禦 −2，直到下一回合結束，全隊受益。',
}

/** Self-made techniques (spec §7.6): a name, a cost tier and an effect; a flashy name adds no damage. */
export function Techniques({ character, post, disabled }: { character: Character, post: (msg: Message) => void, disabled: boolean }) {
  const [name, setName] = useState('')
  const [style, setStyle] = useState<'special' | 'advanced' | 'flurry'>('special')
  const [effect, setEffect] = useState<'' | TechniqueEffect>('')
  const [forgetting, setForgetting] = useState<string>()
  const clash = effect === 'sweep' && style === 'flurry'
  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim() || clash) return
    post({ kind: 'technique', name: name.trim(), style, ...effect && { effect } })
    setName('')
  }
  const own = character.techniques.filter(selfMade)
  const granted = character.techniques.filter(move => move.innate)
  const label = (move: Technique) => styleLabels[move.style] + (move.effect ? '・' + effectLabels[move.effect] : '')
  return <>
    {granted.length > 0 && <Card title="天生招式"><ul className="moves">{granted.map(move =>
      <li key={move.name}><strong>{move.name}</strong><small>{label(move)}</small></li>)}</ul></Card>}
    <Card title="自創招式" meta={own.length + '／6'}>
      {own.length > 0 ? <ul className="moves">{own.map(move => <li key={move.name}>
        <strong>{move.name}</strong><small>{label(move)}</small>
        <button type="button" className="light forget" disabled={disabled}
          onClick={() => forgetting === move.name ? (post({ kind: 'forgetTechnique', name: move.name }), setForgetting(undefined)) : setForgetting(move.name)}>
          {forgetting === move.name ? '確定刪除' : '刪除'}</button>
      </li>)}</ul> : <p className="hint">還沒有自創招式。</p>}
      {own.length < 6 && <More label="自創新招式" open={!own.length}><form onSubmit={create}>
        <Field label="招式名稱"><input maxLength={12} value={name} onChange={e => setName(e.target.value)} required/></Field>
        <Field label="招式等級"><select value={style} onChange={e => setStyle(e.target.value as typeof style)}>
          {Object.entries(styleLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></Field>
        <Field label="招式效果"><select value={effect} onChange={e => setEffect(e.target.value as typeof effect)}>
          <option value="">單體</option>
          {techniqueEffects.map(id => <option key={id} value={id} disabled={id === 'sweep' && style === 'flurry'}>{effectLabels[id]}</option>)}
        </select></Field>
        <p className="hint">{clash ? '橫掃不能搭配連續攻擊，請換一個等級或效果。' : effectHints[effect]}</p>
        <button type="submit" className="light" disabled={disabled || clash}>建立招式</button>
      </form></More>}
      <p className="hint">自創招式只決定名稱、等級與效果；傷害和命中由等級與武器決定，華麗的名字不會讓它更強。</p>
    </Card>
  </>
}
