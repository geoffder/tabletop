import { describe, expect, it } from 'vitest'
import { assert, validateGameResult } from '@tabletop/common'
import { MinoaRuntime } from './runtime.js'
import { HydratedMinoaGameState, MinoaGameStateValidator } from '../model/gameState.js'
import { FirstPlayer } from './config.js'
import { SEAT_COLORS } from '../model/sticks.js'
import {
    createGame,
    engine,
    execute,
    legalActions,
    MASTER_SEED,
    playToEnd
} from './tests/playthrough.js'

const SEATS = ['p1', 'p2', 'p3', 'p4']
// P1's user created the game, so Creator and Opponent name a seat the assignment must override.
const owner = {
    ownerId: 'owner',
    userIds: { p1: 'owner', p2: 'guest2', p3: 'guest3', p4: 'guest4' }
}

const rotations = (ids: string[]) =>
    ids.map((_, shift) => [...ids.slice(shift), ...ids.slice(0, shift)].reverse())

describe.each(Object.values(FirstPlayer))('Minoa tournaments, first player %s', (firstPlayer) => {
    const options = { firstPlayer, ...owner }

    describe.each([2, 3, 4])('with %i players', (count) => {
        const ids = SEATS.slice(0, count)

        it('seats the players in the assigned order, red first', () => {
            const game = createGame(ids, options)
            for (const order of rotations(ids)) {
                const { initialState } = engine.startGame(game, {
                    masterSeed: MASTER_SEED,
                    startingPositions: { playerIds: order }
                })
                expect(initialState.turnManager.turnOrder).toEqual(order)
                expect(initialState.activePlayerIds).toEqual([order[0]])
                expect(initialState.players.map((player) => player.sticks)).toEqual(
                    SEAT_COLORS.slice(0, count)
                )
                const [first] = legalActions(game, initialState)
                expect(execute(game, initialState, first).activePlayerIds).toEqual([order[1]])
            }
        })

        it('leaves the ordinary seeded setup unchanged apart from who sits where', () => {
            const game = createGame(ids, options)
            const uninitialized = engine.generateUninitializedState(game, MASTER_SEED)
            const initialize = (playerIds?: string[]) =>
                MinoaRuntime.initializer
                    .initializeGameState(
                        game,
                        structuredClone(uninitialized),
                        playerIds ? { playerIds } : undefined
                    )
                    .dehydrate()
            const normal = initialize()
            for (const order of rotations(ids)) {
                const assigned = initialize(order)
                assert(MinoaGameStateValidator.Check(assigned), 'Setup must be canonical')
                expect(initialize(order)).toEqual(assigned)
                expect(assigned.turnManager.turnOrder).toEqual(order)
                expect({
                    ...assigned,
                    turnManager: normal.turnManager,
                    activePlayerIds: normal.activePlayerIds,
                    players: assigned.players.map((player, seat) => ({
                        ...player,
                        playerId: normal.players[seat].playerId
                    }))
                }).toEqual(normal)
            }
        })

        it('finishes an assigned game with a valid result and side scores', () => {
            const game = createGame(ids, options)
            const { initialState } = engine.startGame(game, {
                masterSeed: MASTER_SEED,
                startingPositions: { playerIds: [...ids].reverse() }
            })
            const finished = playToEnd(game, initialState, 7)
            assert(MinoaGameStateValidator.Check(finished), 'The finished state must be canonical')
            expect(() => validateGameResult(finished)).not.toThrow()
            const state = new HydratedMinoaGameState(finished)
            expect(MinoaRuntime.scoring?.finalScores(finished)).toEqual(
                Object.fromEntries(ids.map((id) => [id, state.sideScoreOf(id)]))
            )
            const best = Math.max(...ids.map((id) => state.sideScoreOf(id)))
            expect(finished.winningPlayerIds.toSorted()).toEqual(
                ids.filter((id) => state.sideScoreOf(id) === best).toSorted()
            )
        })
    })
})
