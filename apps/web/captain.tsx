// The Straw Hat mode (world/strawhat.ts): the crew card. Who is aboard with Luffy, the ship, where he sails next, and
// whether he is waiting for the party to finish the island's story before he sets sail.
import { npcs } from '../../packages/shared/protocol.ts'
import { minuteOf } from '../../packages/world/canon.ts'
import { islandAt, islands } from '../../packages/world/sea.ts'
import { crewWithLuffy, isStrawHat, luffyNextIsland } from '../../packages/world/strawhat.ts'
import { crewIsland, sailKey, storyHold } from '../../packages/rules/strawhat.ts'
import { ballotNames, majority } from '../../packages/rules/consensus.ts'
import { Card, Pill, clock, meIn } from './side.tsx'
import type { PanelProps } from './side.tsx'
import { party } from '../../packages/world/village.ts'
import type { World } from '../../packages/world/village.ts'

export function CaptainPanel({ world, player, suggest }: PanelProps) {
  if (!isStrawHat(world)) return null
  // The view leaves out the hosts' private parts (memories); the crew rules only read what every player sees.
  const shared = world as unknown as World
  const hold = storyHold(shared)
  const island = crewIsland(shared)
  const next = luffyNextIsland(world, island, world.minute)
  const crew = ['luffy' as const, ...crewWithLuffy(world)]
  return <Card title="草帽海賊團" tone="gold" meta={<Pill tone="gold">船長 {npcs.luffy}</Pill>}>
    <p className="crew-ship">{world.ship?.name ?? '小船'}<small>船上的夥伴：{crew.map(npc => npcs[npc]).join('、')}</small></p>
    {hold
      ? <p className="hint">{hold.why}還沒結束。魯夫在等你們，原作的行程跟著順延。</p>
      : next ? <p className="hint">下一站：{islands[islandAt(next.place!)].name}（原作 {clock(minuteOf(next.at))} 抵達）。準備好了就跟魯夫說。</p>
      : <p className="hint">魯夫還沒有下一站的打算。</p>}
    {(() => {
      // Setting sail is the crew's call: most of the party has to be ready (rules/consensus.ts).
      const size = party(world as never).length
      const ready = ballotNames(world as never, sailKey(shared))[1] ?? []
      const me = meIn(world, player).name
      const agreed = ready.includes(me)
      return <>
        {size > 1 && ready.length > 0 && <p className="hint">{ready.join('、')}準備好出航了（{ready.length}／{majority(size)} 票，過半數就出發）。</p>}
        {agreed
          ? <button type="button" className="light wide" onClick={() => suggest('取消出航準備')}>我還沒準備好</button>
          : <button type="button" className="wide" disabled={!!hold || !!world.combat || !next} onClick={() => suggest('出航')}>
            {size > 1 ? '我準備好跟魯夫出航' : '跟魯夫出航'}</button>}
      </>
    })()}
  </Card>
}
