import type { GameAction } from '@tabletop/common'
import type { InPlay } from '@tabletop/card-territory-ui'
import { type HydratedZarcanaGameState, isFromHand, isPlayCard } from '@tabletop/zarcana'

// Cards in play, shown over the hand: those whose powers are being used that came from no space
// on the board (played from the hand, turned over by the Fool, or discarded for a wild power),
// stacked in the order they came, for as long as their powers last. The game has them on the
// discard pile all along. The card played from the hand is the one the turn's last Play took.
export function inPlayOf(state: HydratedZarcanaGameState, actions: readonly GameAction[]): InPlay {
    const cards = [
        ...new Set((state.turn?.frames ?? []).filter(isFromHand).map((frame) => frame.cardId))
    ]
    if (cards.length === 0) return { cards }
    const played = actions.findLast(isPlayCard)?.cardId
    return played !== undefined && cards.includes(played) ? { cards, played } : { cards }
}
