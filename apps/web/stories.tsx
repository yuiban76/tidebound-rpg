// What the world brings to the party (rules/storyteller.ts): the island's requests, the AI's front page, and the
// adventure log. Each card shows only when it has something to say.
import { locations, npcs } from '../../packages/shared/protocol.ts'
import { openRequests } from '../../packages/rules/storyteller.ts'
import { beli } from '../../packages/world/scale.ts'
import { islandAt } from '../../packages/world/sea.ts'
import type { Request } from '../../packages/world/stories.ts'
import { npcPlace } from '../../packages/world/village.ts'
import type { View } from './network.ts'
import { Card, meIn, More, Pill } from './side.tsx'
import type { PanelProps } from './side.tsx'
import './stories.css'

/** The requests open on this island, with the one step that moves each along. */
export function RequestsCard({ world, player, suggest }: PanelProps) {
  const c = meIn(world, player)
  const island = islandAt(c.place)
  const open = openRequests(world, island)
  const done = (world.requests ?? []).filter(request => request.island === island && request.doneBy && world.minute - request.since < 2 * 1440).slice(-2)
  if (!open.length && !done.length) return null
  const where = (npc: Request['giver']) => npcPlace(world as never, npc)
  const step = (request: Request) => {
    if (request.kind === 'hunt') return { label: '四處找架打', say: '四處找架打' }
    const who = request.kind === 'deliver' ? request.to! : request.giver
    const place = where(who)
    if (!place) return undefined
    return place === c.place ? { label: '找' + npcs[who] + '聊聊', say: '找' + npcs[who] + '聊聊' } : { label: '前往' + locations[place], say: '前往' + locations[place] }
  }
  return <Card title="委託" meta={open.length ? <Pill tone="gold">{open.length} 件</Pill> : undefined}>
    <ul className="requests">{open.map(request => {
      const next = step(request)
      const hours = Math.max(1, Math.round((request.until - world.minute) / 60))
      return <li key={request.id}>
        <strong>{request.title}</strong><small>委託人：{npcs[request.giver]}・還有 {hours} 小時</small>
        <p>{request.text}</p>
        <small className="reward">報酬：{beli(request.reward.beli)}、少量經驗、{npcs[request.giver]}的好感</small>
        {next && <button type="button" className="light" disabled={!!world.combat} onClick={() => suggest(next.say)}>{next.label}</button>}
      </li>
    })}</ul>
    {done.length > 0 && <p className="hint">最近完成：{done.map(request => '「' + request.title + '」（' + request.doneBy + '）').join('、')}</p>}
  </Card>
}

/** The AI's front page of the latest paper, and the adventure log of the days gone by. */
export function ChronicleCards({ world }: { world: View['world'] }) {
  const edition = (world.editions ?? []).at(-1)
  const journal = [...(world.journal ?? [])].reverse()
  return <>
    {edition && <Card title="世界經濟新聞報" meta={'第 ' + (edition.day + 1) + ' 期'} className="paper-front">
      {edition.text.split('\n').filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}
    </Card>}
    {journal.length > 0 && <Card title="冒險日誌" meta={journal.length + ' 天'}>
      <article className="journal-day"><strong>第 {journal[0].day + 1} 天・{journal[0].title}</strong><p>{journal[0].text}</p></article>
      {journal.length > 1 && <More label="更早的日誌">{journal.slice(1).map(day =>
        <article key={day.day} className="journal-day"><strong>第 {day.day + 1} 天・{day.title}</strong><p>{day.text}</p></article>)}</More>}
    </Card>}
  </>
}
