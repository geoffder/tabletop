import {
    type GameInitializer,
    type StartingPositionAssignment,
    type UninitializedGameState,
    assertExists,
    BaseGameInitializer,
    Color,
    Game,
    HydratedTurnManager,
    Prng
} from '@tabletop/common'
import { HydratedAlienCityGameState, AlienCityGameState } from '../model/gameState.js'
import { HydratedAlienCityPlayerState } from '../model/playerState.js'
import { MachineState } from './states.js'
import { BlackPlayer, blackPlayerFromConfig } from './config.js'
import { dealTiles } from '../model/setup.js'
import { SIDES } from '../model/pieces.js'

export class AlienCityGameInitializer
    extends BaseGameInitializer<AlienCityGameState, HydratedAlienCityGameState>
    implements GameInitializer<AlienCityGameState, HydratedAlienCityGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedAlienCityGameState {
        const prng = new Prng(state.prng)
        // The city is dealt before the order is drawn, so who sits where cannot change it.
        const tiles = dealTiles(prng)
        // The order drawn here says who plays Black, so no colour is known yet; each player gets
        // a colour from the order below.
        const turnManager = HydratedTurnManager.generate(
            game.players.map((player) => ({ playerId: player.id, color: Color.Black })),
            prng.random,
            assignment ?? this.chosenBlack(game)
        )
        turnManager.seriesKeeps = 'latest'

        const players = turnManager.turnOrder.map(
            (playerId, index) => new HydratedAlienCityPlayerState({ playerId, color: SIDES[index] })
        )

        const alienCityState = new HydratedAlienCityGameState(
            Object.assign(state, {
                players,
                machineState: MachineState.Building,
                turnManager,
                board: { tiles, buildings: [], caps: [] }
            })
        )
        alienCityState.turnManager.startTurn(alienCityState.turnManager.turnOrder[0], 0)
        return alienCityState
    }

    // In a local game every seat belongs to the creator's user, so the first listed seat counts
    // as the creator's. A creator who does not play leaves Black to the draw.
    private chosenBlack(game: Game): StartingPositionAssignment | undefined {
        const choice = blackPlayerFromConfig(game.config)
        const creator = game.players.find((player) => player.userId === game.ownerId)
        if (choice === BlackPlayer.Random || creator === undefined) {
            return undefined
        }
        const opponent = game.players.find((player) => player.id !== creator.id)
        assertExists(opponent, 'Alien City needs two players')
        const black = choice === BlackPlayer.Creator ? creator : opponent
        const white = black === creator ? opponent : creator
        return { playerIds: [black.id, white.id] }
    }
}
