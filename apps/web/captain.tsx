// The Straw Hat mode (world/strawhat.ts): the crew card. Who is aboard with Luffy, the ship, where he sails next, and
// whether he is waiting for the party to finish the island's story before he sets sail.
import { npcs } from '../../packages/shared/protocol.ts'
import { minuteOf } from '../../packages/world/canon.ts'
import { islandAt, islands } from '../../packages/world/sea.ts'
import { crewWithLuffy, isStrawHat, luffyNextIsland } from '../../packages/world/strawhat.ts'
import { crewIsland, storyHold } from '../../packages/rules/strawhat.ts'
import { Card, Pill, clock } from './side.tsx'
import type { PanelProps } from './side.tsx'
import type { World } from '../../packages/world/village.ts'

export function CaptainPanel({ world, suggest }: PanelProps) {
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
    <button type="button" className="wide" disabled={!!hold || !!world.combat || !next} onClick={() => suggest('出航')}>跟魯夫出航</button>
  </Card>
}
