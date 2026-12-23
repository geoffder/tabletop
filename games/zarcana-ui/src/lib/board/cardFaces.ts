import backEmblem from '$lib/images/back-emblem.webp'
import { isRoyalty, suitOf } from '@tabletop/card-territory'
import {
    CARD_URLS,
    type CoinFace,
    type CoinPlace,
    setCardRules,
    SLASHED_GOLD_BACK,
    suitIcon
} from '@tabletop/card-territory-ui'
import { cardName, cardPower, GATEWAY, isExtraCard, Power } from '@tabletop/zarcana'
import { extraArtUrl } from './extraArt.js'

// A card laid face down on the board is drawn under a key of its own, past every card's id: the
// hidden card's id beyond FACE_DOWN.
export const FACE_DOWN = 1000

export function faceDownKey(hiddenId: number): number {
    return FACE_DOWN + hiddenId
}

export function isFaceDownKey(cardId: number): boolean {
    return cardId >= FACE_DOWN
}

// The coin a major or an extra card shows: one, as every card in Zarcana has one action, as the
// rulebook's stickers draw it, those in perspective traced from them; the shared coin where
// another title's power does the same (the Magician's wild, the Hierophant's replacing, the
// Gateway's winged pyramid, Justice's trade, Judgement's cards back, the World's chameleon).
const MAJOR_FACES: Partial<Record<Power, CoinFace>> = {
    [Power.Fool]: 'playTwice',
    [Power.Wild]: 'any',
    [Power.HighPriestess]: 'drawAgain',
    [Power.Empress]: 'cupLimitless',
    [Power.Emperor]: 'swordDemand',
    [Power.Hierophant]: 'replace',
    [Power.Lovers]: 'wasteland',
    [Power.Chariot]: 'rodTwice',
    [Power.Strength]: 'cupTwice',
    [Power.Hermit]: 'rodLimitless',
    [Power.WheelOfFortune]: 'hiddenTerritory',
    [Power.Justice]: 'trade',
    [Power.HangedMan]: 'destroySpace',
    [Power.Death]: 'swordTwice',
    [Power.Temperance]: 'discUnlimited',
    [Power.Devil]: 'reorientNeighbours',
    [Power.Tower]: 'destroyTerritory',
    [Power.Star]: 'drawFour',
    [Power.Moon]: 'transport',
    [Power.Sun]: 'buildFromHand',
    [Power.Judgement]: 'recall',
    [Power.World]: 'copy',
    [Power.Gateway]: 'relocate',
    [Power.Doppelganger]: 'mimicDiscard'
}

// The coin a card shows: its suit's power on a minor card; royalty's wild coin in the hand, where
// it is wild, and its suit's on the board, where it has its suit's power alone, as when it is
// about to be laid there; a major's or an extra card's own.
export function zarcanaCoinFaces(cardId: number, place: CoinPlace): readonly CoinFace[] {
    if (isFaceDownKey(cardId)) return []
    const suit = suitOf(cardId)
    if (suit !== undefined) return [place === 'hand' && isRoyalty(cardId) ? 'any' : suitIcon(suit)]
    const face = MAJOR_FACES[cardPower(cardId)]
    return face ? [face] : []
}

// The coin of a power used: a suit's, or the first of a major's or an extra card's. A wild
// power is recorded as the suit it took.
const SUIT_FACES: Partial<Record<Power, CoinFace>> = {
    [Power.Cup]: 'cup',
    [Power.Rod]: 'rod',
    [Power.Disc]: 'disc',
    [Power.Sword]: 'sword'
}

export function powerCoin(power: Power): CoinFace | undefined {
    return SUIT_FACES[power] ?? MAJOR_FACES[power]
}

// Tells the shared card drawing about Zarcana's cards: their coins, the names and art of the
// Gateway and the Doppelganger, and those laid face down.
export function useZarcanaCards() {
    setCardRules({
        coinFaces: zarcanaCoinFaces,
        cardName: (cardId) => (isFaceDownKey(cardId) ? 'Face down' : cardName(cardId)),
        artUrl: (cardId) =>
            isExtraCard(cardId) ? extraArtUrl(cardId === GATEWAY) : CARD_URLS[cardId],
        faceDown: isFaceDownKey,
        backEmblem,
        backDesign: SLASHED_GOLD_BACK
    })
}
