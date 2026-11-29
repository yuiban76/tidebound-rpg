// Choices the whole party makes together: a choice in an island chapter, and telling Luffy the crew is ready to sail.
// One click is one vote, and clicking another option moves it. The choice goes ahead once most of the party agrees
// (more than half of everyone in the party, connected or not); a party of one decides alone. Whoever first voted for
// the winning option makes it (they pay its cost, and the story names them).
import { party } from '../world/village.ts'
import type { Member, World } from '../world/village.ts'

/** Votes a choice needs in a party of this size: more than half. */
export const majority = (size: number) => Math.floor(size / 2) + 1

export type Ballot = NonNullable<World['choiceVotes']>[string]
export type VoteOutcome =
  | { carried: true, by: Member, votes: number, needed: number }
  | { carried: false, votes: number, needed: number }

/** Records `actor`'s vote for `option` on the choice `key`. When enough agree, the ballot is cleared and the choice is carried. */
export function castVote(world: World, actor: Member, key: string, option: number): VoteOutcome {
  const crew = party(world)
  const ballot: Ballot = ((world.choiceVotes ??= {})[key] ??= { picks: {}, first: {} })
  // People who left the party no longer count.
  for (const id of Object.keys(ballot.picks)) if (!crew.some(m => m.id === id)) delete ballot.picks[id]
  ballot.picks[actor.id] = option
  ballot.first[option] ??= actor.id
  const votes = crew.filter(m => ballot.picks[m.id] === option).length
  const needed = majority(crew.length)
  if (votes < needed) return { carried: false, votes, needed }
  delete world.choiceVotes![key]
  return { carried: true, by: crew.find(m => m.id === ballot.first[option]) ?? actor, votes, needed }
}

/** Takes `actor`'s vote back. Returns whether there was one. */
export function withdrawVote(world: World, actor: Member, key: string) {
  const ballot = world.choiceVotes?.[key]
  if (!ballot || ballot.picks[actor.id] === undefined) return false
  delete ballot.picks[actor.id]
  if (!Object.keys(ballot.picks).length) delete world.choiceVotes![key]
  return true
}

/** Drops ballots whose key starts with `prefix` except `keep` (a scene the party has moved past). */
export function dropBallots(world: World, prefix: string, keep?: string) {
  for (const key of Object.keys(world.choiceVotes ?? {})) if (key.startsWith(prefix) && key !== keep) delete world.choiceVotes![key]
}

/** Who has voted for what on a choice, for the page: option → the names of those who picked it. */
export function ballotNames(world: Pick<World, 'choiceVotes' | 'members'>, key: string): Record<number, string[]> {
  const ballot = world.choiceVotes?.[key]
  const out: Record<number, string[]> = {}
  if (!ballot) return out
  for (const m of world.members) {
    const option = ballot.picks[m.id]
    if (option !== undefined && m.character && !m.pendingJoin) (out[option] ??= []).push(m.character.name)
  }
  return out
}

/** The line shown when a vote is cast but the choice is not carried yet. */
export function waitingLine(who: string, what: string, outcome: Extract<VoteOutcome, { carried: false }>,
  how = '其他人點同一個選項表示同意，點別的選項就是投給別的。') {
  return who + '想' + what + '（' + outcome.votes + '／' + outcome.needed + ' 票）。' + how
}
