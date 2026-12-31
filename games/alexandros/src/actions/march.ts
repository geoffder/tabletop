import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assertExists, GameAction, HydratableAction } from '@tabletop/common'
import { CardId } from '../model/cards.js'
import { LineId, PointId, SpaceId } from '../model/geometry.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedAlexandrosGameState } from '../model/gameState.js'

export type MarchMetadata = Type.Static<typeof MarchMetadata>
export const MarchMetadata = Type.Object({
    // The walls built, in the order of the route.
    built: Type.Array(LineId),
    // Whether the card came from the hand, where it is spent, rather than from beside the map.
    fromHand: Type.Boolean(),
    // The card turned up in place of the one taken.
    turnedUp: Type.Optional(CardId)
})

export type March = Type.Static<typeof March>
export const March = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.March),
            playerId: Type.String(),
            cardId: CardId,
            spaceId: SpaceId,
            route: Type.Array(PointId, { minItems: 2, maxItems: 64 }),
            metadata: Type.Optional(MarchMetadata)
        })
    ])
)

export const MarchValidator = Compile(March)

export function isMarch(action?: GameAction): action is March {
    return action?.type === ActionType.March
}

export class HydratedMarch extends HydratableAction<typeof March> implements March {
    declare type: ActionType.March
    declare playerId: string
    declare cardId: number
    declare spaceId: number
    declare route: number[]
    declare metadata?: MarchMetadata

    constructor(data: March) {
        super(data, MarchValidator)
    }

    isValid(state: HydratedAlexandrosGameState): boolean {
        const fromMarket = state.isFaceUp(this.cardId)
        if (!fromMarket && !state.getPlayerState(this.playerId).holds([this.cardId])) return false
        // A card is turned up in place of a face-up one, which Undo cannot take back.
        if ((this.revealsInfo ?? false) !== (fromMarket && state.drawableCount() > 0)) return false
        const end = this.route[this.route.length - 1]
        const target = state
            .targetsFor(this.cardId)
            .find((candidate) => candidate.spaceId === this.spaceId)
        return (
            end !== undefined &&
            target !== undefined &&
            target.points.includes(end) &&
            state.newWallsOf(this.route) !== undefined
        )
    }

    apply(state: HydratedAlexandrosGameState) {
        if (!this.isValid(state)) throw Error('Invalid March action')
        const built = state.newWallsOf(this.route)
        const end = this.route[this.route.length - 1]
        assertExists(built, 'A valid march builds its walls')
        assertExists(end, 'A valid march ends somewhere')
        const fromHand = !state.isFaceUp(this.cardId)
        state.walls.push(...built)
        state.alexander = end
        this.metadata = { built, fromHand }
        const player = state.getPlayerState(this.playerId)
        if (fromHand) {
            player.takeFromHand([this.cardId])
            state.discard.push(this.cardId)
            return
        }
        state.takeFromMarket(this.cardId)
        player.addToHand([this.cardId])
        const [turnedUp] = state.fillMarket()
        if (turnedUp !== undefined) this.metadata.turnedUp = turnedUp
    }
}
