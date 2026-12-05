import { locations, npcs } from '../../packages/shared/protocol.ts'
import { hasFlag } from '../../packages/world/flags.ts'
import { ballotCount, boatYard, islandAt, islands, islandStories, paceNames, routeNeeds, routesFrom, selectedRoute } from '../../packages/world/sea.ts'
import { beli } from '../../packages/world/scale.ts'
import { shipName } from '../../packages/world/ships.ts'
import { npcPlace, party } from '../../packages/world/village.ts'
import { gateCrews, gateOpen, seaOf } from '../../packages/world/gates.ts'
import { levelCaps, seaNames } from '../../packages/world/growth.ts'
import { bossDefeats } from '../../packages/world/canon.ts'
import { crews } from '../../packages/world/crews.ts'
import { capOf } from '../../packages/rules/engine.ts'
import { boardTargets } from '../../packages/rules/sea-life.ts'
import { CaptainPanel } from './captain.tsx'
import { RequestsCard } from './stories.tsx'
import { chapterHere, chapterKey, choiceBlock, difficulty, markName, opensText } from '../../packages/rules/chapters.ts'
import { ballotNames, majority } from '../../packages/rules/consensus.ts'
import { seaEvents } from '../../packages/world/sea-life.ts'
import type { NpcId } from '../../packages/shared/protocol.ts'
import { Bar, Card, meIn, More, Pill } from './side.tsx'
import type { PanelProps } from './side.tsx'

/** Where the ship lies, every course open from there, and everything needed before setting sail. */
export function VoyagePanel(props: PanelProps) {
  // Straw Hat mode: Luffy chooses the course; the crew card says where he sails next.
  return props.world.mode === 'strawhat' ? <CaptainPanel {...props}/> : <OwnVoyage {...props}/>
}
function OwnVoyage({ world, player, suggest }: PanelProps) {
  const character = meIn(world, player)
  const { ship, sailing } = world
  const crew = party(world)
  const from = islandAt(ship?.port ?? character.place)
  const team = crew.length > 1
  const chosen = ship && selectedRoute(sailing, crew.length)
  const ready = sailing?.ready.includes(player)
  const atPort = !!ship && character.place === ship.port
  const gathered = !!ship && crew.every(m => m.connected && m.character?.place === ship.port && m.character.hp > 0)
  const canDepart = !!ship && gathered && atPort && !world.combat && ship.hull > 0 &&
    (!team || !!chosen && sailing?.ready.length === crew.length)
  const hint = !ship ? ''
    : world.combat ? '戰鬥結束後才能出海。'
    : !atPort ? '請先回到船邊。'
    : !gathered ? '出海前請全員上線並在船邊集合。'
    : !ship.hull ? '請先修好船體。'
    : team && !chosen ? '出海前需要過半成員選擇同一條航線與航速。'
    : team && !canDepart ? '航線已通過。請每位玩家標記準備出航。'
    : chosen ? '已選定前往' + islands[chosen.to].name + '的' + paceNames[chosen.pace] + '航線。'
    : '單人可直接出海，也能先選島嶼和航速。'
  return <Card title="航海" meta={ship ? '木料 ' + ship.wood : undefined}>
    {ship ? <>
      <p><strong>{shipName(ship)}</strong>停在{locations[ship.port]}</p>
      <Bar label="船體" value={ship.hull} max={100} tone={ship.hull < 30 ? 'hp' : 'sea'}/>
    </> : <>
      <p>{locations.dock}的船塢販售{boatYard.name}，可載全隊出海。售價 {beli(boatYard.price)}。</p>
      {character.place === 'dock' ? <button type="button" className="wide" onClick={() => suggest('買船')}>買船</button>
        : islandAt(character.place) === 'wind' && <button type="button" className="light wide" onClick={() => suggest('前往' + locations.dock)}>前往船塢</button>}
    </>}
    <h4>從{islands[from].name}出發的航線</h4>
    <ul className="courses" aria-label="海圖">
      {routesFrom(from).map(route => {
        const { to, miles } = route
        const ruined = hasFlag(world, 'ruined:' + to)
        const needs = routeNeeds(route)
        return <li key={to} data-picked={chosen && chosen.to === to || undefined} data-ruined={ruined || undefined}>
          <div className="course-head"><strong>{islands[to].name}</strong><span>{miles} 海里</span></div>
          {ship && !ruined ? <div className="course-paces">
            {(['steady', 'fast'] as const).map(pace => <button key={pace} type="button" className="light"
              aria-label={islands[to].name + '，' + paceNames[pace]} aria-pressed={sailing?.ballots[player]?.to === to && sailing?.ballots[player]?.pace === pace}
              onClick={() => suggest('選擇航線 ' + islands[to].name + ' ' + paceNames[pace])}>
              {paceNames[pace]}{team && ' ' + ballotCount(sailing, { to, pace }) + ' 票'}
            </button>)}
          </div> : <Pill tone={ruined ? 'alert' : undefined}>{ruined ? '已成廢墟 · 不能靠岸' : '需船隻'}</Pill>}
          <p>{islands[to].about}</p>
          {needs.length > 0 && <p className="course-needs">{needs.map(need => <Pill key={need} tone="gold">{need}</Pill>)}</p>}
        </li>
      })}
    </ul>
    {ship && <>
      <p className="hint">快航會縮短航程，也可能增加船體損耗。</p>
      {team && <ul className="chips" aria-label="隊員出航狀態">
        {crew.map(m => <li key={m.id}><Pill tone={m.connected && m.character?.place === ship.port && sailing?.ready.includes(m.id) ? 'on' : undefined}>{m.character?.name} · {
          !m.connected ? '離線' : m.character?.place !== ship.port ? '未到船邊'
            : sailing?.ready.includes(m.id) ? '已準備' : '在船邊'
        }</Pill></li>)}
      </ul>}
      <p role="status" className="voyage-hint">{hint}</p>
      <div className="button-row">
        {!atPort && islandAt(character.place) === from && <button type="button" className="light"
          onClick={() => suggest('前往' + locations[ship.port])}>回船邊</button>}
        {team && atPort && chosen && <button type="button" className="light"
          onClick={() => suggest(ready ? '取消出航準備' : '準備出航')}>{ready ? '取消出航準備' : '我準備出航'}</button>}
        {atPort && ship.hull < 100 && <button type="button" className="light" onClick={() => suggest('修船')}>修船</button>}
        {atPort && <button type="button" className="light" onClick={() => suggest('買木料')}>買木料</button>}
        <button type="button" className="grow" disabled={!canDepart} onClick={() => suggest('出海')}>出海</button>
      </div>
    </>}
  </Card>
}

/** This island's own story: what to do next, and where. */
export function IslandAdventure({ world, player, suggest }: PanelProps) {
  const current = meIn(world, player).place
  const island = islandAt(current)
  const story = islandStories[island]
  // Islands told as a chapter show the chapter card instead.
  if (!story || chapterHere(world, island)) return null
  const stage = world.islandTasks?.[island]?.stage
  const step = stage === 'active' ? 1 : stage === 'found' ? 2 : 0
  const settled = stage === 'done' || stage === 'closed'
  const destination = step === 1 ? story.search : story.meeting
  const command = current === destination ? story.samples[step] : '前往' + locations[destination]
  const detail = stage === 'done' ? story.close
    : stage === 'closed' ? '這件事已經落幕，由別人了結了。'
    : stage === 'found' ? '搜索完成。回' + locations[story.meeting] + '找' + npcs[story.guide] + '。'
    : stage === 'active' ? story.lead : '可以到' + locations[story.meeting] + (npcPlace(world, story.guide) === story.meeting ? '找' + npcs[story.guide] : '') + '接委託。'
  const state = stage === 'done' ? '已完成' : stage === 'closed' ? '已落幕' : stage === 'found' ? '待回報' : stage === 'active' ? '進行中' : '委託'
  return <Card title={story.title} tone={settled ? 'quiet' : undefined} meta={<Pill tone={stage === 'done' ? 'on' : settled ? undefined : 'gold'}>{state}</Pill>}>
    <p className={settled ? 'hint' : undefined}>{detail}</p>
    {!settled && <button type="button" className="light" onClick={() => suggest(command)}>{command}</button>}
  </Card>
}

/**
 * The island's two kinds of crews: the guard crew the party must beat itself to sail on, and the story's own crews,
 * which the party or the Straw Hats may beat (those drop devil fruits and change what happens next).
 */
export function GatePanel({ world, player, suggest }: PanelProps) {
  if (world.mode === 'strawhat') return null
  const c = meIn(world, player)
  const island = islandAt(c.place)
  const gate = gateCrews[island]
  if (!gate) return null
  const beaten = gateOpen(world, island)
  const port = islands[island].port
  const fighting = !!world.combat
  const story = Object.values(crews).filter(crew => crew.captain !== 'luffy' && bossDefeats[crew.captain] && (place => !!place && islandAt(place) === island)(npcPlace(world, crew.captain)))
  const levels = party(world).map(m => m.character!.level)
  const lowest = Math.min(...levels)
  return <Card title="守關海賊團" tone={beaten ? 'quiet' : undefined}
    meta={beaten ? <Pill tone="on">已打倒</Pill> : <Pill tone={lowest >= gate.level ? 'on' : 'gold'}>建議 {gate.level} 級</Pill>}>
    <p className="gate-name"><strong>{gate.crew}</strong><small>船長「{gate.title}」{gate.captain}</small></p>
    <p className={beaten ? 'hint' : undefined}>{beaten ? '你們在守關戰打倒了他們，往下一座島的航路已經打開。主線裡的他們還在，要不要再打一次由你們決定。' : gate.text}</p>
    {!beaten && <>
      <p className="hint">{'打倒他們才能往下一座島（回頭的航線不受影響）。守關戰只負責開航路，不會改變劇情。'}{lowest < gate.level ? '隊伍裡最低的是 ' + lowest + ' 級，可以先「四處找架打」練等。' : ''}</p>
      <button type="button" className="light" disabled={fighting} onClick={() => suggest(c.place === port ? '挑戰守關海賊團' : '前往' + locations[port])}>
        {c.place === port ? '挑戰「' + gate.crew + '」' : '前往' + locations[port]}</button>
    </>}
    {story.length > 0 && <div className="story-crews">
      <h4>主線海賊團</h4>
      <ul>{story.map(crew => {
        const down = !!world.defeated?.includes(crew.captain as NpcId)
        return <li key={crew.name} data-down={down || undefined}><strong>{crew.name}</strong><small>{npcs[crew.captain]}{down ? '：已被打倒' : '：可以不打。你們或草帽一夥打倒都算；打倒會掉惡魔果實、改寫之後的劇情'}</small></li>
      })}</ul>
    </div>}
  </Card>
}

/** 「四處找架打」: training fights against foes of the party's level, and the level cap of the sea. */
export function TrainingPanel({ world, player, suggest }: PanelProps) {
  const c = meIn(world, player)
  // The further of the sea reached and the sea the party is in (a save can be ahead of its record).
  const here = seaOf(islandAt(c.place))
  const sea = world.frontier && ['east', 'paradise', 'newWorld'].indexOf(world.frontier) > ['east', 'paradise', 'newWorld'].indexOf(here) ? world.frontier : here
  const cap = capOf(c)
  const capped = c.level >= cap
  return <Card title="練等" meta={<Pill tone={capped ? 'gold' : undefined}>上限 {cap} 級</Pill>}>
    <p>四處找架打：遇到和隊伍等級相當的對手，打贏拿經驗值和貝里，有時還會撿到繃帶、帶骨肉或傷藥。重複打也不會變少。</p>
    <p className="hint">{capped ? '你已經到' + seaNames[sea] + '的等級上限，經驗值會先存著，到下一片海時一次升上去。'
      : '目前在' + seaNames[sea] + '，等級上限 ' + cap + '。東海 ' + levelCaps.east + '、偉大航路前半段 ' + levelCaps.paradise + '、新世界 ' + levelCaps.newWorld + '。'}</p>
    <button type="button" className="light" disabled={!!world.combat || c.hp <= 0} onClick={() => suggest('四處找架打')}>四處找架打</button>
  </Card>
}

/** Something that happened on the way, waiting for the crew's choice since they landed. */
export function SeaEventPanel({ world, player, suggest }: PanelProps) {
  const pending = world.seaEvent
  const c = meIn(world, player)
  const event = pending && seaEvents.find(item => item.id === pending.id)
  if (!pending || !event || islandAt(c.place) !== pending.island) return null
  return <Card title="航海途中" tone="gold" meta={<Pill tone="gold">等你們決定</Pill>}>
    <p>{event.text}</p>
    <div className="sea-choices">{event.options.map((option, i) =>
      <button key={option.label} type="button" className="light" disabled={!!world.combat} onClick={() => suggest('選擇 ' + (i + 1))}>
        <strong>{i + 1}. {option.label}</strong>
        <small>{option.fight ? '會打一場' : option.check ? '要擲骰：' + (option.check.skill ?? '屬性') + '，難度 ' + option.check.dc : '不用擲骰'}</small>
      </button>)}</div>
  </Card>
}

/** The port's bounty board: today's wanted people, what they did, the reward, and any condition. */
export function BoardPanel({ world, player, suggest }: PanelProps) {
  const c = meIn(world, player)
  const island = islandAt(c.place)
  if (islands[island].port !== c.place) return null
  const targets = boardTargets(world, island)
  return <Card title="賞金任務板" meta={targets.length + ' 張懸賞'}>
    {!targets.length && <p className="hint">今天的懸賞都被領走了，明天會貼新的。</p>}
    {targets.length > 0 && <ul className="board">{targets.map(target => <li key={target.id}>
      <span><strong>{target.name}</strong><small>{target.level} 級・{target.crime}</small>
        <small className="board-reward">賞金 {target.reward.toLocaleString('en-US')} 貝里{target.rule === 'alive' ? '・要活捉（用交涉逼他收手）' : target.rule === 'night' ? '・只在晚上 18:00～06:00 出沒' : ''}</small></span>
      <button type="button" className="light" disabled={!!world.combat} onClick={() => suggest('接下懸賞 ' + target.name)}>接下</button>
    </li>)}</ul>}
  </Card>
}

/** An island's chapter: the scene the party is at, its choices (how, how hard, what helps), what they found, and the ending. */
export function ChapterPanel(props: PanelProps) {
  // The island's small requests sit under its chapter (apps/web/stories.tsx).
  return <><ChapterCard {...props}/><RequestsCard {...props}/></>
}
function ChapterCard({ world, player, suggest }: PanelProps) {
  const c = meIn(world, player)
  const island = islandAt(c.place)
  const here = chapterHere(world, island)
  if (!here) return null
  const { chapter, state, scene } = here
  const marks = state?.marks ?? []
  const ending = state?.ending ? chapter.endings[state.ending] : undefined
  const step = Object.keys(chapter.scenes).indexOf(state?.scene ?? chapter.start) + 1
  const quiet = !!ending || here.closed || here.done || !!here.waiting
  // A choice is the party's: who picked what so far, and how many it takes (rules/consensus.ts).
  const size = party(world).length
  const picked = ballotNames(world as never, chapterKey(island, state?.scene ?? chapter.start))
  const mine = Object.entries(picked).find(([, names]) => names.includes(c.name))?.[0]
  return <Card title={chapter.title} tone={quiet ? 'quiet' : 'gold'}
    meta={<Pill tone={ending || here.done ? 'on' : quiet ? undefined : 'gold'}>{ending ? '結局：' + ending.title : here.closed ? '已落幕' : here.done ? '已完成' : here.waiting ? '尚未開始' : '章節 ' + step + '／' + Object.keys(chapter.scenes).length}</Pill>}>
    {here.closed && <p className="hint">你們來晚了，這件事已經由別人了結了。</p>}
    {here.done && <p className="hint">這座島的事，你們已經辦完了。</p>}
    {here.waiting && <p className="hint">島上現在還很平靜。{opensText(here.waiting)}以後，事情才會開始。</p>}
    {ending && <><p>{ending.text}</p>{(state?.log.length ?? 0) > 0 && <More label="你們走過的路"><ol className="chapter-log">{state!.log.map((line, i) => <li key={i}>{line}</li>)}</ol></More>}</>}
    {scene && <>
      <p className="chapter-scene"><strong>{scene.title}</strong>・{locations[scene.place]}</p>
      <p>{scene.text}</p>
      {marks.length > 0 && <p className="chapter-marks">{marks.map(mark => <span key={mark}>{markName(chapter, mark)}</span>)}</p>}
      {c.place !== scene.place
        ? <button type="button" className="light" onClick={() => suggest('前往' + locations[scene.place])}>前往{locations[scene.place]}</button>
        : <div className="sea-choices">{scene.choices.map((choice, i) => {
          const block = choiceBlock(world, c, choice, chapter, state)
          const dc = choice.check ? difficulty(choice, marks) : 0
          const voters = picked[i + 1] ?? []
          return <button key={choice.label} type="button" className="light" data-picked={Number(mine) === i + 1 || undefined}
            disabled={!!world.combat || (!!block && !voters.length)} onClick={() => suggest('選擇 ' + (i + 1))}>
            <strong><em className="how" data-how={choice.how}>{choice.how}</em>{i + 1}. {choice.label}</strong>
            <small>{block ?? (choice.fight ? '會打一場' + (choice.fight.npc ? '：' + npcs[choice.fight.npc] : '') : choice.check ? '難度 ' + dc + (dc < choice.check.dc ? '（線索讓它變容易了，原本 ' + choice.check.dc + '）' : '') : '不用擲骰')}
              {choice.cost ? '・要 ' + choice.cost.toLocaleString('en-US') + ' 貝里' : ''}</small>
            {size > 1 && voters.length > 0 && <small className="votes">{voters.join('、')}選這個・{voters.length}／{majority(size)} 票</small>}
          </button>
        })}</div>}
      {scene && c.place === scene.place && size > 1 && <p className="hint">選擇要全隊決定：過半數（{majority(size)} 人）點同一個選項才會執行。{mine ? '你投了第 ' + mine + ' 個，點別的選項可以改投。' : ''}</p>}
    </>}
  </Card>
}
