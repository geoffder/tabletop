import { type GameAction, isCallGameAction } from '@tabletop/common'
import {
    type Card,
    type Faction,
    type FactionCounts,
    factionOf,
    isPass,
    isPlayCard,
    isResolveStruggle,
    isSummonFollower,
    type Outcome,
    type Place,
    type PlayCard,
    type Region
} from '@tabletop/king-is-dead'

// Followers who went the same way together.
export type Passage = { factions: readonly Faction[]; from: Place; to: Place }

export type PlayTold = {
    card: Card
    // The card whose effect a spy took, and whose it was.
    copied?: { card: Card; playerId: string }
    passages: readonly Passage[]
    negotiation?: PlayCard['negotiation']
}

export type SummonTold = { faction: Faction; region: Region }

type Span = { id: string; firstIndex: number; lastIndex: number }

// A card and the summons after it, which joins once it is made.
export type TurnEntry = Span & {
    kind: 'turn'
    playerId: string
    play?: PlayTold
    summon?: SummonTold
}
// Passes made one after another.
export type PassEntry = Span & { kind: 'passes'; playerIds: string[] }
export type StruggleEntry = Span & {
    kind: 'struggle'
    place: number
    region: Region
    outcome: Outcome
    counts: FactionCounts
}
// A game called, conceded or ended as stalled.
export type CallEntry = Span & { kind: 'call'; action: GameAction }
export type HistoryEntry = TurnEntry | PassEntry | StruggleEntry | CallEntry

function playTold(action: PlayCard): PlayTold {
    const passages: Passage[] = []
    for (const { followerId, from, to } of action.metadata?.transfers ?? []) {
        const together = passages.findIndex((passage) => passage.from === from && passage.to === to)
        const known = passages[together]
        const faction = factionOf(followerId)
        if (known) passages[together] = { ...known, factions: [...known.factions, faction] }
        else passages.push({ factions: [faction], from, to })
    }
    const { card, spiedPlayerId, negotiation, metadata } = action
    return {
        card,
        passages,
        ...(spiedPlayerId !== undefined && metadata
            ? { copied: { card: metadata.effect, playerId: spiedPlayerId } }
            : {}),
        ...(negotiation ? { negotiation } : {})
    }
}

// `decided` is how many regions were decided before the first of the actions.
export function historyEntries(actions: readonly GameAction[], decided = 0): HistoryEntry[] {
    const entries: HistoryEntry[] = []
    let struggles = decided
    actions.forEach((action, index) => {
        const span = { id: action.id, firstIndex: index, lastIndex: index }
        const previous = entries.at(-1)
        const { playerId } = action
        if (isCallGameAction(action)) {
            entries.push({ ...span, kind: 'call', action })
        } else if (isPlayCard(action)) {
            entries.push({
                ...span,
                kind: 'turn',
                playerId: action.playerId,
                play: playTold(action)
            })
        } else if (isSummonFollower(action) && action.metadata) {
            const summon = {
                faction: factionOf(action.followerId),
                region: action.metadata.region
            }
            if (previous?.kind === 'turn' && previous.playerId === playerId && !previous.summon) {
                previous.summon = summon
                previous.lastIndex = index
            } else {
                entries.push({ ...span, kind: 'turn', playerId: action.playerId, summon })
            }
        } else if (isPass(action)) {
            if (previous?.kind === 'passes') {
                previous.playerIds.push(action.playerId)
                previous.lastIndex = index
            } else {
                entries.push({ ...span, kind: 'passes', playerIds: [action.playerId] })
            }
        } else if (isResolveStruggle(action) && action.metadata) {
            struggles += 1
            entries.push({ ...span, kind: 'struggle', place: struggles, ...action.metadata })
        }
    })
    return entries
}

// The card that lies beside the prompt: the last one played, until a struggle has been resolved
// since.
export function latestPlay(actions: readonly GameAction[]): PlayTold | undefined {
    const latest = actions.findLast((action) => isPlayCard(action) || isResolveStruggle(action))
    return isPlayCard(latest) ? playTold(latest) : undefined
}
