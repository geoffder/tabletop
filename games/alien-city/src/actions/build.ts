import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { HydratedAlienCityGameState } from '../model/gameState.js'
import { ActionType } from '../definition/actions.js'
import { Lot } from '../model/lots.js'
import { Guild, StructureId, StructureKind } from '../model/pieces.js'

// `passedPlayerId` names a player whose turn this build's end skipped, as they could not build.
export type BuildMetadata = Type.Static<typeof BuildMetadata>
export const BuildMetadata = Type.Object({
    structureId: StructureId,
    passedPlayerId: Type.Optional(Type.String())
})

export type Build = Type.Static<typeof Build>
export const Build = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.Build),
            playerId: Type.String(),
            kind: Type.Enum(StructureKind),
            guild: Type.Enum(Guild),
            lot: Lot,
            metadata: Type.Optional(BuildMetadata)
        })
    ])
)

export const BuildValidator = Compile(Build)

export function isBuild(action?: GameAction): action is Build {
    return action?.type === ActionType.Build
}

export class HydratedBuild extends HydratableAction<typeof Build> implements Build {
    declare type: ActionType.Build
    declare playerId: string
    declare kind: StructureKind
    declare guild: Guild
    declare lot: Lot
    declare metadata?: BuildMetadata

    constructor(data: Build) {
        super(data, BuildValidator)
    }

    apply(state: HydratedAlienCityGameState, _context?: MachineContext) {
        if (!this.isValid(state)) {
            throw Error('Invalid Build action')
        }
        const structureId = state.build(this.playerId, this.kind, this.guild, this.lot)
        this.metadata = { structureId }
    }

    isValid(state: HydratedAlienCityGameState): boolean {
        return (
            state.nextStructure(this.playerId, this.kind, this.guild) !== undefined &&
            state.board.canHold(this.kind, this.guild, this.lot)
        )
    }
}
