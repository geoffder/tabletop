import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { ZodiacSegment } from '../model/faction.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'
import { canMoveZodiac } from '../model/starWheel.js'
import { isTurnFaction } from './acting.js'

export type MoveZodiacMetadata = Type.Static<typeof MoveZodiacMetadata>
export const MoveZodiacMetadata = Type.Object({ from: Type.Optional(ZodiacSegment) })

export type MoveZodiac = Type.Static<typeof MoveZodiac>
export const MoveZodiac = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.MoveZodiac),
            playerId: Type.String(),
            factionId: FactionId,
            segment: ZodiacSegment,
            metadata: Type.Optional(MoveZodiacMetadata)
        })
    ])
)

export const MoveZodiacValidator = Compile(MoveZodiac)

export function isMoveZodiac(action?: GameAction): action is MoveZodiac {
    return action?.type === ActionType.MoveZodiac
}

export class HydratedMoveZodiac extends HydratableAction<typeof MoveZodiac> implements MoveZodiac {
    declare type: ActionType.MoveZodiac
    declare playerId: string
    declare factionId: number
    declare segment: number
    declare metadata?: MoveZodiacMetadata

    constructor(data: MoveZodiac) {
        super(data, MoveZodiacValidator)
    }

    isValid(state: HydratedGnosticaGameState): boolean {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return false
        return canMoveZodiac(state.faction(this.factionId).zodiac, this.segment)
    }

    apply(state: HydratedGnosticaGameState) {
        if (!this.isValid(state)) throw Error('Invalid MoveZodiac action')
        const faction = state.faction(this.factionId)
        this.metadata = faction.zodiac === undefined ? {} : { from: faction.zodiac }
        faction.zodiac = this.segment
        state.currentTurn().zodiacMoved = true
    }
}
