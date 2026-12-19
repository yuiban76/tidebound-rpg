// Everything a fight round's text says happened, not only the blows that did damage: misses, guarding and the counter
// that follows, Conqueror's haki, bandaging, a logia body made solid, a blow's splash, a boss turning (【轉折】), a boss's
// words, persuasion, smoke and running away. Read in the order the text tells it, for the fight tray to play.
// Presentation only: the rules have already decided everything.
import type { NpcId } from '../shared/protocol.ts'
import { strikesIn, untagged } from './strikes.ts'
import type { Attacker, Effect, Strike } from './strikes.ts'

type Side = Strike['side']
export type Act =
  | (Strike & { kind: 'blow' | 'counter' })
  | { kind: 'miss', from: string, to: string, side: Side, effect: Effect, move?: string, power: number }
  | { kind: 'guard', from: string }
  | { kind: 'conqueror', from: string, felled: string[], awed: string[], held: string[] }
  | { kind: 'heal', from: string, to: string, hp: number }
  | { kind: 'soak', from: string, to: string, tool: 'water' | 'dial', worked: boolean }
  | { kind: 'splash', to: string[], damage: number, felled: string[] }
  | { kind: 'phase', text: string }
  | { kind: 'talk', from: string, text: string }
  | { kind: 'persuade', from: string, to: string, worked: boolean }
  | { kind: 'smoke', from: string }
  | { kind: 'blind', from: string, to: string }
  | { kind: 'flee', from: string }
export type ActKind = Act['kind']

const roll = '，D20 (\\d+)，合計 -?\\d+／-?\\d+'
const names = (list: string) => list.split('、').map(name => name.replace(/（.*?）$/, '').trim()).filter(Boolean)

/** The blow a missed swing would have been, so a miss looks like the move that was tried. */
function swing(line: string, players: Attacker[], lost?: Partial<Record<NpcId, true>>) {
  return strikesIn(line, players, lost)[0]
}

/** Every act of a round, in the order its text tells them. */
export function actsIn(text: string, players: Attacker[], lost?: Partial<Record<NpcId, true>>): Act[] {
  const lines = untagged(text)
  const out: Act[] = []
  lines.forEach((line, i) => {
    // Blows that did damage: the tray's own parser, given the next line too so it sees who fell.
    const alone = strikesIn(line, players, lost)
    if (alone.length) {
      // A counter from guard is a blow too; it is told apart so the tray can show the guard it came from.
      const kind = line.includes('擋下攻擊順勢反擊') ? 'counter' as const : 'blow' as const
      out.push(...strikesIn(line + '\n' + (lines[i + 1] ?? ''), players, lost).slice(0, alone.length).map(strike => ({ ...strike, kind })))
      return
    }
    let m: RegExpExecArray | null
    // Misses: what would have hit is rebuilt from the same words with a token of damage, then marked as a miss.
    m = new RegExp('^(.+?)對(.+?)使出(.+?)' + roll + '，未命中').exec(line)
    if (m) {
      const blow = swing(m[1] + '對' + m[2] + '使出' + m[3] + '，D20 ' + m[4] + '，合計 0／0，傷害 1。', players, lost)
      if (blow) out.push({ kind: 'miss', from: blow.from, to: blow.to, side: blow.side, effect: blow.effect, move: blow.move, power: blow.power })
      return
    }
    m = new RegExp('^(.+?)使出(.+)攻擊(.+?)' + roll + '，未命中').exec(line)
    if (m) {
      const blow = swing(m[1] + '使出' + m[2] + '攻擊' + m[3] + '，D20 ' + m[4] + '，合計 0／0，傷害 1。', players, lost)
      if (blow) out.push({ kind: 'miss', from: blow.from, to: blow.to, side: blow.side, effect: blow.effect, move: blow.move, power: blow.power })
      return
    }
    m = new RegExp('^(.+?)反擊(.+?)' + roll + '(?:，.*?)?，未命中').exec(line)
    if (m) {
      const blow = swing(m[1] + '反擊' + m[2] + '，D20 ' + m[3] + '，合計 0／0，傷害 1。', players, lost)
      if (blow) out.push({ kind: 'miss', from: blow.from, to: blow.to, side: blow.side, effect: blow.effect, move: blow.move, power: blow.power })
      return
    }
    m = /^(.+?)擺出防守架勢。/.exec(line)
    if (m) return out.push({ kind: 'guard', from: m[1] })
    m = /^(.+?)放出了霸王色霸氣！(.*)$/.exec(line)
    if (m) {
      const rest = m[2]
      const part = (pattern: RegExp) => { const found = pattern.exec(rest); return found ? names(found[1]) : [] }
      return out.push({ kind: 'conqueror', from: m[1], felled: part(/(?:^|。)([^。]+?)當場昏了過去/), awed: part(/(?:^|。)([^。]+?)被震懾得動彈不得/), held: part(/(?:^|。)([^。]+?)頂住了霸氣/) })
    }
    m = /^(.+?)替(.+?)包紮，目前 HP (\d+)。/.exec(line)
    if (m) return out.push({ kind: 'heal', from: m[1], to: m[2] === '自己' ? m[1] : m[2], hp: Number(m[3]) })
    m = /^(.+?)(把水潑向|用衝擊貝震向)(.+?)(！他的身體變得實在|，沒有任何效果)/.exec(line)
    if (m) return out.push({ kind: 'soak', from: m[1], to: m[3], tool: m[2].includes('水') ? 'water' : 'dial', worked: m[4].startsWith('！') })
    m = /^(.*?)波及(.+?)，各受 (\d+) 點傷害。/.exec(line)
    if (m) return out.push({ kind: 'splash', to: names(m[2]), damage: Number(m[3]), felled: names(m[2]).filter(name => m![2].includes(name + '（倒下）')) })
    m = /^【轉折】(.+)$/.exec(line)
    if (m) return out.push({ kind: 'phase', text: m[1] })
    m = /^【(?!草帽一夥|轉折)(.+?)】「(.+)」$/.exec(line)
    if (m) return out.push({ kind: 'talk', from: m[1], text: m[2] })
    m = /^(.+?)勸(.+?)住手：說服 D20 \d+，合計 -?\d+／-?\d+，(.+?)。/.exec(line)
    if (m) return out.push({ kind: 'persuade', from: m[1], to: m[2], worked: m[3].endsWith('收手了') })
    m = /^(.+?)把煙霧彈摔在地上/.exec(line)
    if (m) return out.push({ kind: 'smoke', from: m[1] })
    m = /^(.+?)把火藥星砸在(.+?)臉上/.exec(line)
    if (m) return out.push({ kind: 'blind', from: m[1], to: m[2] })
    m = /^(.+?)撤到.+?。$/.exec(line)
    if (m) return out.push({ kind: 'flee', from: m[1] })
  })
  return out
}

/** The round number the text opens with, if it says one. */
export const roundOf = (text: string) => Number(/第 (\d+) 回合/.exec(text)?.[1]) || undefined

/**
 * Who each act involves and, where the act itself says it, on which side: a blow's striker is on its side and the one
 * struck on the other; whoever bandages, persuades, throws water or uses Conqueror's haki is ours, and whom they aim at
 * a foe's. A guard, smoke, running away and a boss's words do not say; the tray decides those by name.
 */
export function sidesOf(act: Act): { name: string, side?: 'ours' | 'foe' }[] {
  const other = (side: Side) => side === 'ours' ? 'foe' as const : 'ours' as const
  switch (act.kind) {
    case 'blow': case 'counter': case 'miss': return [{ name: act.from, side: act.side }, { name: act.to, side: other(act.side) }]
    case 'heal': return [{ name: act.from, side: 'ours' }, { name: act.to, side: 'ours' }]
    case 'soak': case 'persuade': case 'blind': return [{ name: act.from, side: 'ours' }, { name: act.to, side: 'foe' }]
    case 'conqueror': return [{ name: act.from, side: 'ours' }, ...[...act.felled, ...act.awed, ...act.held].map(name => ({ name, side: 'foe' as const }))]
    case 'splash': return act.to.map(name => ({ name, side: 'foe' as const }))
    default: return actorsOf(act).map(name => ({ name }))
  }
}

/** Who each act involves, for the tray to know whom to show. */
export function actorsOf(act: Act): string[] {
  switch (act.kind) {
    case 'blow': case 'counter': case 'miss': case 'heal': case 'soak': case 'persuade': case 'blind': return [act.from, act.to]
    case 'conqueror': return [act.from, ...act.felled, ...act.awed, ...act.held]
    case 'splash': return act.to
    case 'phase': return []
    default: return [act.from]
  }
}

/**
 * At most `limit` acts to play, order kept. Finishing blows, the players' own blows and the big moments (Conqueror's
 * haki, a boss turning) come first; a round of whiffs keeps only a few of them.
 */
export function pickActs(acts: Act[], players: string[], limit = 9) {
  if (acts.length <= limit) return acts
  const mine = (name: string) => players.includes(name)
  const weight = (act: Act) => {
    switch (act.kind) {
      case 'blow': case 'counter': return 4 + (act.ko ? 4 : 0) + (mine(act.from) ? 3 : 0) + (mine(act.to) ? 2 : 0) + (act.crit ? 1 : 0)
      case 'conqueror': case 'phase': return 12
      case 'heal': case 'soak': case 'smoke': return 8
      case 'miss': return mine(act.from) ? 3 : mine(act.to) ? 2 : 0
      default: return 5
    }
  }
  const keep = new Set([...acts].sort((a, b) => weight(b) - weight(a)).slice(0, limit))
  return acts.filter(act => keep.has(act))
}
