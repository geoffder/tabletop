import { lotName, StructureKind, type Guild } from '@tabletop/alien-city'
import type { CapEntry, CappedTower, TurnEntry } from './historyEntries.js'

export type Segment =
    | { kind: 'text'; text: string }
    | { kind: 'lot'; lot: string }
    | { kind: 'structure'; structure: StructureKind; guild: Guild }
    | { kind: 'player'; playerId: string }

const text = (value: string): Segment => ({ kind: 'text', text: value })
const lot = (value: number): Segment => ({ kind: 'lot', lot: lotName(value) })

const GUILD_NAMES: Record<Guild, string> = {
    red: 'red',
    blue: 'blue',
    green: 'green',
    black: 'black'
}

function capSegments(capped: CappedTower | undefined, brief: boolean): Segment[] {
    if (capped === undefined) return []
    return [
        text(brief ? ', capped ' : ' and capped the '),
        { kind: 'structure', structure: StructureKind.Tower, guild: capped.guild },
        text(`${GUILD_NAMES[capped.guild]} tower`),
        ...(capped.lot === undefined ? [] : [text(brief ? ' ' : ' on '), lot(capped.lot)])
    ]
}

function passSegments(passedPlayerId: string | undefined, brief: boolean): Segment[] {
    if (passedPlayerId === undefined) return []
    return [
        text('; '),
        { kind: 'player', playerId: passedPlayerId },
        text(brief ? ' cannot build' : ' could not build, and was passed over')
    ]
}

// Spaces live inside text segments: Svelte trims whitespace at the edges of template blocks.
// The brief form keeps the action banner to one line; the history panel uses the full one.
export function entrySegments(entry: TurnEntry | CapEntry, brief = false): Segment[] {
    if (entry.kind === 'cap') {
        return [
            ...(entry.capped
                ? capSegments(entry.capped, brief).map((segment, index) =>
                      index === 0 ? text(' capped the ') : segment
                  )
                : [text(' capped no tower')]),
            ...passSegments(entry.passedPlayerId, brief)
        ]
    }
    const { kind, guild } = entry.built
    return [
        text(brief ? ' built ' : ' built a '),
        { kind: 'structure', structure: kind, guild },
        text(`${GUILD_NAMES[guild]} ${kind}${brief ? ' ' : ' on '}`),
        lot(entry.built.lot),
        ...capSegments(entry.capped, brief),
        ...passSegments(entry.passedPlayerId, brief)
    ]
}
