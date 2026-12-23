import { PyramidSize, sizeName, type Space } from '@tabletop/card-territory'
import { cardName, Power, STOCK } from '@tabletop/zarcana'

// A card named in a sentence: "the Queen of Cups", or a major's own name, "The Chariot".
export function cardInSentence(cardId: number): string {
    const name = cardName(cardId)
    return name.startsWith('The ') || !name.includes(' of ') ? name : `the ${name}`
}

export function pieceName(pieceId: number): string {
    return `${sizeName(STOCK.sizeOf(pieceId))} pyramid`
}

export function sizeWord(size: PyramidSize): string {
    return sizeName(size)
}

export function spaceName(space: Space): string {
    return `${space.x},${space.y}`
}

const POWER_NAMES: Record<Power, string> = {
    [Power.Cup]: 'Cups: grow or clone',
    [Power.Rod]: 'Rods: move',
    [Power.Disc]: 'Discs: build territory',
    [Power.Sword]: 'Swords: attack',
    [Power.Wild]: 'Wild: cups, rods, discs or swords',
    [Power.Fool]: 'The Fool: play two cards from the deck',
    [Power.HighPriestess]: 'The High Priestess: draw two and play again',
    [Power.Empress]: 'The Empress: grow or clone without limit',
    [Power.Emperor]: 'The Emperor: attack and demand cards',
    [Power.Hierophant]: 'The Hierophant: convert',
    [Power.Lovers]: 'The Lovers: a pyramid in the wasteland',
    [Power.Chariot]: 'The Chariot: move twice',
    [Power.Strength]: 'Strength: grow or clone twice',
    [Power.Hermit]: 'The Hermit: move anywhere beside',
    [Power.WheelOfFortune]: 'Wheel of Fortune: hidden territory',
    [Power.Justice]: 'Justice: trade hands',
    [Power.HangedMan]: 'The Hanged Man: destroy this space',
    [Power.Death]: 'Death: attack twice',
    [Power.Temperance]: 'Temperance: build anywhere',
    [Power.Devil]: 'The Devil: turn pyramids nearby',
    [Power.Tower]: 'The Tower: destroy a territory',
    [Power.Star]: 'The Star: draw four',
    [Power.Moon]: 'The Moon: move this territory',
    [Power.Sun]: 'The Sun: build from the hand',
    [Power.Judgement]: 'Judgement: take back discards',
    [Power.World]: 'The World: copy a major on the board',
    [Power.Gateway]: 'The Gateway: teleport',
    [Power.Doppelganger]: 'The Doppelganger: no card to copy'
}

export function powerName(power: Power): string {
    return POWER_NAMES[power]
}
