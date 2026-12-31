import type { HydratedGnosticaGameState } from './gameState.js'

// What everyone can see of a position, with the colour to move: the board, the discard pile,
// how many cards each hand and the draw pile hold, the challenge and the Star Wheel. The hands'
// contents are left out, since no player could tell them apart at the table.
export function positionDescription(state: HydratedGnosticaGameState, toMove: number): string {
    const territories = state.board.territories
        .map((territory) => `${territory.x},${territory.y}:${territory.cardId}`)
        .sort()
    const pyramids = state.board.pyramids
        .map((pyramid) => `${pyramid.x},${pyramid.y}:${pyramid.id}${pyramid.facing[0]}`)
        .sort()
    const discard = [...state.discard].sort((a, b) => a - b)
    const factions = state.factions.map(
        (faction) =>
            `${faction.id}:${faction.handCount}:${faction.zodiac?.segment ?? '-'}:${faction.eliminated ? 'x' : ''}`
    )
    const challenge = state.challenge
        ? `${state.challenge.factionId}${state.challenge.lastTurn ? '!' : ''}`
        : '-'
    return [
        `move ${toMove}`,
        territories.join(' '),
        pyramids.join(' '),
        discard.join(' '),
        factions.join(' '),
        `deck ${state.deck.count()}`,
        `challenge ${challenge}`
    ].join('|')
}

// A 64-bit FNV-1a hash of the description, as hex: state keeps one per turn, so it stays short.
export function positionKey(state: HydratedGnosticaGameState, toMove: number): string {
    const text = positionDescription(state, toMove)
    let high = 0xcbf29ce4
    let low = 0x84222325
    for (let index = 0; index < text.length; index++) {
        low ^= text.charCodeAt(index)
        // Multiply the 64-bit value by the FNV prime 0x100000001b3.
        const lowProduct = low * 0x1b3
        const carry = Math.floor(lowProduct / 0x100000000)
        high = (Math.imul(high, 0x1b3) + Math.imul(low, 0x100) + carry) >>> 0
        low = lowProduct >>> 0
    }
    return high.toString(16).padStart(8, '0') + low.toString(16).padStart(8, '0')
}
