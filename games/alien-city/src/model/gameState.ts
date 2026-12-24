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
import { AlienCityPlayerState, HydratedAlienCityPlayerState } from './playerState.js'
import { MachineState } from '../definition/states.js'
import { AlienCityBoard, HydratedAlienCityBoard, type SideScore } from './board.js'
import {
    type CapId,
    capsOf,
    type Guild,
    type Side,
    type Structure,
    type StructureId,
    type StructureKind,
    supply
} from './pieces.js'
import type { Lot } from './lots.js'

export type AlienCityGameState = Type.Static<typeof AlienCityGameState>
export const AlienCityGameState = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameState, ['players', 'machineState']),
        Type.Object({
            players: Type.Array(AlienCityPlayerState, { minItems: 2, maxItems: 2 }),
            machineState: Type.Enum(MachineState),
            board: AlienCityBoard
        })
    ])
)

export const AlienCityGameStateValidator = Compile(AlienCityGameState)

export class HydratedAlienCityGameState
    extends HydratableGameState<typeof AlienCityGameState, HydratedAlienCityPlayerState>
    implements AlienCityGameState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: HydratedAlienCityPlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare board: HydratedAlienCityBoard

    constructor(data: AlienCityGameState) {
        super(data, AlienCityGameStateValidator)
        this.players = data.players.map((player) => new HydratedAlienCityPlayerState(player))
        this.board = new HydratedAlienCityBoard(data.board)
    }

    sideOf(playerId: string): Side {
        const player = this.players.find((candidate) => candidate.playerId === playerId)
        assertExists(player, `No player ${playerId}`)
        return player.color
    }

    playerOf(side: Side): string {
        const player = this.players.find((candidate) => candidate.color === side)
        assertExists(player, `No player plays ${side}`)
        return player.playerId
    }

    opponentOf(playerId: string): string {
        const opponent = this.players.find((candidate) => candidate.playerId !== playerId)
        assertExists(opponent, `No opponent for ${playerId}`)
        return opponent.playerId
    }

    // The structures a player has still to build.
    unbuilt(playerId: string): Structure[] {
        return supply(this.sideOf(playerId)).filter(({ id }) => !this.board.isBuilt(id))
    }

    // The next of the player's unbuilt structures of a kind and guild.
    nextStructure(playerId: string, kind: StructureKind, guild: Guild): Structure | undefined {
        return this.unbuilt(playerId).find(
            (candidate) => candidate.kind === kind && candidate.guild === guild
        )
    }

    canBuild(playerId: string): boolean {
        const tried = new Set<string>()
        return this.unbuilt(playerId).some(({ kind, guild }) => {
            const key = `${kind} ${guild}`
            if (tried.has(key)) return false
            tried.add(key)
            return this.board.hasLegalLot(kind, guild)
        })
    }

    build(playerId: string, kind: StructureKind, guild: Guild, lot: Lot): StructureId {
        const next = this.nextStructure(playerId, kind, guild)
        assertExists(next, `${playerId} has no ${guild} ${kind} to build`)
        this.board.build(next.id, lot)
        return next.id
    }

    unusedCaps(playerId: string): CapId[] {
        const used = new Set(this.board.caps.map((cap) => cap.id))
        return capsOf(this.sideOf(playerId)).filter((id) => !used.has(id))
    }

    canCap(playerId: string): boolean {
        return this.unusedCaps(playerId).length > 0 && this.board.uncappedTowers().length > 0
    }

    cap(playerId: string, towerId: StructureId): CapId {
        const [capId] = this.unusedCaps(playerId)
        assertExists(capId, `${playerId} has no cap left`)
        this.board.cap(capId, towerId)
        return capId
    }

    scoreOf(playerId: string): SideScore {
        return this.board.scoreOf(this.sideOf(playerId))
    }
}
