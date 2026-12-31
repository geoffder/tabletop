import * as Type from 'typebox'
import { assertExists } from '@tabletop/common'

export enum Emblem {
    Temple = 'temple',
    Amphora = 'amphora',
    Horse = 'horse',
    Lyre = 'lyre',
    Helmet = 'helmet'
}

export const EMBLEMS = [
    Emblem.Temple,
    Emblem.Amphora,
    Emblem.Horse,
    Emblem.Lyre,
    Emblem.Helmet
] as const

export const CARDS_PER_EMBLEM = 11
export const CARD_COUNT = EMBLEMS.length * CARDS_PER_EMBLEM

export type CardId = Type.Static<typeof CardId>
export const CardId = Type.Integer({ minimum: 0, maximum: CARD_COUNT - 1 })

export const ALL_CARDS: readonly CardId[] = Array.from({ length: CARD_COUNT }, (_, id) => id)

export function emblemOf(cardId: CardId): Emblem {
    const emblem = EMBLEMS[Math.floor(cardId / CARDS_PER_EMBLEM)]
    assertExists(emblem, `There is no card ${cardId}`)
    return emblem
}

export function cardsOf(cardIds: readonly CardId[], emblem: Emblem): CardId[] {
    return cardIds.filter((cardId) => emblemOf(cardId) === emblem)
}
