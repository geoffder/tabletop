import { describe, expect, it } from 'vitest'
import { assert, validateGameResult } from '@tabletop/common'
import { AlexandrosGameStateValidator, type AlexandrosProjectedState } from '../model/gameState.js'
import { AlexandrosColors } from './colors.js'
import { AlexandrosRuntime } from './runtime.js'
import { MachineState } from './states.js'
import {
    createGame,
    legalActions,
    MASTER_SEED,
    playerIdsFor,
    playToEnd,
    run,
    startGame
} from './tests/playthrough.js'

function rotations(playerIds: string[]): string[][] {
    return playerIds.map((_, shift) => [...playerIds.slice(shift), ...playerIds.slice(0, shift)])
}

// Every seat's own things, by seat rather than by player.
function bySeat(state: AlexandrosProjectedState) {
    return {
        ...state,
        activePlayerIds: state.activePlayerIds.map((id) => state.turnManager.turnOrder.indexOf(id)),
        turnManager: undefined,
        players: state.turnManager.turnOrder.map((id) => {
            const seat = state.players.find((player) => player.playerId === id)
            return { ...seat, playerId: undefined }
        })
    }
}

describe.each([2, 3, 4])('a tournament table of %i', (count) => {
    const playerIds = playerIdsFor(count)

    it('starts the player in seat one, and the rest follow in order', () => {
        for (const order of [...rotations(playerIds), playerIds.toReversed()]) {
            const { game, state: initial } = startGame(createGame(playerIds), MASTER_SEED, order)
            expect(initial.turnManager.turnOrder).toEqual(order)
            expect(initial.activePlayerIds).toEqual([order[0]])
            expect(
                order.map((id) => initial.players.find((player) => player.playerId === id)?.color)
            ).toEqual(AlexandrosColors.slice(0, count))

            let state: AlexandrosProjectedState = initial
            const turns: (string | undefined)[] = []
            while (turns.length < count) {
                if (state.machineState === MachineState.Marching)
                    turns.push(state.activePlayerIds[0])
                const [action] = legalActions(game, state)
                assert(action, 'There is something to do')
                state = run(game, state, action).updatedState
            }
            expect(turns).toEqual(order)
        }
    })

    it('leaves the seeded cards as they are, whoever sits where', () => {
        const game = createGame(playerIds)
        const ordinary = startGame(game).state
        const reference = bySeat(ordinary)
        for (const order of rotations(playerIds)) {
            const { state } = startGame(game, MASTER_SEED, order)
            assert(AlexandrosGameStateValidator.Check(state), 'Setup is canonical')
            const { id: _, ...assigned } = bySeat(state)
            const { id: __, ...expected } = reference
            expect(assigned).toEqual(expected)
        }
    })

    it('finishes with a valid result and the scores it was ranked by', () => {
        const { game, state } = startGame(
            createGame(playerIds),
            MASTER_SEED,
            playerIds.toReversed()
        )
        const finished = playToEnd(game, state, 7)
        assert(AlexandrosGameStateValidator.Check(finished), 'The ending is canonical')
        expect(() => validateGameResult(finished)).not.toThrow()
        const scores = AlexandrosRuntime.scoring.finalScores(finished)
        expect(scores).toEqual(
            Object.fromEntries(finished.players.map(({ playerId, score }) => [playerId, score]))
        )
        const best = Math.max(...Object.values(scores))
        expect(finished.winningPlayerIds.every((id) => scores[id] === best)).toBe(true)
        expect(AlexandrosRuntime.progression.progress(finished)).toMatchObject({ final: true })
    })
})
