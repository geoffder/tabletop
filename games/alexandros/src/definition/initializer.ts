import {
    assertExists,
    BaseGameInitializer,
    Color,
    type Game,
    type GameInitializer,
    HydratedTurnManager,
    Prng,
    shuffle,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import { ALL_CARDS } from '../model/cards.js'
import {
    ACTIONS_PER_TURN,
    type AlexandrosGameState,
    type AlexandrosProjectedState,
    HydratedAlexandrosGameState,
    MARKET_SIZE
} from '../model/gameState.js'
import { START_POINT } from '../model/geometry.js'
import { AlexandrosColors } from './colors.js'
import { MachineState } from './states.js'

export class AlexandrosGameInitializer
    extends BaseGameInitializer<AlexandrosProjectedState, HydratedAlexandrosGameState>
    implements GameInitializer<AlexandrosProjectedState, HydratedAlexandrosGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedAlexandrosGameState {
        const turnManager = HydratedTurnManager.generate(
            game.players.map((player) => ({ playerId: player.id, color: Color.Gray })),
            new Prng(state.prng).random,
            assignment
        )
        turnManager.seriesKeeps = 'latest'

        assertExists(state.protectedPrng, 'Shuffling the deck needs protected randomness')
        const deck = [...ALL_CARDS]
        shuffle(deck, new Prng(state.protectedPrng).random)

        // Colours and cards go by seat, so an assigned order moves only who sits where.
        const players = turnManager.turnOrder.map((playerId, seat) => {
            const color = AlexandrosColors[seat]
            assertExists(color, `Seat ${seat} has a colour`)
            const hand = deck.splice(-1)
            return { playerId, color, score: 0, guards: [], hand, handCount: hand.length }
        })
        const market = deck.splice(-MARKET_SIZE)

        const first = turnManager.turnOrder[0]
        assertExists(first, 'Someone sits in the first seat')
        turnManager.startTurn(first, 0)

        const gameState: AlexandrosGameState = Object.assign(state, {
            players,
            turnManager,
            machineState: MachineState.Marching,
            activePlayerIds: [first],
            alexander: START_POINT,
            walls: [],
            market,
            deck: { items: deck, remaining: deck.length },
            discard: [],
            actionsLeft: ACTIONS_PER_TURN,
            hasLevied: false
        })
        return new HydratedAlexandrosGameState(gameState)
    }
}
