import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, MachineContext } from '@tabletop/common'
import { HydratedAlienCityGameState } from '../model/gameState.js'
import { ActionType } from '../definition/actions.js'
import { CapId, StructureId } from '../model/pieces.js'

export type CapTowerMetadata = Type.Static<typeof CapTowerMetadata>
export const CapTowerMetadata = Type.Object({
    capId: CapId,
    passedPlayerId: Type.Optional(Type.String())
})

export type CapTower = Type.Static<typeof CapTower>
export const CapTower = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.CapTower),
            playerId: Type.String(),
            towerId: StructureId,
            metadata: Type.Optional(CapTowerMetadata)
        })
    ])
)

export const CapTowerValidator = Compile(CapTower)

export function isCapTower(action?: GameAction): action is CapTower {
    return action?.type === ActionType.CapTower
}

export class HydratedCapTower extends HydratableAction<typeof CapTower> implements CapTower {
    declare type: ActionType.CapTower
    declare playerId: string
    declare towerId: StructureId
    declare metadata?: CapTowerMetadata

    constructor(data: CapTower) {
        super(data, CapTowerValidator)
    }

    apply(state: HydratedAlienCityGameState, _context?: MachineContext) {
        if (!this.isValid(state)) {
            throw Error('Invalid CapTower action')
        }
        this.metadata = { capId: state.cap(this.playerId, this.towerId) }
    }

    isValid(state: HydratedAlienCityGameState): boolean {
        return (
            state.unusedCaps(this.playerId).length > 0 &&
            state.board.uncappedTowers().includes(this.towerId)
        )
    }
}
