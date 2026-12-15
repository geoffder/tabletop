import { pieceFaction, pieceSize, sizeName } from '@tabletop/gnostica'
import type { GnosticaGameSession } from './session.svelte.js'

// A colour by its player's name, and its own colour where a player has two.
export function factionLabel(session: GnosticaGameSession, factionId: number): string {
    const faction = session.gameState.faction(factionId)
    const name = session.getPlayerName(faction.playerId)
    const shared = session.gameState.factionsOf(faction.playerId).length > 1
    return shared ? `${name} (${faction.color})` : name
}

export function pieceLabel(session: GnosticaGameSession, pieceId: number): string {
    const faction = session.gameState.factions.find(
        (candidate) => candidate.id === pieceFaction(pieceId)
    )
    return `${faction?.color ?? ''} ${sizeName(pieceSize(pieceId))}`.trim()
}
