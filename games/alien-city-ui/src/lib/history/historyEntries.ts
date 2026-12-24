import { assertExists, isCallGameAction, type GameAction } from '@tabletop/common'
import {
    isBuild,
    isCapTower,
    isSkipCap,
    structure,
    type Guild,
    type Lot,
    type StructureId,
    type StructureKind
} from '@tabletop/alien-city'

type Span = { id: string; firstIndex: number; lastIndex: number }

export type BuiltStructure = { kind: StructureKind; guild: Guild; lot: Lot }
// The tower capped, with its lot when the history shown holds its build.
export type CappedTower = { guild: Guild; lot?: Lot }

// A build and the cap or skip after it; or the build alone while the choice to cap is still to
// come, or when it ended the game.
export type TurnEntry = Span & {
    kind: 'turn'
    playerId: string
    built: BuiltStructure
    capped?: CappedTower
    passedPlayerId?: string
}

// A cap or skip whose build came before the history shown begins.
export type CapEntry = Span & {
    kind: 'cap'
    playerId: string
    capped?: CappedTower
    passedPlayerId?: string
}

// A game called, conceded or ended as stalled.
export type CallEntry = Span & { kind: 'call'; action: GameAction }

export type HistoryEntry = TurnEntry | CapEntry | CallEntry

export function historyEntries(actions: readonly GameAction[]): HistoryEntry[] {
    const entries: HistoryEntry[] = []
    const lots = new Map<StructureId, Lot>()
    actions.forEach((action, index) => {
        const span = { id: action.id, firstIndex: index, lastIndex: index }
        if (isBuild(action)) {
            assertExists(action.metadata, 'A processed build records its structure')
            lots.set(action.metadata.structureId, action.lot)
            entries.push({
                ...span,
                kind: 'turn',
                playerId: action.playerId,
                built: { kind: action.kind, guild: action.guild, lot: action.lot },
                ...(action.metadata.passedPlayerId
                    ? { passedPlayerId: action.metadata.passedPlayerId }
                    : {})
            })
        } else if (isCapTower(action) || isSkipCap(action)) {
            const capped = isCapTower(action)
                ? { guild: structure(action.towerId).guild, lot: lots.get(action.towerId) }
                : undefined
            const passedPlayerId = action.metadata?.passedPlayerId
            const previous = entries.at(-1)
            if (
                previous?.kind === 'turn' &&
                previous.playerId === action.playerId &&
                previous.lastIndex === index - 1
            ) {
                previous.lastIndex = index
                if (capped) previous.capped = capped
                if (passedPlayerId) previous.passedPlayerId = passedPlayerId
            } else {
                entries.push({
                    ...span,
                    kind: 'cap',
                    playerId: action.playerId,
                    ...(capped ? { capped } : {}),
                    ...(passedPlayerId ? { passedPlayerId } : {})
                })
            }
        } else if (isCallGameAction(action)) {
            entries.push({ ...span, kind: 'call', action })
        }
    })
    return entries
}
