import { assert } from '@tabletop/common'
import { MachineState } from '../states.js'
import { ALL_CARDS, type CardId, cardsOf, type Emblem } from '../../model/cards.js'
import { type LineId, LINES, type PointId, spaceOf, type SpaceId } from '../../model/geometry.js'
import {
    ACTIONS_PER_TURN,
    AlexandrosGameStateValidator,
    type AlexandrosProjectedState
} from '../../model/gameState.js'
import { createGame, playerIdsFor, startGame } from './playthrough.js'

// A space or point by its column and row on the map.
export function at(x: number, y: number): number {
    return y * 32 + x
}

export function strip(row: number, from: number, to: number): SpaceId[] {
    return Array.from({ length: to - from + 1 }, (_, index) => at(from + index, row))
}

// The lines that part some spaces from the rest of the map.
export function wallsRound(spaces: readonly SpaceId[]): LineId[] {
    return spaces
        .flatMap((space) => [...spaceOf(space).lines])
        .filter((line) => {
            const sides = LINES.find(({ id }) => id === line)?.spaces ?? []
            return sides.length === 2 && sides.some((side) => !spaces.includes(side))
        })
}

export type Seat = { hand?: Emblem[]; guards?: SpaceId[]; score?: number }

// A started game rearranged: each seat's hand by emblem, its guards and score. Cards not given out
// make up the deck.
export function position({
    seats,
    market = [],
    walls = [],
    alexander,
    acting = true,
    actionsLeft = ACTIONS_PER_TURN,
    discarded
}: {
    seats: Seat[]
    market?: Emblem[]
    walls?: LineId[]
    alexander?: PointId
    acting?: boolean
    actionsLeft?: number
    // Leaves this many cards in the deck and puts the rest in the discards.
    discarded?: { deckKeeps: number }
}) {
    const playerIds = playerIdsFor(seats.length)
    const started = startGame(createGame(playerIds), undefined, playerIds)
    const state = structuredClone(started.state)
    const pool: CardId[] = [...ALL_CARDS]
    const deal = (emblem: Emblem): CardId => {
        const [card] = cardsOf(pool, emblem)
        assert(card !== undefined, `A ${emblem} card is left`)
        pool.splice(pool.indexOf(card), 1)
        return card
    }
    state.players = state.players.map((player, seat) => {
        const { hand = [], guards = [], score = 0 } = seats[seat] ?? {}
        const cards = hand.map(deal)
        return {
            ...player,
            score,
            hand: cards,
            handCount: cards.length,
            guards: guards.map((spaceId, id) => ({ id, spaceId }))
        }
    })
    state.market = [
        market[0] === undefined ? (pool.pop() ?? null) : deal(market[0]),
        market[1] === undefined ? (pool.pop() ?? null) : deal(market[1])
    ]
    const deck = discarded ? pool.splice(0, discarded.deckKeeps) : pool.splice(0)
    state.deck = { items: deck, remaining: deck.length }
    state.discard = pool
    state.walls = [...new Set(walls)]
    if (alexander !== undefined) state.alexander = alexander
    state.machineState = acting ? MachineState.Acting : MachineState.Marching
    state.actionsLeft = actionsLeft
    assert(AlexandrosGameStateValidator.Check(state), 'The position is canonical')
    const arranged: AlexandrosProjectedState = state
    return { game: started.game, state: arranged }
}
