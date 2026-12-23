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
import { HydratedFendoGameState, FendoGameState } from '../model/gameState.js'
import { HydratedFendoPlayerState } from '../model/playerState.js'
import { MachineState } from './states.js'
import {
    orangePawnsFromConfig,
    sizeFromConfig,
    WhitePlayer,
    whitePawnsFromConfig,
    whitePlayerFromConfig
} from './config.js'
import { COLORS, pawnIdsOf } from '../model/board.js'
import { geometryOf } from '../model/geometry.js'

export class FendoGameInitializer
    extends BaseGameInitializer<FendoGameState, HydratedFendoGameState>
    implements GameInitializer<FendoGameState, HydratedFendoGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedFendoGameState {
        const prng = new Prng(state.prng)
        // The order drawn here says who plays White, so no colour is known yet; the turn
        // manager reads only the player ids, and each player gets a colour from the order below.
        const turnManager = HydratedTurnManager.generate(
            game.players.map((player) => ({ playerId: player.id, color: Color.White })),
            prng.random,
            assignment ?? this.chosenWhite(game)
        )
        turnManager.seriesKeeps = 'latest'

        const pawnCounts = {
            [Color.White]: whitePawnsFromConfig(game.config),
            [Color.Orange]: orangePawnsFromConfig(game.config)
        }
        const players = turnManager.turnOrder.map(
            (playerId, index) =>
                new HydratedFendoPlayerState({
                    playerId,
                    color: COLORS[index],
                    pawnCount: pawnCounts[COLORS[index]]
                })
        )

        // Each player's first pawn starts on the middle square of their own side.
        const size = sizeFromConfig(game.config)
        const geometry = geometryOf(size)
        const pawns = COLORS.map((color, index) => ({
            id: pawnIdsOf(color, 1)[0],
            square: geometry.homeSquare(index === 0 ? 0 : size - 1)
        }))

        const fendoState = new HydratedFendoGameState(
            Object.assign(state, {
                players,
                machineState: MachineState.TakingTurn,
                turnManager,
                board: { size, pawns, fences: [] }
            })
        )
        fendoState.turnManager.startTurn(fendoState.turnManager.turnOrder[0], 0)
        return fendoState
    }

    // In a local game every seat belongs to the creator's user, so the first listed seat counts
    // as the creator's. A creator who does not play leaves White to the draw.
    private chosenWhite(game: Game): StartingPositionAssignment | undefined {
        const choice = whitePlayerFromConfig(game.config)
        const creator = game.players.find((player) => player.userId === game.ownerId)
        if (choice === WhitePlayer.Random || creator === undefined) {
            return undefined
        }
        const opponent = game.players.find((player) => player.id !== creator.id)
        assertExists(opponent, 'Fendo needs two players')
        const white = choice === WhitePlayer.Creator ? creator : opponent
        const orange = white === creator ? opponent : creator
        return { playerIds: [white.id, orange.id] }
    }
}
