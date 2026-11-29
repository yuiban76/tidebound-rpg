import { locations, npcs } from '../../packages/shared/protocol.ts'
import { islandStories } from '../../packages/world/sea.ts'
import { companionIds, companionMaxHp, companionDown, companionSlots, maxCrew, recruitable, recruitableAt } from '../../packages/world/companions.ts'
import { npcPlace, npcRole } from '../../packages/world/village.ts'
import type { NpcId } from '../../packages/shared/protocol.ts'
import { Avatar, Bar, Card, clock, meIn, Pill, Row, Rows } from './side.tsx'
import { crewAway, crewJoined, crewWithLuffy, luffyFight } from '../../packages/world/strawhat.ts'
import type { PanelProps } from './side.tsx'

/** What an NPC still needs before they would follow the party, in plain words. */
function requirement(npc: NpcId) {
  const profile = recruitable[npc]!
  return [
    profile.needsTask && '完成「' + (islandStories[profile.needsTask]?.title ?? profile.needsTask) + '」',
    profile.minLevel && '隊伍等級 ' + profile.minLevel,
  ].filter(Boolean).join('、')
}

/** What each Straw Hat does aboard. */
const crewTitles: Partial<Record<NpcId, string>> = {
  luffy: '船長', zoro: '劍士', nami: '航海士', usopp: '狙擊手', sanji: '廚師', chopper: '船醫', robin: '考古學家',
  franky: '船匠', brook: '音樂家', jinbe: '舵手', vivi: '同行的公主',
}

/** Straw Hat mode: the crew Luffy has won over so far, who is at his side, and who is away for now. */
function StrawHatCrew({ world, player, suggest }: PanelProps) {
  const here = meIn(world, player).place
  const joined = crewJoined(world)
  const crew = ['luffy' as const, ...joined]
  const beside = crewWithLuffy(world).length + 1
  return <Card title="草帽海賊團" meta={beside + '／' + crew.length + ' 人在船上'}>
    <ul className="mates">{crew.map(npc => {
      const gone = npc === 'luffy' ? undefined : crewAway(world, npc)
      const place = gone ? null : npcPlace(world, npc)
      const fight = npc === 'luffy' ? luffyFight.move : recruitable[npc]?.fight.move
      return <li key={npc} data-away={gone ? '' : undefined}>
        <Avatar name={npcs[npc]}/>
        <div className="mate-text">
          <div className="row-title">{npcs[npc]}{npc === 'luffy' ? <Pill tone="gold">船長</Pill> : gone ? <Pill>暫時不在</Pill> : fight && <Pill>{fight}</Pill>}</div>
          <div className="row-note">{gone
            ? (gone.until !== undefined ? '照原作暫時離開魯夫身邊，' + clock(gone.until) + '前後回來。' : '已經離開草帽一夥，留在自己的國家。')
            : (place ? '在' + locations[place] : '在船上') + '・' + (crewTitles[npc] ?? npcRole(world, npc))}</div>
          {!gone && place && <div className="button-row">
            {place === here ? <button type="button" className="light slim" onClick={() => suggest('找' + npcs[npc] + '聊聊')}>交談</button>
              : <button type="button" className="light slim" onClick={() => suggest('前往' + locations[place])}>前往{locations[place]}</button>}
          </div>}
        </div>
      </li>
    })}</ul>
    <p className="hint">夥伴照原作的時間加入魯夫。戰鬥時，魯夫和在他身邊的夥伴每回合有兩人一起出手。</p>
  </Card>
}

/** NPCs who joined the crew, and who here could be invited. Commands are suggested, never sent for the player. */
export function CompanionPanel(props: PanelProps) {
  return props.world.mode === 'strawhat' ? <StrawHatCrew {...props}/> : <OwnCompanions {...props}/>
}
function OwnCompanions({ world, player, suggest }: PanelProps) {
  const character = meIn(world, player)
  const mates = companionIds(world)
  const teammates = world.members.filter(m => m.id !== player && m.character && !m.pendingJoin)
  const invitable = world.crew && world.mode !== 'strawhat' ? recruitableAt(world, character.place) : []
  return <>
    <Card title="夥伴" meta={mates.length + '／' + companionSlots(world) + ' 人'}>
      {!world.crew && <p className="hint">成立船團後，可以邀請認識的 NPC 加入。</p>}
      {world.crew && !mates.length && <p className="hint">{world.mode === 'strawhat' ? '你們是草帽一夥的人：誰能上船由船長魯夫決定，原作的夥伴會照時間加入，在「船長」分頁看得到。' : '還沒有夥伴。和合得來的人交朋友、完成他們的委託，再試著邀請他們。'}</p>}
      {mates.length > 0 && <ul className="mates">{mates.map(npc => {
        const place = npcPlace(world, npc)
        const { leader, hp } = world.companions![npc]!
        const mine = leader === player
        return <li key={npc}>
          <Avatar name={npcs[npc]}/>
          <div className="mate-text">
            <div className="row-title">{npcs[npc]}{companionDown(world, npc) ? <Pill tone="alert">倒下休息中</Pill> : recruitable[npc] && <Pill>{recruitable[npc].fight.move}</Pill>}</div>
            <Bar label="HP" value={hp} max={companionMaxHp(world, npc)} tone="hp"/>
            <div className="row-note">{place ? '在' + locations[place] + ' · ' : ''}由{world.members.find(m => m.id === leader)?.character?.name ?? '隊伍'}帶領</div>
            <div className="button-row">
              <button type="button" className="light slim" onClick={() => suggest('找' + npcs[npc] + '聊聊')}>交談</button>
              {mine && teammates.map(m => <button key={m.id} type="button" className="light slim"
                onClick={() => suggest('把' + npcs[npc] + '交給' + m.character!.name)}>交給{m.character!.name}</button>)}
              <button type="button" className="light slim" onClick={() => suggest('請' + npcs[npc] + '離隊')}>離隊</button>
            </div>
          </div>
        </li>
      })}</ul>}
      <p className="hint">船團上限 {maxCrew} 人，含玩家。</p>
    </Card>
    {invitable.length > 0 && <Card title="這裡可以邀請" meta={locations[character.place]}>
      <Rows>{invitable.map(npc => <Row key={npc} lead={<Avatar name={npcs[npc]}/>} title={npcs[npc]}
        note={npcRole(world, npc) + (requirement(npc) ? ' · 需要' + requirement(npc) : '')}>
        <button type="button" className="light" onClick={() => suggest('邀請' + npcs[npc] + '加入')}>邀請</button>
      </Row>)}</Rows>
    </Card>}
  </>
}
