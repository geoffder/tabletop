import { suitOf } from '@tabletop/card-territory'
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

// The coin a major or an extra card shows: one, as every card in Zarcana has one action, the
// nearest of the shared powers' coins to what it does.
const MAJOR_FACES: Partial<Record<Power, CoinFace>> = {
    [Power.Fool]: 'reveal',
    [Power.Wild]: 'any',
    [Power.HighPriestess]: 'refresh',
    [Power.Empress]: 'cupUnlimited',
    [Power.Emperor]: 'sword',
    [Power.Hierophant]: 'replace',
    [Power.Lovers]: 'wasteland',
    [Power.Chariot]: 'rod',
    [Power.Strength]: 'cup',
    [Power.Hermit]: 'relocate',
    [Power.WheelOfFortune]: 'discFortune',
    [Power.Justice]: 'trade',
    [Power.HangedMan]: 'destroySpace',
    [Power.Death]: 'sword',
    [Power.Temperance]: 'disc',
    [Power.Devil]: 'orientTarget',
    [Power.Tower]: 'sword',
    [Power.Star]: 'refresh',
    [Power.Moon]: 'relocate',
    [Power.Sun]: 'disc',
    [Power.Judgement]: 'recall',
    [Power.World]: 'copy',
    [Power.Gateway]: 'rod',
    [Power.Doppelganger]: 'copy'
}

// The coin a card shows: its suit's power on a minor card, royalty included (wild only from the
// hand, which its coin leaves unsaid, as on the board it has its suit's power alone); a major's
// or an extra card's own.
export function zarcanaCoinFaces(cardId: number): readonly CoinFace[] {
    if (isFaceDownKey(cardId)) return []
    const suit = suitOf(cardId)
    if (suit !== undefined) return [suitIcon(suit)]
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
        faceDown: isFaceDownKey
    })
}
