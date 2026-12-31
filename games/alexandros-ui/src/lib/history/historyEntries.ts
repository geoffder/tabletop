import { type GameAction, isCallGameAction } from '@tabletop/common'
import {
    type Emblem,
    emblemOf,
    isDrawCard,
    isEndTurn,
    isLevyTaxes,
    isMarch,
    isOccupy,
    isRecallGuard,
    isTakeCard
} from '@tabletop/alexandros'

export type HistoryStep =
    | { kind: 'march'; emblem: Emblem; fromHand: boolean; walls: number }
    | { kind: 'draw'; emblem?: Emblem }
    | { kind: 'take'; emblem: Emblem }
    | {
          kind: 'occupy'
          value: number
          guards: number
          cards: readonly Emblem[]
          ousted?: { playerId: string; given: readonly Emblem[] }
      }
    | {
          kind: 'levy'
          emblem: Emblem
          incomes: readonly { playerId: string; amount: number }[]
      }
    | { kind: 'recall' }
    | { kind: 'end' }

type Span = { id: string; firstIndex: number; lastIndex: number }

// A player's turn, growing as its actions arrive.
export type TurnEntry = Span & { kind: 'turn'; playerId: string; steps: HistoryStep[] }
// A game called, conceded or ended as stalled.
export type CallEntry = Span & { kind: 'call'; action: GameAction }
export type HistoryEntry = TurnEntry | CallEntry

export function historyStep(action: GameAction): HistoryStep | undefined {
    if (isMarch(action)) {
        return {
            kind: 'march',
            emblem: emblemOf(action.cardId),
            fromHand: action.metadata?.fromHand ?? false,
            walls: action.metadata?.built.length ?? 0
        }
    }
    if (isDrawCard(action)) {
        const drawn = action.metadata?.drawn
        return { kind: 'draw', ...(drawn === undefined ? {} : { emblem: emblemOf(drawn) }) }
    }
    if (isTakeCard(action)) return { kind: 'take', emblem: emblemOf(action.cardId) }
    if (isOccupy(action)) {
        const ousted = action.metadata?.ousted
        return {
            kind: 'occupy',
            value: action.metadata?.value ?? 0,
            guards: action.guardSpaceIds.length,
            cards: action.cardIds.map(emblemOf),
            ...(ousted
                ? {
                      ousted: {
                          playerId: ousted.playerId,
                          given: action.compensation.map(emblemOf)
                      }
                  }
                : {})
        }
    }
    if (isLevyTaxes(action)) {
        return {
            kind: 'levy',
            emblem: emblemOf(action.cardId),
            incomes: (action.metadata?.incomes ?? []).map(({ playerId, amount }) => ({
                playerId,
                amount
            }))
        }
    }
    if (isRecallGuard(action)) return { kind: 'recall' }
    if (isEndTurn(action)) return { kind: 'end' }
    return undefined
}

// Cards turned up at the end of a turn tell the reader nothing, so they have no line of their own.
export function historyEntries(actions: readonly GameAction[]): HistoryEntry[] {
    const entries: HistoryEntry[] = []
    actions.forEach((action, index) => {
        const span = { id: action.id, firstIndex: index, lastIndex: index }
        if (isCallGameAction(action)) {
            entries.push({ ...span, kind: 'call', action })
            return
        }
        const previous = entries.at(-1)
        const step = historyStep(action)
        const { playerId } = action
        if (step === undefined || playerId === undefined) {
            if (previous?.kind === 'turn') previous.lastIndex = index
            return
        }
        if (previous?.kind === 'turn' && previous.playerId === playerId && step.kind !== 'march') {
            previous.steps.push(step)
            previous.lastIndex = index
            return
        }
        entries.push({ ...span, kind: 'turn', playerId, steps: [step] })
    })
    return entries
}
