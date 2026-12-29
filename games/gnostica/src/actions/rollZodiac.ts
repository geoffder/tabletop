import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, Visibility } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { CardId, HAND_LIMIT } from '../model/cards.js'
import { ZodiacSegment } from '../model/faction.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId } from '../model/pyramids.js'

export type RollZodiacMetadata = Type.Static<typeof RollZodiacMetadata>
export const RollZodiacMetadata = Type.Object({
    roll: ZodiacSegment,
    // Only the colour's hand shows what it drew.
    drawn: Visibility.protect(Type.Array(CardId), { policy: Visibility.Policy.HostOnly }),
    drawnCount: Type.Integer({ minimum: 0, maximum: HAND_LIMIT })
})

// The Star Wheel's roll at the end of a turn: matching the zodiac pyramid refills the hand.
export type RollZodiac = Type.Static<typeof RollZodiac>
export const RollZodiac = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.RollZodiac),
            factionId: FactionId,
            revealsInfo: Type.Literal(true),
            metadata: Type.Optional(RollZodiacMetadata)
        })
    ])
)

export const RollZodiacValidator = Compile(RollZodiac)

export function isRollZodiac(action?: GameAction): action is RollZodiac {
    return action?.type === ActionType.RollZodiac
}

export class HydratedRollZodiac extends HydratableAction<typeof RollZodiac> implements RollZodiac {
    declare type: ActionType.RollZodiac
    declare factionId: number
    declare revealsInfo: true
    declare metadata?: RollZodiacMetadata

    constructor(data: RollZodiac) {
        super(data, RollZodiacValidator)
    }

    apply(state: HydratedGnosticaGameState) {
        const roll = state.getProtectedPrng().dieRoll(12)
        const faction = state.faction(this.factionId)
        const drawn = faction.zodiac?.segment === roll ? state.drawCards(faction.room()) : []
        faction.addToHand(drawn)
        this.metadata = { roll, drawn, drawnCount: drawn.length }
    }
}
