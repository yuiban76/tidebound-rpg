// What the party's blows did to each foe in one round, read back out of the round's result text with the same parser the
// fight tray uses (packages/world/strikes.ts). The foe cards show it: a damage number, gold for a critical hit, MISS.
import type { NpcId } from '../../packages/shared/protocol.ts'
import { strikesIn } from '../../packages/world/strikes.ts'
import type { Attacker } from '../../packages/world/strikes.ts'

export type FoeMark = { damage: number, crit: boolean, ko: boolean, missed: boolean }

/** Every foe the party struck at this round, by name. A foe both missed and hit counts as hit. */
export function foeMarks(text: string, party: Attacker[], lost?: Partial<Record<NpcId, true>>): Record<string, FoeMark> {
  const names = new Set(party.map(p => p.name))
  const marks: Record<string, FoeMark> = {}
  const mark = (foe: string) => (marks[foe] ??= { damage: 0, crit: false, ko: false, missed: false })
  for (const strike of strikesIn(text, party, lost)) {
    if (strike.side !== 'ours') continue
    const m = mark(strike.to)
    m.damage += strike.damage
    m.crit ||= strike.crit
    m.ko ||= strike.ko
  }
  for (const line of text.split('\n')) {
    const miss = /^(.+?)對(.+?)使出.*?未命中/.exec(line)
    if (miss && names.has(miss[1])) mark(miss[2]).missed = true
  }
  for (const m of Object.values(marks)) if (m.damage > 0) m.missed = false
  return marks
}
