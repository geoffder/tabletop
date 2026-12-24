import type { GameAction } from '@tabletop/common'
import { carriesPlay } from '@tabletop/card-territory'
import type { InPlay } from '@tabletop/card-territory-ui'
import {
    carriesFromHand,
    carriesWildPair,
    type HydratedZarcanaGameState,
    isDiscardForWild,
    isFromHand,
    isPlayCard
} from '@tabletop/zarcana'

// Cards in play, shown over the hand: those whose powers are being used that came from no space
// on the board (played from the hand, turned over by the Fool, or discarded for a wild power),
// stacked in the order they came, for as long as their powers last. The game has them on the
// discard pile all along. The card played from the hand is the one the turn's last Play took,
// or the last power use, skip or turn-over that carried a play; the two discarded for a wild
// power are out together, joined under its coin.
export function inPlayOf(state: HydratedZarcanaGameState, actions: readonly GameAction[]): InPlay {
    const cards = [
        ...new Set((state.turn?.frames ?? []).filter(isFromHand).map((frame) => frame.cardId))
    ]
    if (cards.length === 0) return { cards }
    const [played, partner] = playedFrom(
        actions.findLast(
            (action) => isPlayCard(action) || isDiscardForWild(action) || carriesFromHand(action)
        )
    )
    if (played === undefined || !cards.includes(played)) return { cards }
    if (partner !== undefined) return { cards: [played, partner], played, joined: 'any' }
    return { cards, played }
}

// The cards an action took from the hand to use their power.
function playedFrom(action: GameAction | undefined): readonly number[] {
    if (action === undefined) return []
    if (isPlayCard(action)) return [action.cardId]
    if (isDiscardForWild(action)) return action.cardIds
    if (carriesWildPair(action)) return action.wildPair
    return carriesPlay(action) ? [action.play] : []
}
