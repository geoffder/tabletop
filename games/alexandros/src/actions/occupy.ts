import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assertExists, GameAction, HydratableAction } from '@tabletop/common'
import { CARD_COUNT, CardId } from '../model/cards.js'
import { SpaceId } from '../model/geometry.js'
import { Guard, GUARDS_PER_PLAYER } from '../model/playerState.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedAlexandrosGameState } from '../model/gameState.js'

export type OccupyMetadata = Type.Static<typeof OccupyMetadata>
export const OccupyMetadata = Type.Object({
    provinceId: SpaceId,
    value: Type.Integer({ minimum: 0 }),
    guards: Type.Array(Guard),
    // The player turned out, and the guards they take back.
    ousted: Type.Optional(Type.Object({ playerId: Type.String(), guards: Type.Array(Guard) }))
})

// Guards on some emblem spaces of a province and cards for the rest, with two cards more for each
// guard of another player turned out. `compensation` is the part of the cards that player keeps.
export type Occupy = Type.Static<typeof Occupy>
export const Occupy = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.Occupy),
            playerId: Type.String(),
            guardSpaceIds: Type.Array(SpaceId, { minItems: 1, maxItems: GUARDS_PER_PLAYER }),
            cardIds: Type.Array(CardId, { maxItems: CARD_COUNT }),
            compensation: Type.Array(CardId, { maxItems: CARD_COUNT }),
            metadata: Type.Optional(OccupyMetadata)
        })
    ])
)

export const OccupyValidator = Compile(Occupy)

export function isOccupy(action?: GameAction): action is Occupy {
    return action?.type === ActionType.Occupy
}

export class HydratedOccupy extends HydratableAction<typeof Occupy> implements Occupy {
    declare type: ActionType.Occupy
    declare playerId: string
    declare guardSpaceIds: number[]
    declare cardIds: number[]
    declare compensation: number[]
    declare metadata?: OccupyMetadata

    constructor(data: Occupy) {
        super(data, OccupyValidator)
    }

    isValid(state: HydratedAlexandrosGameState): boolean {
        return state.canOccupy(this.playerId, this.guardSpaceIds, this.cardIds, this.compensation)
    }

    apply(state: HydratedAlexandrosGameState) {
        if (!this.isValid(state)) throw Error('Invalid Occupy action')
        const [first] = this.guardSpaceIds
        assertExists(first, 'A province is held by at least one guard')
        const province = state.provinceMap().provinceOf(first)
        const garrison = state.garrisonOf(province)
        const player = state.getPlayerState(this.playerId)
        player.takeFromHand(this.cardIds)
        if (garrison) {
            const loser = state.getPlayerState(garrison.playerId)
            loser.guards = loser.guards.filter((guard) => !garrison.guards.includes(guard))
            if (this.compensation.length > 0) loser.addToHand(this.compensation)
        }
        state.discard.push(...this.cardIds.filter((id) => !this.compensation.includes(id)))
        const supply = player.guardsInSupply()
        const guards = this.guardSpaceIds.map((spaceId, index) => {
            const id = supply[index]
            assertExists(id, 'A guard is in the supply for every space')
            return { id, spaceId }
        })
        player.guards.push(...guards)
        this.metadata = {
            provinceId: province.id,
            value: province.value,
            guards: structuredClone(guards)
        }
        if (garrison) {
            this.metadata.ousted = {
                playerId: garrison.playerId,
                guards: structuredClone([...garrison.guards])
            }
        }
    }
}
