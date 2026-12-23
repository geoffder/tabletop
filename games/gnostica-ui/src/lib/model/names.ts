import type { Facing } from '@tabletop/gnostica'
import { tableFacing } from '@tabletop/card-territory-ui'
import type { Describer } from '$lib/history/describe.js'
import type { GnosticaGameSession } from './session.svelte.js'

// A colour by its player's name, and its own colour where a player has two.
export function factionLabel(session: GnosticaGameSession, factionId: number): string {
    const faction = session.gameState.faction(factionId)
    const name = session.getPlayerName(faction.playerId)
    const shared = session.gameState.factionsOf(faction.playerId).length > 1
    return shared ? `${name} (${faction.color})` : name
}

// How the history and the waiting panel name colours, pyramids and facings.
export function describerOf(session: GnosticaGameSession): Describer {
    const faction = (factionId: number) => session.gameState.faction(factionId)
    return {
        factionName: (factionId) => factionLabel(session, factionId),
        possessive: (factionId) => {
            const { playerId, color } = faction(factionId)
            const name = session.getPlayerName(playerId)
            const shared = session.gameState.factionsOf(playerId).length > 1
            return shared ? `${name}'s ${color}` : `${name}'s`
        },
        playerName: (playerId) => session.getPlayerName(playerId),
        samePlayer: (a, b) => faction(a).playerId === faction(b).playerId,
        colorOf: (factionId) => faction(factionId).color,
        tableFacing: (facing: Facing) => tableFacing(session.layout, facing)
    }
}
