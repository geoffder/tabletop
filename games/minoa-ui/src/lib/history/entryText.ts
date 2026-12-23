import type { StickColor } from '@tabletop/minoa'
import type { PlaceEntry } from './historyEntries.js'

export type Segment =
    | { kind: 'text'; text: string }
    | { kind: 'stick'; color: StickColor }
    // A stick in the colour a player plays.
    | { kind: 'playerStick'; playerId: string }
    | { kind: 'line'; line: number }
    | { kind: 'player'; playerId: string }

const text = (value: string): Segment => ({ kind: 'text', text: value })
const stick = (color: StickColor): Segment => ({ kind: 'stick', color })

// Spaces live inside text segments: Svelte trims whitespace at the edges of template blocks.
// The brief form keeps the action banner to one line.
export function entrySegments(entry: PlaceEntry, brief = false): Segment[] {
    const placed: Segment[] = [
        text(' placed '),
        stick(entry.color),
        text(' on '),
        { kind: 'line', line: entry.line }
    ]
    const filled = entry.filled
        ? brief
            ? [text(', filling the edge')]
            : [
                  text('; '),
                  { kind: 'player', playerId: entry.filled.playerId } satisfies Segment,
                  text(`'s last ${entry.filled.stickIds.length} `),
                  { kind: 'playerStick', playerId: entry.filled.playerId } satisfies Segment,
                  text(' filled the edge')
              ]
        : []
    return [...placed, ...filled, ...gains(entry, brief)]
}

function gains(entry: PlaceEntry, brief: boolean): Segment[] {
    if (entry.gains.length === 0) return []
    if (brief) {
        return entry.gains.flatMap((gain, index) => [
            text(index === 0 ? ', ' : ' '),
            stick(gain.color),
            text(`+${gain.triangles}`)
        ])
    }
    return entry.gains.flatMap((gain, index) => [
        text(index === 0 ? ', scoring ' : ' and '),
        text(`${gain.triangles} for `),
        stick(gain.color)
    ])
}
