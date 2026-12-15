import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { GameAction, HydratableAction } from '@tabletop/common'
import { ActionType } from '../definition/actions.js'
import { Coordinate } from '../model/board.js'
import { CardId } from '../model/cards.js'
import type { HydratedGnosticaGameState } from '../model/gameState.js'
import { FactionId, pieceFaction } from '../model/pyramids.js'
import { isTurnFaction } from './acting.js'

export type ActivateCardMetadata = Type.Static<typeof ActivateCardMetadata>
export const ActivateCardMetadata = Type.Object({ cardId: CardId })

// Use a territory's powers through your pyramids on it.
export type ActivateCard = Type.Static<typeof ActivateCard>
export const ActivateCard = Type.Evaluate(
    Type.Intersect([
        Type.Omit(GameAction, ['playerId']),
        Type.Object({
            type: Type.Literal(ActionType.ActivateCard),
            playerId: Type.String(),
            factionId: FactionId,
            x: Coordinate,
            y: Coordinate,
            metadata: Type.Optional(ActivateCardMetadata)
        })
    ])
)

export const ActivateCardValidator = Compile(ActivateCard)

export function isActivateCard(action?: GameAction): action is ActivateCard {
    return action?.type === ActionType.ActivateCard
}

export class HydratedActivateCard
    extends HydratableAction<typeof ActivateCard>
    implements ActivateCard
{
    declare type: ActionType.ActivateCard
    declare playerId: string
    declare factionId: number
    declare x: number
    declare y: number
    declare metadata?: ActivateCardMetadata

    constructor(data: ActivateCard) {
        super(data, ActivateCardValidator)
    }

    static canActivate(state: HydratedGnosticaGameState, factionId: number, x: number, y: number) {
        const space = { x, y }
        if (state.board.territoryAt(space) === undefined) return false
        return state.board
            .pyramidsAt(space)
            .some((pyramid) => pieceFaction(pyramid.id) === factionId)
    }

    isValid(state: HydratedGnosticaGameState): boolean {
        if (!isTurnFaction(state, this.playerId, this.factionId)) return false
        return HydratedActivateCard.canActivate(state, this.factionId, this.x, this.y)
    }

    apply(state: HydratedGnosticaGameState) {
        if (!this.isValid(state)) throw Error('Invalid ActivateCard action')
        const space = { x: this.x, y: this.y }
        const territory = state.board.territoryAt(space)
        if (territory === undefined) throw Error('No territory to activate')
        const turn = state.currentTurn()
        turn.minionIds = state.board
            .pyramidsAt(space)
            .filter((pyramid) => pieceFaction(pyramid.id) === this.factionId)
            .map((pyramid) => pyramid.id)
        turn.optionTaken = true
        state.pushCard(territory.cardId, false)
        this.metadata = { cardId: territory.cardId }
    }
}
