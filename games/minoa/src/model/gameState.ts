import {
    assertExists,
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    PrngState
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { MinoaPlayerState, HydratedMinoaPlayerState } from './playerState.js'
import { MachineState } from '../definition/states.js'
import { MinoaBoard, HydratedMinoaBoard } from './board.js'
import { coloredSticksPerPlayer, MAX_PLAYERS, MIN_PLAYERS, type SeatColor } from './sticks.js'

export enum EndReason {
    // Every region's edge shows a single colour.
    AllAssigned = 'AllAssigned',
    // The player to move had no stick they could place.
    NoMove = 'NoMove'
}

export type MinoaGameState = Type.Static<typeof MinoaGameState>
export const MinoaGameState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameState, ['players', 'machineState']),
        Type.Object({
            players: Type.Array(MinoaPlayerState, {
                minItems: MIN_PLAYERS,
                maxItems: MAX_PLAYERS
            }),
            machineState: Type.Enum(MachineState),
            board: MinoaBoard,
            endReason: Type.Optional(Type.Enum(EndReason)),
            // The player whose lack of a move ended the game.
            stuckPlayerId: Type.Optional(Type.String())
        })
    ])
)

export const MinoaGameStateValidator = Compile(MinoaGameState)

export class HydratedMinoaGameState
    extends HydratableGameState<typeof MinoaGameState, HydratedMinoaPlayerState>
    implements MinoaGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedMinoaPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare board: HydratedMinoaBoard
    declare endReason?: EndReason
    declare stuckPlayerId?: string

    constructor(data: MinoaGameState) {
        super(data, MinoaGameStateValidator)
        this.players = data.players.map((player) => new HydratedMinoaPlayerState(player))
        this.board = new HydratedMinoaBoard(data.board)
    }

    sticksOf(playerId: string): SeatColor {
        return this.getPlayerState(playerId).sticks
    }

    // Coloured sticks the player has not yet placed.
    supplyOf(playerId: string): number {
        return (
            coloredSticksPerPlayer(this.players.length) -
            this.board.countOf(this.sticksOf(playerId))
        )
    }

    // The lines the player may place a stick on: an edge line for one of their own, or an inner
    // line for a black one.
    placementsFor(playerId: string): number[] {
        const edges = this.supplyOf(playerId) > 0 ? this.board.vacantEdgeLines() : []
        return [...edges, ...this.board.blackLines()]
    }

    canPlace(playerId: string, line: number): boolean {
        return this.placementsFor(playerId).includes(line)
    }

    hasMove(playerId: string): boolean {
        return this.supplyOf(playerId) > 0 || this.board.hasBlackLine()
    }

    // The players who score together: partners facing each other in the four-player game, each
    // player alone otherwise. Seats are in turn order.
    sides(): string[][] {
        const seats = this.players.map((player) => player.playerId)
        if (seats.length === 4) {
            return [
                [seats[0], seats[2]],
                [seats[1], seats[3]]
            ]
        }
        return seats.map((playerId) => [playerId])
    }

    sideOf(playerId: string): string[] {
        const side = this.sides().find((players) => players.includes(playerId))
        assertExists(side, `${playerId} plays no side`)
        return side
    }

    // The triangles of the regions the player's own colour owns.
    scoreOf(playerId: string): number {
        return this.board.scoreOf(this.sticksOf(playerId))
    }

    sideScoreOf(playerId: string): number {
        return this.sideOf(playerId).reduce((total, partner) => total + this.scoreOf(partner), 0)
    }

    // The side or sides with the highest score win; a tie at the top is a draw between them.
    declareResult(reason: EndReason, stuckPlayerId?: string) {
        const scores = this.sides().map((side) => this.sideScoreOf(side[0]))
        const best = Math.max(...scores)
        const leaders = this.sides().filter((_, index) => scores[index] === best)
        this.winningPlayerIds = leaders.flat()
        this.result = leaders.length === 1 ? GameResult.Win : GameResult.Draw
        this.endReason = reason
        if (stuckPlayerId !== undefined) this.stuckPlayerId = stuckPlayerId
    }
}
