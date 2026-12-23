import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction, Visibility } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { FactionId } from '../model/board.js'
import { CardId, isNumberCard } from '../model/cards.js'
import type { HydratedZarkCityGameState } from '../model/gameState.js'
import type { HydratedFaction } from '../model/faction.js'

// A number card chosen face down for first place; nobody else knows which until everyone has
// chosen. It stays in the hand: it is the card the colour lays first.
export type Bid = Type.Static<typeof Bid>
export const Bid = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.Bid),
            playerId: Type.String(),
            factionId: FactionId,
            cardId: Visibility.protect(CardId, { policy: Visibility.Policy.Actor })
        })
    ])
)

export const BidValidator = Compile(Bid)

export function isBid(action?: GameAction): action is Bid {
    return action?.type === ActionType.Bid
}

// The number cards a colour may still choose: those it has not shown already.
export function biddable(faction: HydratedFaction): number[] {
    return faction
        .knownHand()
        .filter((cardId) => isNumberCard(cardId) && !faction.shown.includes(cardId))
}

export class HydratedBid extends HydratableAction<typeof Bid> implements Bid {
    declare type: ActionType.Bid
    declare playerId: string
    declare factionId: number
    declare cardId: number

    constructor(data: Bid) {
        super(data, BidValidator)
    }

    isValid(state: HydratedZarkCityGameState): boolean {
        const faction = state.factions.find((candidate) => candidate.id === this.factionId)
        if (faction === undefined || faction.playerId !== this.playerId) return false
        if (!state.bidders.includes(this.factionId) || faction.hasBid === true) return false
        return biddable(faction).includes(this.cardId)
    }

    apply(state: HydratedZarkCityGameState) {
        if (!this.isValid(state)) throw Error('Invalid Bid action')
        const faction = state.faction(this.factionId)
        faction.bid = this.cardId
        faction.hasBid = true
    }
}
