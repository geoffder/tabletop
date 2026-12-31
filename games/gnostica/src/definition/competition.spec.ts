import { assert, GameResult, Prng, validateGameResult } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { KING, minorCard, Major, Suit } from '../model/cards.js'
import {
    EndReason,
    GnosticaGameStateValidator,
    type GnosticaProjectedState
} from '../model/gameState.js'
import { Facing } from '../model/pyramids.js'
import { ActionType } from './actions.js'
import { Repetition, Sides } from './config.js'
import { GnosticaRuntime } from './runtime.js'
import { MachineState } from './states.js'
import {
    actionBase,
    chooseAction,
    createGame,
    engine,
    execute,
    type GnosticaGame,
    hydrate,
    MASTER_SEED,
    playerIdsFor
} from './tests/playthrough.js'
import { pyramid, Table } from './tests/position.js'

function rotations(playerIds: readonly string[]): string[][] {
    return playerIds.map((_, offset) => [...playerIds.slice(offset), ...playerIds.slice(0, offset)])
}

function start(game: GnosticaGame, playerIds: string[]) {
    return engine.startGame(game, { masterSeed: MASTER_SEED, startingPositions: { playerIds } })
}

// The colours in the order an assigned seating puts them: every player's first colour, then a
// two-colour player's second.
function expectedSeats(state: GnosticaProjectedState, order: readonly string[]): number[] {
    const colours = (playerId: string) =>
        state.factions.filter((faction) => faction.playerId === playerId).map((f) => f.id)
    const rounds = Math.max(...order.map((playerId) => colours(playerId).length))
    return Array.from({ length: rounds }, (_, round) =>
        order.map((playerId) => colours(playerId)[round])
    )
        .flat()
        .filter((factionId) => factionId !== undefined)
}

function withBidHands(state: GnosticaProjectedState, hand: (index: number) => number) {
    state.factions.forEach((faction, index) => {
        faction.hand = [hand(index)]
        faction.handCount = 1
    })
    return state
}

function bidAll(game: GnosticaGame, state: GnosticaProjectedState) {
    let after = state
    for (const faction of state.factions) {
        const bid = {
            ...actionBase(game, faction.playerId),
            type: ActionType.Bid,
            factionId: faction.id,
            cardId: faction.hand?.[0]
        }
        after = execute(game, after, bid)
    }
    return after
}

const SUITS = [Suit.Cups, Suit.Rods, Suit.Discs, Suit.Swords]

function cardOfSuit(index: number, rank: number): number {
    const suit = SUITS[index % SUITS.length]
    assert(suit !== undefined, 'A suit')
    return minorCard(suit, rank)
}

type Setup = { players: number; config: Record<string, string | boolean> }

const SETUPS = [2, 3, 4, 5, 6].flatMap((players): Setup[] => [
    { players, config: {} },
    { players, config: { starWheel: true } },
    { players, config: { minorStartingBoard: true } },
    ...(players === 2 ? [{ players, config: { sides: Sides.TwoColours } }] : []),
    ...(players === 4 || players === 6 ? [{ players, config: { sides: Sides.Teams } }] : [])
])

describe.each(SETUPS)('Gnostica tournaments: $players players, $config', ({ players, config }) => {
    it('seats players by the assignment and deals as an unassigned game does', () => {
        const game = createGame(config, playerIdsFor(players))
        const uninitialized = engine.generateUninitializedState(game, MASTER_SEED)
        const initialize = (playerIds?: string[]) =>
            GnosticaRuntime.initializer
                .initializeGameState(
                    game,
                    structuredClone(uninitialized),
                    playerIds ? { playerIds } : undefined
                )
                .dehydrate()
        const withoutSeating = (state: GnosticaProjectedState) => ({
            ...state,
            turnManager: undefined,
            factions: state.factions.map((faction) => ({ ...faction, team: undefined }))
        })
        const normal = initialize()
        expect(initialize(normal.turnManager.turnOrder)).toEqual(normal)
        for (const order of rotations([...normal.turnManager.turnOrder].reverse())) {
            const assigned = initialize(order)
            expect(initialize(order)).toEqual(assigned)
            assert(GnosticaGameStateValidator.Check(assigned), 'Setup must be canonical')
            expect(assigned.turnManager.turnOrder).toEqual(order)
            expect(hydrate(assigned).seats).toEqual(expectedSeats(assigned, order))
            expect(withoutSeating(assigned)).toEqual(withoutSeating(normal))
            for (const faction of assigned.factions) {
                const seat = order.indexOf(faction.playerId)
                const team = config.sides === undefined ? faction.id : seat % 2
                expect(faction.team).toBe(team)
            }
        }
    })

    it('leaves the first turn to the bid, breaking ties by the assigned seating', () => {
        const game = createGame(config, playerIdsFor(players))
        for (const order of rotations(game.players.map((player) => player.id).reverse())) {
            const { initialState } = start(game, order)
            expect(initialState.machineState).toBe(MachineState.Bidding)
            const leader = order[1]
            assert(leader !== undefined, 'A second seat')
            // The leader's first colour bids the World, and every other colour a two.
            const bids = withBidHands(initialState, (index) => {
                const faction = initialState.factions[index]
                const leads = faction?.playerId === leader && faction.playerSeat === 0
                return leads ? Major.World : cardOfSuit(index, 2)
            })
            const after = bidAll(game, bids)
            expect(after.turnManager.turnOrder).toEqual([...order.slice(1), ...order.slice(0, 1)])
            const seats = hydrate(after).seats
            expect(after.factions.find((f) => f.id === seats[0])?.playerId).toBe(leader)
        }
    })
})

describe('Gnostica tournament results', () => {
    it.each<Setup>([
        { players: 2, config: {} },
        { players: 2, config: { sides: Sides.TwoColours } },
        { players: 4, config: { sides: Sides.Teams } },
        { players: 3, config: { starWheel: true } }
    ])(
        'declares a valid result for a game won ($players players, $config)',
        ({ players, config }) => {
            const game = createGame(config, playerIdsFor(players))
            const order = game.players.map((player) => player.id).reverse()
            const winners: string[][] = []
            for (let seed = 1; seed <= 10 && winners.length === 0; seed++) {
                const random = new Prng({ seed, invocations: 0 }).random
                let state = start(game, order).initialState
                for (
                    let step = 0;
                    step < 4000 && state.machineState !== MachineState.EndOfGame;
                    step++
                ) {
                    const action = chooseAction(game, state, random)
                    assert(action !== undefined, `An action in ${state.machineState}`)
                    state = execute(game, state, action)
                }
                if (state.result !== GameResult.Win) continue
                assert(GnosticaGameStateValidator.Check(state), 'A finished game is canonical')
                expect(() => validateGameResult(state)).not.toThrow()
                winners.push(state.winningPlayerIds)
            }
            expect(winners).toHaveLength(1)
        }
    )

    it('shares a repetition draw among the players still in the game', () => {
        const table = Table.at({
            config: { repetition: Repetition.Draw },
            pyramids: [pyramid(0, 0, 0), pyramid(15, 1, 1)]
        })
        const flip = (pieceId: number, facing: Facing) => table.orient(pieceId, facing).endTurn()
        for (let round = 0; round < 2; round++) {
            flip(0, Facing.North)
            flip(15, Facing.North)
            flip(0, Facing.Up)
            flip(15, Facing.Up)
        }
        expect(table.state.endReason).toBe(EndReason.Repetition)
        expect(table.state.result).toBe(GameResult.Draw)
        expect(() => validateGameResult(table.state)).not.toThrow()
        expect(table.state.winningPlayerIds.toSorted()).toEqual(playerIdsFor(2))
    })

    it.each<Setup>([
        { players: 3, config: {} },
        { players: 2, config: { sides: Sides.TwoColours } },
        { players: 4, config: { sides: Sides.Teams } }
    ])(
        'shares the bidding running out among every player ($players players, $config)',
        ({ players, config }) => {
            const game = createGame(config, playerIdsFor(players))
            const order = game.players.map((player) => player.id).reverse()
            const state = withBidHands(start(game, order).initialState, (index) =>
                cardOfSuit(index, KING)
            )
            const after = bidAll(game, state)
            expect(after.endReason).toBe(EndReason.BiddingExhausted)
            expect(after.result).toBe(GameResult.Draw)
            expect(() => validateGameResult(after)).not.toThrow()
            expect(after.winningPlayerIds.toSorted()).toEqual(order.toSorted())
        }
    )
})
