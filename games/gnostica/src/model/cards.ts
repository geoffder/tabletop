import * as Type from 'typebox'
import {
    isMajor,
    isRoyalty,
    rankOf,
    RANKS_PER_SUIT,
    TAROT_CARD_COUNT,
    TAROT_CARDS,
    tarotCardName
} from '@tabletop/card-territory'

export {
    isMajor,
    isRoyalty,
    KING,
    KNIGHT,
    Major,
    MAJOR_COUNT,
    majorName,
    majorOf,
    minorCard,
    PAGE,
    QUEEN,
    rankName,
    rankOf,
    RANKS_PER_SUIT,
    Suit,
    suitName,
    suitOf,
    SUITS
} from '@tabletop/card-territory'

export const CARD_COUNT = TAROT_CARD_COUNT
export const HAND_LIMIT = 6

// The 22 major arcana are ids 0–21 by their number; then each suit's ace to king.
export const CardId = Type.Integer({ minimum: 0, maximum: CARD_COUNT - 1 })
export type CardId = Type.Static<typeof CardId>

export const ALL_CARDS: readonly number[] = TAROT_CARDS

export function isCardId(value: number): boolean {
    return Number.isInteger(value) && value >= 0 && value < CARD_COUNT
}

// What a territory scores, and the step a disc grows it by or a sword shrinks it by.
export function cardValue(cardId: number): 1 | 2 | 3 {
    if (isMajor(cardId)) return 3
    return isRoyalty(cardId) ? 2 : 1
}

// A bid's strength: every major arcana by its number above every minor arcana by its rank.
export function bidStrength(cardId: number): number {
    if (isMajor(cardId)) return RANKS_PER_SUIT + 1 + cardId
    const rank = rankOf(cardId)
    return rank ?? 0
}

export function cardName(cardId: number): string {
    return tarotCardName(cardId)
}
