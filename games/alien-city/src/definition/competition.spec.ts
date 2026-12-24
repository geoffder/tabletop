import { describe, expect, it } from 'vitest'
import { assert, Color, displayedGameOptions, validateGameResult } from '@tabletop/common'
import { AlienCityConfigurator, BlackPlayer } from './config.js'
import { AlienCityRuntime } from './runtime.js'
import {
    AlienCityGameStateValidator,
    HydratedAlienCityGameState,
    type AlienCityGameState
} from '../model/gameState.js'
import {
    createGame,
    engine,
    execute,
    legalActions,
    MASTER_SEED as masterSeed,
    playToEnd
} from './tests/playthrough.js'

const P1 = 'p1'
const P2 = 'p2'
const orders = [
    [P1, P2],
    [P2, P1]
]
// The creator plays p2, so Creator and Opponent each name a different player than seat one.
const owner = { ownerId: 'u2', userIds: { [P1]: 'u1', [P2]: 'u2' } }

// The same position with the two players' seats exchanged.
function swapPlayers(state: AlienCityGameState): AlienCityGameState {
    const swapped = JSON.stringify(state).replace(/"p1"|"p2"/g, (id) =>
        id === `"${P1}"` ? `"${P2}"` : `"${P1}"`
    )
    return JSON.parse(swapped)
}

describe.each(Object.values(BlackPlayer))('Alien City tournaments with Black %s', (blackPlayer) => {
    const config = { blackPlayer }

    it('starts the player in seat one, playing Black, and then seat two', () => {
        const game = createGame(config, [P1, P2], owner)
        for (const order of orders) {
            const { initialState } = engine.startGame(game, {
                masterSeed,
                startingPositions: { playerIds: order }
            })
            expect(initialState.turnManager.turnOrder).toEqual(order)
            expect(initialState.activePlayerIds).toEqual([order[0]])
            const colorOf = (playerId: string) =>
                initialState.players.find((player) => player.playerId === playerId)?.color
            expect(colorOf(order[0])).toBe(Color.Black)
            expect(colorOf(order[1])).toBe(Color.White)

            let state = execute(game, initialState, legalActions(game, initialState)[0])
            if (state.activePlayerIds[0] === order[0]) {
                state = execute(game, state, legalActions(game, state).at(-1)!)
            }
            expect(state.activePlayerIds).toEqual([order[1]])
        }
    })

    it('leaves the seeded city unchanged apart from who sits where', () => {
        const game = createGame(config, [P1, P2], owner)
        const uninitialized = engine.generateUninitializedState(game, masterSeed)
        const initialize = (playerIds: string[]) =>
            AlienCityRuntime.initializer
                .initializeGameState(game, structuredClone(uninitialized), { playerIds })
                .dehydrate()
        const reference = initialize(orders[0])
        for (const order of orders) {
            const assigned = initialize(order)
            assert(AlienCityGameStateValidator.Check(assigned), 'Setup must be canonical')
            expect(assigned.board.buildings).toEqual([])
            expect(assigned.turnManager.turnOrder).toEqual(order)
            expect(assigned).toEqual(order[0] === P1 ? reference : swapPlayers(reference))
        }
    })

    it('finishes an assigned game with a valid result and the totals as scores', () => {
        const game = createGame(config, [P1, P2], owner)
        const { initialState } = engine.startGame(game, {
            masterSeed,
            startingPositions: { playerIds: [P2, P1] }
        })
        const finished = playToEnd(game, initialState, 7)
        assert(AlienCityGameStateValidator.Check(finished), 'The finished state must be canonical')
        expect(() => validateGameResult(finished)).not.toThrow()
        const hydrated = new HydratedAlienCityGameState(finished)
        expect(AlienCityRuntime.scoring?.finalScores(finished)).toEqual(
            Object.fromEntries([P1, P2].map((id) => [id, hydrated.scoreOf(id).total]))
        )
    })
})

describe('The Black option at a seated table', () => {
    const labels = { yes: 'Yes', no: 'No', none: 'None' }
    const black = (config: Record<string, string>, seated: boolean) =>
        displayedGameOptions(config, new AlienCityConfigurator(), labels, seated).find(
            (option) => option.name === 'Black'
        )?.value

    it('shows the seat that plays Black in place of the choice', () => {
        for (const blackPlayer of Object.values(BlackPlayer)) {
            expect(black({ blackPlayer }, true)).toBe('Seat one')
        }
    })

    it('shows the choice at a table whose seats are not assigned', () => {
        expect(black({ blackPlayer: BlackPlayer.Opponent }, false)).toBe('Opponent')
    })
})
