import { attributes, attributeLabels, hakiSkills, skills } from '../../packages/shared/protocol.ts'
import type { Message } from '../../packages/shared/protocol.ts'
import { capOf, xpToNext } from '../../packages/rules/engine.ts'
import { beli } from '../../packages/world/scale.ts'
import { islandAt } from '../../packages/world/sea.ts'
import { raceSummary, stat } from '../../packages/world/races.ts'
import { attributeUses, skillCap, skillUses } from '../../packages/world/skills.ts'
import { fightingStyles, fightingSummary, selfMade } from '../../packages/world/village.ts'
import { Techniques } from './combat.tsx'
import { professions } from '../../packages/world/professions.ts'
import { conquerorCost } from '../../packages/rules/combat.ts'
import { hakiRank } from '../../packages/rules/timeskip.ts'
import { ownedTalents, rankOf, regionInfo, talentNodes, talentPointsEarned, talentPointsLeft, talentsPerLevel } from '../../packages/world/talents.ts'
import { TalentForestDialog, TalentPreview } from './talent-forest.tsx'
import { MasteryCard } from './mastery.tsx'
import { PosterCard } from './poster-card.tsx'
import { FruitPanel } from './fruit.tsx'
import { PortraitPicker, usePortraits } from './portrait.tsx'
import type { View } from './network.ts'
import type { Character } from '../../packages/world/village.ts'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import { Bar, Card, meIn, More, Pill, Segments, Tiles, useSegment } from './side.tsx'
import type { PanelProps } from './side.tsx'

const hakiUses = { 武裝色: '攻擊打得到自然系，每級傷害 +1；每兩級防禦 +1', 見聞色: '讀出對手的攻擊：每級防禦約 +0.5' }

/** Who the player is on top; abilities and moves on two pages below. Points to spend show up right where they go. */
export function CharacterPanel({ view, world, player, suggest, send, post, paused }: PanelProps & { view: View, send: (msg: Message) => Promise<unknown>, post: (msg: Message) => void, paused: boolean }) {
  const [page, setPage] = useSegment<'skills' | 'talents' | 'moves'>('me', 'skills')
  const [forest, setForest] = useState(false)
  const c = meIn(world, player)
  const fighting = !!world.combat?.participants.includes(player)
  const locked = paused || fighting
  const talentsLeft = talentPointsLeft(c)
  const portraits = usePortraits()
  const cap = skillCap(c.level)
  const offers = (world.fruitOffers ?? []).filter(offer => offer.to === player).length
  // Skill ranks count what the talent forest adds (and are held to the level's cap).
  const known = skills.filter(skill => rankOf(c, skill))
  const unknown = skills.filter(skill => !rankOf(c, skill))
  const skillRow = (skill: typeof skills[number]) => {
    const rank = rankOf(c, skill)
    const forest = rank - (c.skillRanks[skill] ?? 0)
    return <li key={skill}>
      <span className="rank">{rank}</span>
      <span className="skill-text"><strong>{skill}{forest > 0 && <small className="from-forest" title="天賦林加的">＋{forest}</small>}</strong><small>{skillUses[skill]}</small></span>
    </li>
  }
  return <>
    <section className="card profile" aria-label="角色資料">
      <div className="profile-head">
        <PortraitPicker view={view} name={c.name} send={send}/>
        <div><h3>{c.name}</h3><p className="hint">{c.race} · {fightingStyles[c.fighting].label} · {professions[c.profession].label}</p></div>
        <span className="level"><small>等級</small>{c.level}</span>
      </div>
      <Bar label="XP" value={Math.min(c.xp, xpToNext(c.level))} max={xpToNext(c.level)} tone="gold"/>
      {c.level >= capOf(c) && <p className="hint">已到這片海的等級上限 {capOf(c)}，經驗值先存著（{c.xp.toLocaleString('en-US')}），到下一片海會一次升上去。</p>}
      <Tiles items={[['懸賞金', <span title={beli(c.bounty)}>{c.bounty.toLocaleString('en-US')}</span>],
        ['海軍注意度', (world.renown?.marineHeat ?? 0) + '／100'], ['本島聲望', world.renown?.islandRep[islandAt(c.place)] ?? 0]]}/>
      <More label="種族、攻擊方式與職業">
        <dl className="notes">
          <div><dt>{c.race}</dt><dd>{raceSummary(c.race)}</dd></div>
          <div><dt>{fightingStyles[c.fighting].label}</dt><dd>{fightingSummary(c.fighting)}</dd></div>
          <div><dt>{professions[c.profession].label}</dt><dd>{professions[c.profession].perk}</dd></div>
        </dl>
      </More>
    </section>
    <Segments label="角色內容" value={page} onPick={setPage} options={[['skills', '能力', 0], ['talents', '天賦', Math.max(0, talentsLeft)],
      ['moves', '招式（' + c.techniques.filter(selfMade).length + '／6）', offers]]}/>
    {forest && <TalentForestDialog c={c} send={send} locked={locked} lockReason={fighting ? '戰鬥中不能調整天賦。' : '遊戲暫停中。'} onClose={() => setForest(false)}/>}
    {page === 'talents' ? <><TalentCard c={c} onOpen={() => setForest(true)}/><MasteryCard c={c} post={post} locked={locked}/></> : page === 'skills' ? <>
      <PosterCard name={c.name} bounty={c.bounty} portrait={portraits[player]}/>
      <Card title="屬性" meta={<button type="button" className="link" onClick={() => { setPage('talents'); setForest(true) }}>到天賦林提升</button>}>
        <ul className="stats">{attributes.map(k => {
          const total = stat(c, k)
          const bonus = total - c.stats[k]
          return <li key={k} title={attributeUses[k].long}>
            <span>{attributeLabels[k]}</span>
            <strong>{total}{bonus !== 0 && <small title="天賦林、種族與防具的影響">{bonus > 0 ? '+' + bonus : '−' + -bonus}</small>}</strong>
          </li>
        })}</ul>
        <p className="hint">屬性和技能等級都在天賦林提升：中央的屬性之門，和各條路線上「力量 +1」「劍術 +1」這類小節點。</p>
        <More label="每項屬性的用途">
          <dl className="notes">{attributes.map(k => <div key={k}><dt>{attributeLabels[k]}</dt><dd>{attributeUses[k].long}</dd></div>)}</dl>
        </More>
      </Card>
      {c.haki?.trained && <Card title="霸氣" meta={c.haki.conqueror && <Pill tone="gold">霸王色</Pill>}>
        <ul className="skills">{hakiSkills.map(skill => <li key={skill}>
          <span className="rank">{hakiRank(c, skill)}</span>
          <span className="skill-text"><strong>{skill}</strong><small>{hakiUses[skill]}</small></span>
        </li>)}</ul>
        <p className="hint">霸氣的等級在天賦林的霸氣海域提升（武裝色、見聞色 Ⅱ～Ⅵ）。</p>
        {c.haki.conqueror && <p className="hint">霸王色：戰鬥中一場一次（{conquerorCost(c)} STA），雜兵當場昏倒，軍官級以下沒有霸氣的對手這回合無法出手。</p>}
      </Card>}
      <Card title="技能" meta={<>上限 {cap}</>}>
        {known.length > 0 && <ul className="skills">{known.map(skillRow)}</ul>}
        {unknown.length > 0 && <More label={'還沒學的 ' + unknown.length + ' 項'}>
          <ul className="skills">{unknown.map(skillRow)}</ul>
        </More>}
      </Card>
    </> : <>
      <FruitPanel world={world} player={player} suggest={suggest}/>
      <Techniques character={c} post={post} disabled={paused}/>
    </>}
  </>
}

/** The talents page of the character panel: the forest in miniature, the points, and what has been learned. */
function TalentCard({ c, onOpen }: { c: Character, onOpen: () => void }) {
  const left = talentPointsLeft(c)
  const named = [...ownedTalents(c)].map(id => talentNodes.get(id)!).filter(n => n && (n.kind === 'notable' || n.kind === 'keystone'))
  return <Card title="天賦林" meta={left > 0 ? <Pill tone="gold">可用 {left} 點</Pill> : '已用 ' + (talentPointsEarned(c.level) + (c.extraTalents ?? 0) - left) + ' 點'}>
    <TalentPreview c={c} onOpen={onOpen}/>
    <p className="hint">每升 1 級得 {talentsPerLevel} 點天賦點。從職業的起點往外長：只能學連到已學會天賦的節點，終極天賦每片海域只能拿一個。</p>
    {named.length > 0 && <ul className="talent-chips">{named.map(n => <li key={n.id} data-kind={n.kind} style={{ '--c': regionInfo[n.region].colour } as CSSProperties} title={n.text}>{n.name}</li>)}</ul>}
  </Card>
}
