import { type Facing, type PyramidSize, sizeName } from '@tabletop/card-territory'

// How the history and the waiting panel name colours and the way pyramids point, the same in
// every card-territory title (CardTableSession's describer).
export type Describer = {
    // A colour by its player's name, with the colour where a player has two: "Alice (red)".
    factionName: (factionId: number) => string
    // The same as an owner: "Alice's", or "Alice's red".
    possessive: (factionId: number) => string
    // A player by name, for those an ending names: "Bob".
    playerName: (playerId: string) => string
    // Whether two colours are one player's.
    samePlayer: (a: number, b: number) => boolean
    colorOf: (factionId: number) => string
    // Which way a facing points on the table as it is seen, for words like "right".
    tableFacing: (facing: Facing) => Facing
}

// What a pyramid's id says of it: its colour and its size.
export type PieceWords = {
    factionOf: (pieceId: number) => number
    sizeOf: (pieceId: number) => PyramidSize
}

const FACING_WORDS: Record<string, string> = {
    up: 'upright',
    north: 'to point away',
    east: 'to point right',
    south: 'to point towards you',
    west: 'to point left'
}

// Which way a pyramid was turned, as seen across the table: "to point right", "upright".
export function facingWords(facing: Facing, names: Describer): string {
    return FACING_WORDS[names.tableFacing(facing)] ?? ''
}

// A pyramid as the colour acting would speak of it: "their small pyramid", "their red small
// pyramid" (the player's other colour), or "Bob's small pyramid".
export function pieceWords(
    pieceId: number,
    actor: number,
    names: Describer,
    pieces: PieceWords
): string {
    const owner = pieces.factionOf(pieceId)
    const size = sizeName(pieces.sizeOf(pieceId))
    if (owner === actor) return `their ${size} pyramid`
    if (names.samePlayer(owner, actor)) return `their ${names.colorOf(owner)} ${size} pyramid`
    return `${names.possessive(owner)} ${size} pyramid`
}

export function spacesWord(count: number): string {
    return `${count} ${count === 1 ? 'space' : 'spaces'}`
}

// "A", "A and B", or "A, B, and C".
export function andList(items: readonly string[]): string {
    if (items.length <= 2) return items.join(' and ')
    return `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`
}

// What a turn's steps did, in the history and the waiting panel, the same words for the same
// deed in every title, after the name of who did it.
export const DID = {
    activated: (card?: string) => `activated ${card ?? 'a card'}`,
    played: (card: string) => `played ${card}`,
    drew: (count: number) => `drew ${count}`,
    passed: 'passed',
    turnedOver: (card?: string) =>
        card === undefined
            ? 'turned over nothing: the draw pile was empty'
            : `turned over ${card} and played it`,
    added: (size: string, on?: string) => `added a ${size} pyramid${on ? ` on ${on}` : ''}`,
    laid: (card: string, fromDrawPile = false) =>
        fromDrawPile ? `laid ${card} from the draw pile` : `laid ${card}`,
    moved: (piece: string, spaces?: number, onto?: string) =>
        `moved ${piece}${spaces === undefined ? '' : ` ${spacesWord(spaces)}`}${onto ? ` onto ${onto}` : ''}`,
    grew: (piece: string, size?: string) =>
        size === undefined ? `grew ${piece}` : `grew ${piece} to ${size}`,
    shrank: (thing: string, to: string) => `shrank ${thing} to ${to}`,
    destroyed: (thing: string) => `destroyed ${thing}`,
    turned: (piece: string, facing: string) => `turned ${piece} ${facing}`.trim(),
    replaced: (piece: string) => `replaced ${piece} with one of their own`,
    sent: (thing: string, to?: string) =>
        to === undefined ? `sent ${thing} across the board` : `sent ${thing} to ${to}`,
    traded: (withName?: string) =>
        withName === undefined ? 'traded hands' : `traded hands with ${withName}`,
    took: (cards: readonly string[]) => `took ${andList(cards)} from the discards`,
    copied: (card?: string) =>
        card === undefined ? "copied another major arcana's powers" : `copied ${card}`,
    // Pyramids taken off besides the one named: "; Bob's small pyramid was lost to the void".
    lost: (pieces: readonly string[], where: string) =>
        pieces.length === 0
            ? ''
            : `; ${andList(pieces)} ${pieces.length === 1 ? 'was' : 'were'} ${where}`
}
