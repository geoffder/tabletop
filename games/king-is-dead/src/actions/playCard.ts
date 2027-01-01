import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assert, GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { ActionCard, Card, CunningCard } from '../model/cards.js'
import type { HydratedKingIsDeadGameState } from '../model/gameState.js'
import { Region } from '../model/map.js'
import { Move, Transfer } from '../model/places.js'

// More than any card moves.
const MOST_MOVES = 4

export type Negotiation = Type.Static<typeof Negotiation>
export const Negotiation = Type.Object({
    one: Type.Enum(Region),
    other: Type.Enum(Region),
    // The one of the two whose place the negotiation disc fixes.
    fixed: Type.Enum(Region)
})

export type PlayCardMetadata = Type.Static<typeof PlayCardMetadata>
export const PlayCardMetadata = Type.Object({
    // The card whose effect was carried out: another than the one played for a spy.
    effect: Card,
    transfers: Type.Array(Transfer)
})

// A card from the hand and what it does: followers sent somewhere, or two regions trading places
// in the order of the struggles. Neither, when the card can do nothing.
export type PlayCard = Type.Static<typeof PlayCard>
export const PlayCard = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.PlayCard),
            playerId: Type.String(),
            card: Card,
            // Whose latest card a spy copies.
            spiedPlayerId: Type.Optional(Type.String()),
            moves: Type.Array(Move, { maxItems: MOST_MOVES }),
            negotiation: Type.Optional(Negotiation),
            metadata: Type.Optional(PlayCardMetadata)
        })
    ])
)

export const PlayCardValidator = Compile(PlayCard)

export function isPlayCard(action?: GameAction): action is PlayCard {
    return action?.type === ActionType.PlayCard
}

export class HydratedPlayCard extends HydratableAction<typeof PlayCard> implements PlayCard {
    declare type: ActionType.PlayCard
    declare playerId: string
    declare card: Card
    declare spiedPlayerId?: string
    declare moves: Move[]
    declare negotiation?: Negotiation
    declare metadata?: PlayCardMetadata

    constructor(data: PlayCard) {
        super(data, PlayCardValidator)
    }

    isValid(state: HydratedKingIsDeadGameState): boolean {
        return (
            state.playableCards(this.playerId).includes(this.card) &&
            this.resolved(state) !== undefined
        )
    }

    apply(state: HydratedKingIsDeadGameState) {
        const resolved = this.resolved(state)
        assert(
            resolved && state.playableCards(this.playerId).includes(this.card),
            'Invalid PlayCard action'
        )
        const { effect, transfers } = resolved
        if (this.negotiation) state.negotiate(this.negotiation)
        state.carryOut(transfers)
        state.notePlay(this.playerId, this.card, effect, transfers)
        this.metadata = { effect, transfers }
    }

    // What the card does as it is played here, or nothing if it may not be played so.
    private resolved(state: HydratedKingIsDeadGameState): PlayCardMetadata | undefined {
        const effect = this.effectIn(state)
        if (effect === undefined) return undefined
        if (effect === ActionCard.Negotiate) {
            if (this.moves.length > 0) return undefined
            const allowed = this.negotiation
                ? state.canNegotiate(this.negotiation)
                : state.negotiableRegions().length === 0
            return allowed ? { effect, transfers: [] } : undefined
        }
        if (this.negotiation) return undefined
        const transfers = state.transfersOf(this.playerId, effect, this.moves)
        return transfers && { effect, transfers }
    }

    // A spy with nobody to copy does nothing.
    private effectIn(state: HydratedKingIsDeadGameState): Card | undefined {
        if (this.card !== CunningCard.Spy) {
            return this.spiedPlayerId === undefined ? this.card : undefined
        }
        const spied = state.spiedPlayerIds(this.playerId)
        if (this.spiedPlayerId === undefined) return spied.length === 0 ? this.card : undefined
        if (!spied.includes(this.spiedPlayerId)) return undefined
        return state.getPlayerState(this.spiedPlayerId).topCard()
    }
}
