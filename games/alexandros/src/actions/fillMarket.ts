import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { ActionSource, GameAction, HydratableAction } from '@tabletop/common'
import { CardId } from '../model/cards.js'
import { ActionType } from '../definition/actions.js'
import type { HydratedAlexandrosGameState } from '../model/gameState.js'

export type FillMarketMetadata = Type.Static<typeof FillMarketMetadata>
export const FillMarketMetadata = Type.Object({
    turnedUp: Type.Array(CardId)
})

// At the end of a turn, new cards are turned up where some were taken.
export type FillMarket = Type.Static<typeof FillMarket>
export const FillMarket = Type.Evaluate(
    Type.Intersect([
        GameAction,
        Type.Object({
            type: Type.Literal(ActionType.FillMarket),
            revealsInfo: Type.Literal(true),
            metadata: Type.Optional(FillMarketMetadata)
        })
    ])
)

export const FillMarketValidator = Compile(FillMarket)

export function isFillMarket(action?: GameAction): action is FillMarket {
    return action?.type === ActionType.FillMarket
}

export class HydratedFillMarket extends HydratableAction<typeof FillMarket> implements FillMarket {
    declare type: ActionType.FillMarket
    declare revealsInfo: true
    declare metadata?: FillMarketMetadata

    constructor(data: FillMarket) {
        super(data, FillMarketValidator)
    }

    isValid(state: HydratedAlexandrosGameState): boolean {
        return this.source === ActionSource.System && state.hasMarketGap()
    }

    apply(state: HydratedAlexandrosGameState) {
        if (!this.isValid(state)) throw Error('Invalid FillMarket action')
        this.metadata = { turnedUp: state.fillMarket() }
    }
}
