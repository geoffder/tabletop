import { tarotCardName } from '@tabletop/card-territory'
import { CARD_URLS } from '../images/cardUrls.generated.js'
import type { CoinFace } from './icons.js'

// What a title tells the shared card drawing about its cards: the coins each card shows, its
// name, its art, and whether it lies face down. A title sets them once, as it loads (setCardRules); they default to the
// tarot's names and art, without coins.
export type CardRules = {
    coinFaces: (cardId: number) => readonly (CoinFace | undefined)[]
    cardName: (cardId: number) => string
    artUrl: (cardId: number) => string | undefined
    // A card on the board laid face down, drawn by its back.
    faceDown: (cardId: number) => boolean
}

export const cardRules: CardRules = {
    coinFaces: () => [],
    cardName: tarotCardName,
    artUrl: (cardId) => CARD_URLS[cardId],
    faceDown: () => false
}

export function setCardRules(rules: Partial<CardRules>) {
    Object.assign(cardRules, rules)
}
