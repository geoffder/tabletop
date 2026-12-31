import type { GameAction } from '@tabletop/common'
import { carriesPlay } from '@tabletop/card-territory'
import {
    type HydratedGnosticaGameState,
    isActivateCard,
    isCardFrame,
    isEndTurn,
    isPlayCard,
    isTurnOverCard,
    isUsePower
} from '@tabletop/gnostica'

// Cards in play, shown over the hand: the card played from the hand, any the Fool turned
// over and any the World copied, stacked in the order they came, for as long as any of them
// still has powers to use. A card spent before the others stays in the stack (the game drops
// it, so the stack is read from the turn's actions), and all go to the discard pile together
// once the last is spent; the game has them there all along. A position opened without its
// actions shows the cards the game still holds in play.
export type InPlay = { cards: number[]; played?: number }

export function inPlayOf(state: HydratedGnosticaGameState, actions: readonly GameAction[]): InPlay {
    const frames = (state.turn?.frames ?? []).filter(isCardFrame)
    const live = frames.filter((frame) => frame.allMinions)
    if (live.length === 0) return { cards: [] }
    // Back through the turn to the card that began it: played, or activated on the board.
    const came: { cardId: number; copy: boolean }[] = []
    let played: number | undefined
    for (let index = actions.length - 1; index >= 0; index--) {
        const action = actions[index]
        if (isTurnOverCard(action)) {
            const cardId = action.metadata?.cardId
            if (cardId !== undefined) came.unshift({ cardId, copy: false })
        } else if (isUsePower(action)) {
            const copied = action.metadata?.copied
            if (copied !== undefined) came.unshift({ cardId: copied, copy: true })
        } else if (isPlayCard(action)) {
            played = action.cardId
            came.unshift({ cardId: action.cardId, copy: false })
            break
        } else if (isActivateCard(action) || isEndTurn(action)) break
        // The first step taken with a card played from the hand carries the play
        if (carriesPlay(action)) {
            played = action.play
            came.unshift({ cardId: action.play, copy: false })
            break
        }
    }
    // A card copied is in play over the hand only when the card copying it was.
    const cards: number[] = []
    for (const { cardId, copy } of came) {
        if ((!copy || cards.length > 0) && !cards.includes(cardId)) cards.push(cardId)
    }
    for (const frame of live) {
        if (!cards.includes(frame.cardId)) cards.push(frame.cardId)
    }
    const first = frames[0]
    if (played === undefined && first?.allMinions && actions.length === 0) {
        played = first.cardId
    }
    return { cards, played }
}

// The discard pile as it shows, without the cards in play.
export function shownDiscardOf(state: HydratedGnosticaGameState, inPlay: InPlay): number[] {
    return state.discard.filter((cardId) => !inPlay.cards.includes(cardId))
}
