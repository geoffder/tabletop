import { describe, expect, it } from 'vitest'
import { assert, validateGameResult } from '@tabletop/common'
import { KingIsDeadGameStateValidator, type KingIsDeadProjectedState } from '../model/gameState.js'
import { ActionType } from './actions.js'
import { KingIsDeadColors } from './colors.js'
import { KingIsDeadRuntime } from './runtime.js'
import {
    createGame,
    MASTER_SEED,
    playerIdsFor,
    playToEnd,
    run,
    startGame,
    userAction
} from './tests/playthrough.js'

function rotations(playerIds: string[]): string[][] {
    return playerIds.map((_, shift) => [...playerIds.slice(shift), ...playerIds.slice(0, shift)])
}

// Every seat's own things, by seat rather than by player.
function bySeat(state: KingIsDeadProjectedState) {
    const { id: _, ...rest } = state
    return {
        ...rest,
        activePlayerIds: state.activePlayerIds.map((id) => state.turnManager.turnOrder.indexOf(id)),
        turnManager: undefined,
        players: state.turnManager.turnOrder.map((id) => {
            const seat = state.players.find((player) => player.playerId === id)
            return { ...seat, playerId: undefined }
        })
    }
}

const tables = [2, 3, 4].flatMap((count) =>
    [false, true].map((cunningActions) => ({ count, cunningActions }))
)

describe.each(tables)(
    'a tournament table of $count, cunning actions $cunningActions',
    ({ count, cunningActions }) => {
        const playerIds = playerIdsFor(count)
        const config = { cunningActions }

        it('starts the player in seat one, and the rest follow in order', () => {
            for (const order of [...rotations(playerIds), playerIds.toReversed()]) {
                const started = startGame(createGame(playerIds, config), MASTER_SEED, order)
                let { state } = started
                expect(state.turnManager.turnOrder).toEqual(order)
                expect(state.players.map(({ playerId }) => playerId)).toEqual(order)
                expect(state.players.map(({ color }) => color)).toEqual(
                    KingIsDeadColors.slice(0, count)
                )
                for (const playerId of order) {
                    expect(state.activePlayerIds).toEqual([playerId])
                    const pass = userAction(started.game, playerId, { type: ActionType.Pass })
                    state = run(started.game, state, pass).updatedState
                }
                expect(state.activePlayerIds).toEqual([order[0]])
            }
        })

        it('leaves the seeded setup as it is, whoever sits where', () => {
            const game = createGame(playerIds, config)
            const ordinary = bySeat(startGame(game).state)
            for (const order of rotations(playerIds)) {
                const { state } = startGame(game, MASTER_SEED, order)
                assert(KingIsDeadGameStateValidator.Check(state), 'Setup is canonical')
                expect(bySeat(state)).toEqual(ordinary)
            }
        })

        it('finishes with a valid result, one for each winner', () => {
            const { game, state } = startGame(
                createGame(playerIds, config),
                MASTER_SEED,
                playerIds.toReversed()
            )
            const finished = playToEnd(game, state, 7)
            assert(KingIsDeadGameStateValidator.Check(finished), 'The ending is canonical')
            expect(() => validateGameResult(finished)).not.toThrow()
            const scores = KingIsDeadRuntime.scoring.finalScores(finished)
            expect(Object.keys(scores).toSorted()).toEqual(playerIds)
            for (const [playerId, score] of Object.entries(scores)) {
                expect(score).toBe(finished.winningPlayerIds.includes(playerId) ? 1 : 0)
            }
        })
    }
)
