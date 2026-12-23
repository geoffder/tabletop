import { isRoyalty, suitOf } from '@tabletop/card-territory'
import { CARD_URLS, type CoinFace, setCardRules, suitIcon } from '@tabletop/card-territory-ui'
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

// The coins a major or an extra card shows: its power, once for each use, as the stickers draw
// the nearest of Gnostica's powers.
const MAJOR_FACES: Partial<Record<Power, readonly CoinFace[]>> = {
    [Power.Fool]: ['reveal', 'reveal'],
    [Power.Wild]: ['any'],
    [Power.HighPriestess]: ['refresh'],
    [Power.Empress]: ['cupUnlimited'],
    [Power.Emperor]: ['sword', 'trade'],
    [Power.Hierophant]: ['replace'],
    [Power.Lovers]: ['wasteland'],
    [Power.Chariot]: ['rod', 'rod'],
    [Power.Strength]: ['cup', 'cup'],
    [Power.Hermit]: ['relocate'],
    [Power.WheelOfFortune]: ['discFortune'],
    [Power.Justice]: ['trade'],
    [Power.HangedMan]: ['destroySpace'],
    [Power.Death]: ['sword', 'sword'],
    [Power.Temperance]: ['disc'],
    [Power.Devil]: ['orientTarget'],
    [Power.Tower]: ['sword'],
    [Power.Star]: ['refresh'],
    [Power.Moon]: ['relocate'],
    [Power.Sun]: ['disc'],
    [Power.Judgement]: ['recall'],
    [Power.World]: ['copy'],
    [Power.Gateway]: ['rod'],
    [Power.Doppelganger]: ['copy']
}

// The coins a card shows: its suit's power on a pip card, and on royalty the wild power it has
// from the hand besides; a major's or an extra card's own.
export function zarcanaCoinFaces(cardId: number): readonly CoinFace[] {
    if (isFaceDownKey(cardId)) return []
    const suit = suitOf(cardId)
    if (suit !== undefined) {
        return isRoyalty(cardId) ? [suitIcon(suit), 'any'] : [suitIcon(suit)]
    }
    return MAJOR_FACES[cardPower(cardId)] ?? []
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
    return SUIT_FACES[power] ?? MAJOR_FACES[power]?.[0]
}

export function powerCoins(power: Power): readonly CoinFace[] {
    const suit = SUIT_FACES[power]
    return suit ? [suit] : (MAJOR_FACES[power] ?? [])
}

// Tells the shared card drawing about Zarcana's cards: their coins, the names and art of the
// Gateway and the Doppelganger, and those laid face down.
export function useZarcanaCards() {
    setCardRules({
        coinFaces: zarcanaCoinFaces,
        cardName: (cardId) => (isFaceDownKey(cardId) ? 'Face down' : cardName(cardId)),
        artUrl: (cardId) =>
            isExtraCard(cardId) ? extraArtUrl(cardId === GATEWAY) : CARD_URLS[cardId],
        faceDown: isFaceDownKey
    })
}
