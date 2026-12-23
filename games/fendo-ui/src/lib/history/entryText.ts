import { Color } from '@tabletop/common'
import {
    EndReason,
    pawnColor,
    type ClosedArea,
    type GameEnding,
    type Geometry,
    type PawnColor
} from '@tabletop/fendo'
import type { PlaceEntry, TurnEntry } from './historyEntries.js'

// A fence is named by the squares either side of it, parted by a bar as the fence parts them.
export type Segment =
    | { kind: 'text'; text: string }
    | { kind: 'square'; square: string }
    | { kind: 'fence'; squares: [string, string] }

const text = (value: string): Segment => ({ kind: 'text', text: value })

export const colorName = (color: PawnColor) => (color === Color.White ? 'White' : 'Orange')

function closedSegments(closed: ClosedArea[], brief: boolean): Segment[] {
    if (closed.length === 0) return []
    const parts = closed.map(
        (area, index) =>
            `${area.squares}${index === 0 && !brief ? (area.squares === 1 ? ' square' : ' squares') : ''} for ${colorName(pawnColor(area.pawnId))}`
    )
    return [text(`${brief ? ', closing ' : ', closing off '}${parts.join(' and ')}`)]
}

function endingSegments(ending: GameEnding, brief: boolean): Segment[] {
    const score = `White ${ending.white}, Orange ${ending.orange}`
    if (ending.reason === EndReason.Majority) {
        return [text(brief ? `; majority, ${score}` : `, giving a majority of the board: ${score}`)]
    }
    return [text(brief ? `; ${score}` : `, closing the last open area: ${score}`)]
}

// Spaces live inside text segments: Svelte trims whitespace at the edges of template blocks.
// The brief form keeps the action banner to one line; the history panel uses the full one.
export function entrySegments(
    entry: TurnEntry | PlaceEntry,
    geometry: Geometry,
    passedName: (playerId: string) => string,
    brief = false
): Segment[] {
    const square = (value: number): Segment => ({
        kind: 'square',
        square: geometry.squareName(value)
    })
    const segments: Segment[] = []
    if (entry.kind === 'place') {
        segments.push(text(' placed a pawn on '), square(entry.square))
    } else {
        if (entry.move) {
            segments.push(
                text(' moved '),
                square(entry.move.from),
                text('–'),
                square(entry.move.to)
            )
        }
        if (entry.fence !== undefined) {
            const [a, b] = geometry.squaresOf(entry.fence)
            segments.push(
                text(entry.move ? (brief ? ', fenced ' : ' and fenced ') : ' fenced '),
                { kind: 'fence', squares: [geometry.squareName(a), geometry.squareName(b)] },
                ...closedSegments(entry.closed, brief)
            )
        }
        if (entry.ending) segments.push(...endingSegments(entry.ending, brief))
    }
    if (entry.passedPlayerId !== undefined) {
        const name = passedName(entry.passedPlayerId)
        segments.push(text(brief ? `; ${name} must pass` : `; ${name} has no move and passes`))
    }
    return segments
}
