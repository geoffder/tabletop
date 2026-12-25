import { asPyramidColor, type Winner } from '@tabletop/card-territory-ui'
import { cardValue, EndReason, type HydratedGnosticaGameState } from '@tabletop/gnostica'

// The colours whose territories won the game: the challenger's, whose points met the challenge, or
// all those left standing. A draw has none.
export function winnersOf(state: HydratedGnosticaGameState, challengerId: number): Winner[] {
    const { board, endReason, factions } = state
    return factions
        .filter((faction) =>
            endReason === EndReason.Challenge
                ? faction.id === challengerId
                : endReason === EndReason.LastStanding && faction.isActive()
        )
        .map((faction) => ({
            color: asPyramidColor(faction.color),
            held: board.territories
                .filter((territory) => board.controls(faction.id, territory))
                .map((territory) => ({ space: territory, value: cardValue(territory.cardId) }))
        }))
}
