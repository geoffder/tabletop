import {
    assert,
    assertExists,
    Color,
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    PrngState
} from '@tabletop/common'
import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { FendoPlayerState, HydratedFendoPlayerState } from './playerState.js'
import { MachineState } from '../definition/states.js'
import {
    COLORS,
    FendoBoard,
    HydratedFendoBoard,
    pawnColor,
    PawnId,
    type Fence,
    type PawnColor,
    type Territory
} from './board.js'
import type { Edge, Square } from './geometry.js'
import { EndReason, type GameEnding } from './ending.js'

export type FendoGameState = Type.Static<typeof FendoGameState>
export const FendoGameState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameState, ['players', 'machineState']),
        Type.Object({
            players: Type.Array(FendoPlayerState, { minItems: 2, maxItems: 2 }),
            machineState: Type.Enum(MachineState),
            board: FendoBoard,
            // The pawn that moved this turn and has still to build its fence.
            builderId: Type.Optional(PawnId)
        })
    ])
)

export const FendoGameStateValidator = Compile(FendoGameState)

export class HydratedFendoGameState
    extends HydratableGameState<typeof FendoGameState, HydratedFendoPlayerState>
    implements FendoGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedFendoPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare board: HydratedFendoBoard
    declare builderId?: PawnId

    constructor(data: FendoGameState) {
        super(data, FendoGameStateValidator)
        this.players = data.players.map((player) => new HydratedFendoPlayerState(player))
        this.board = new HydratedFendoBoard(data.board)
    }

    player(playerId: string): HydratedFendoPlayerState {
        const player = this.players.find((candidate) => candidate.playerId === playerId)
        assertExists(player, `No player ${playerId}`)
        return player
    }

    playerOf(color: PawnColor): HydratedFendoPlayerState {
        const player = this.players.find((candidate) => candidate.color === color)
        assertExists(player, `No player plays ${color}`)
        return player
    }

    colorOf(playerId: string): PawnColor {
        return this.player(playerId).color
    }

    opponentOf(playerId: string): string {
        const opponent = this.players.find((candidate) => candidate.playerId !== playerId)
        assertExists(opponent, `No opponent for ${playerId}`)
        return opponent.playerId
    }

    owns(playerId: string, pawnId: PawnId): boolean {
        return pawnColor(pawnId) === this.colorOf(playerId)
    }

    reserveOf(playerId: string): PawnId[] {
        const player = this.player(playerId)
        return this.board.reserveOf(player.color, player.pawnCount)
    }

    // The player's pawns that may build this turn, moving first or not.
    builders(playerId: string): PawnId[] {
        return this.board
            .pawnsOf(this.colorOf(playerId))
            .filter((pawn) => this.board.canBuildWith(pawn.id))
            .map((pawn) => pawn.id)
    }

    placements(playerId: string): Square[] {
        if (this.reserveOf(playerId).length === 0) return []
        return this.board.placements(this.colorOf(playerId))
    }

    canAct(playerId: string): boolean {
        const color = this.colorOf(playerId)
        if (this.board.pawnsOf(color).some((pawn) => this.board.canBuildWith(pawn.id))) {
            return true
        }
        return this.placements(playerId).length > 0
    }

    canMove(playerId: string, pawnId: PawnId, to: number): boolean {
        if (!this.owns(playerId, pawnId) || !this.board.hasPawn(pawnId)) return false
        if (!this.board.inOpenArea(pawnId)) return false
        return this.board.moveTargets(pawnId).some((target) => target === to)
    }

    movePawn(playerId: string, pawnId: PawnId, to: Square): Square {
        assert(this.canMove(playerId, pawnId, to), `Pawn ${pawnId} cannot move to ${to}`)
        const from = this.board.movePawn(pawnId, to)
        this.builderId = pawnId
        return from
    }

    // The pawn may build: the one that just moved, or before any move, one of the player's own
    // in the open area.
    canBuild(playerId: string, pawnId: PawnId, edge: number): boolean {
        if (this.builderId !== undefined && this.builderId !== pawnId) return false
        if (!this.owns(playerId, pawnId) || !this.board.hasPawn(pawnId)) return false
        if (!this.board.inOpenArea(pawnId)) return false
        const square = this.board.pawn(pawnId).square
        return this.board.canFence(square, square, edge)
    }

    buildFence(playerId: string, pawnId: PawnId, edge: Edge): Fence {
        assert(this.canBuild(playerId, pawnId, edge), `Pawn ${pawnId} cannot fence ${edge}`)
        const fence = this.board.buildFence(pawnId, edge)
        this.builderId = undefined
        return fence
    }

    canPlace(playerId: string, to: number): boolean {
        return this.placements(playerId).some((square) => square === to)
    }

    placePawn(playerId: string, to: Square): PawnId {
        assert(this.canPlace(playerId, to), `${playerId} cannot place a pawn on ${to}`)
        const [pawnId] = this.reserveOf(playerId)
        this.board.placePawn(pawnId, to)
        return pawnId
    }

    territory(): Territory {
        return this.board.territory()
    }

    // The larger boards end as soon as one colour holds most of the board; 7×7 plays out.
    majorityColor(): PawnColor | undefined {
        if (this.board.size === 7) return undefined
        const territory = this.territory()
        const majority = this.board.geometry.majority()
        return COLORS.find((color) => territory[color] >= majority)
    }

    // There are no draws: an enclosed board's squares all belong to one colour or the other, and
    // every board has an odd number of them; a majority is more than half.
    declareEnding(reason: EndReason): GameEnding {
        const territory = this.territory()
        const white = territory[Color.White]
        const orange = territory[Color.Orange]
        assert(white !== orange, 'A finished game cannot be tied')
        const winnerId = this.playerOf(white > orange ? Color.White : Color.Orange).playerId
        this.activePlayerIds = []
        this.builderId = undefined
        this.result = GameResult.Win
        this.winningPlayerIds = [winnerId]
        return { reason, winnerId, white, orange }
    }

    // Read from the final position, as the turn that ended the game found it.
    endReason(): EndReason {
        assert(this.result !== undefined, 'The game has ended')
        if (this.board.openArea() === undefined) return EndReason.Enclosed
        assert(this.majorityColor() !== undefined, 'A game ends enclosed or on a majority')
        return EndReason.Majority
    }
}
