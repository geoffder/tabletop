import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, turnOrderFrom } from '@tabletop/common'
import { CardId } from '../model/cards.js'
import { SpaceId } from '../model/geometry.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedAlexandrosGameState } from '../model/gameState.js'

const ProvinceTax = Type.Object({
    provinceId: SpaceId,
    guardSpaceId: SpaceId,
    value: Type.Integer({ minimum: 0 })
})

export type LevyTaxesMetadata = Type.Static<typeof LevyTaxesMetadata>
export const LevyTaxesMetadata = Type.Object({
    // What each player took in, in turn order from the one who levied.
    incomes: Type.Array(
        Type.Object({
            playerId: Type.String(),
            amount: Type.Integer({ minimum: 0 }),
            provinces: Type.Array(ProvinceTax)
        })
    )
})

export type LevyTaxes = Type.Static<typeof LevyTaxes>
export const LevyTaxes = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.LevyTaxes),
            playerId: Type.String(),
            cardId: CardId,
            metadata: Type.Optional(LevyTaxesMetadata)
        })
    ])
)

export const LevyTaxesValidator = Compile(LevyTaxes)

export function isLevyTaxes(action?: GameAction): action is LevyTaxes {
    return action?.type === ActionType.LevyTaxes
}

export class HydratedLevyTaxes extends HydratableAction<typeof LevyTaxes> implements LevyTaxes {
    declare type: ActionType.LevyTaxes
    declare playerId: string
    declare cardId: number
    declare metadata?: LevyTaxesMetadata

    constructor(data: LevyTaxes) {
        super(data, LevyTaxesValidator)
    }

    isValid(state: HydratedAlexandrosGameState): boolean {
        return (
            state.canLevyWith(this.playerId, this.cardId) &&
            state.getPlayerState(this.playerId).holds([this.cardId])
        )
    }

    apply(state: HydratedAlexandrosGameState) {
        if (!this.isValid(state)) throw Error('Invalid LevyTaxes action')
        state.getPlayerState(this.playerId).takeFromHand([this.cardId])
        state.discard.push(this.cardId)
        state.hasLevied = true
        const map = state.provinceMap()
        const incomes = turnOrderFrom(state.turnManager.turnOrder, this.playerId).map(
            (playerId) => {
                const provinces = state.taxesOf(playerId, map)
                const amount = provinces.reduce((total, tax) => total + tax.value, 0)
                state.getPlayerState(playerId).score += amount
                return { playerId, amount, provinces }
            }
        )
        this.metadata = { incomes }
    }
}
