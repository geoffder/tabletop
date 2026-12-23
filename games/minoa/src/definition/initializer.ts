import {
    type GameInitializer,
    type StartingPositionAssignment,
    type UninitializedGameState,
    BaseGameInitializer,
    Game,
    HydratedTurnManager,
    Prng
} from '@tabletop/common'
import { HydratedMinoaGameState, MinoaGameState } from '../model/gameState.js'
import { HydratedMinoaPlayerState } from '../model/playerState.js'
import { MachineState } from './states.js'
import { FirstPlayer, firstPlayerFromConfig } from './config.js'
import { MinoaColors } from './colors.js'
import { SEAT_COLORS } from '../model/sticks.js'

export class MinoaGameInitializer
    extends BaseGameInitializer<MinoaGameState, HydratedMinoaGameState>
    implements GameInitializer<MinoaGameState, HydratedMinoaGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedMinoaGameState {
        const prng = new Prng(state.prng)
        const turnManager = HydratedTurnManager.generate(
            game.players.map((player, index) => ({
                playerId: player.id,
                color: MinoaColors[index]
            })),
            prng.random,
            assignment
        )
        if (assignment === undefined) this.seatChosenFirstPlayer(game, turnManager)
        turnManager.seriesKeeps = 'latest'
        turnManager.startTurn(turnManager.turnOrder[0], 0)

        const players = turnManager.turnOrder.map(
            (playerId, index) =>
                new HydratedMinoaPlayerState({
                    playerId,
                    color: MinoaColors[index],
                    sticks: SEAT_COLORS[index]
                })
        )

        const minoaGameState: MinoaGameState = Object.assign(state, {
            players,
            machineState: MachineState.TakingTurn,
            turnManager,
            board: { sticks: [] }
        })

        return new HydratedMinoaGameState(minoaGameState)
    }

    // The game creator is the player whose user created the game; in a local game every seat
    // belongs to that user, so the first listed seat counts as the creator's. A creator who does
    // not play leaves the seats as drawn. The order round the table stays as drawn: the chosen
    // player moves to its head, and with more than two the opponent is the creator's left-hand
    // neighbour.
    private seatChosenFirstPlayer(game: Game, turnManager: HydratedTurnManager) {
        const choice = firstPlayerFromConfig(game.config)
        const creator = game.players.find((player) => player.userId === game.ownerId)
        if (choice === FirstPlayer.Random || creator === undefined) return
        turnManager.newFirstPlayer(creator.id)
        if (choice === FirstPlayer.Opponent) turnManager.newFirstPlayer(turnManager.turnOrder[1])
    }
}
