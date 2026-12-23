import { describe, expect, it } from 'vitest'
import { Color } from '@tabletop/common'
import { EndReason, geometryOf } from '@tabletop/fendo'
import { entrySegments, type Segment } from './entryText.js'
import type { PlaceEntry, TurnEntry } from './historyEntries.js'

const geometry = geometryOf(7)
const sq = (name: string) => geometry.parseSquare(name)
const span = { id: 'x', firstIndex: 0, lastIndex: 1, playerId: 'a' }
const names = (playerId: string) => (playerId === 'b' ? 'Bob' : 'Alice')

// The line as read, with a fence's bar written as "|".
function read(segments: Segment[]): string {
    return segments
        .map((segment) =>
            segment.kind === 'text'
                ? segment.text
                : segment.kind === 'square'
                  ? segment.square
                  : segment.squares.join('|')
        )
        .join('')
}

const turn = (fields: Partial<TurnEntry>): TurnEntry => ({
    ...span,
    kind: 'turn',
    color: Color.White,
    closed: [],
    ...fields
})

describe('entrySegments', () => {
    it('says a move and its fence, spaces inside the text', () => {
        const entry = turn({
            move: { from: sq('D1'), to: sq('D3') },
            fence: geometry.parseEdge('D3-D4')
        })
        expect(read(entrySegments(entry, geometry, names))).toBe(' moved D1–D3 and fenced D3|D4')
        expect(read(entrySegments(entry, geometry, names, true))).toBe(' moved D1–D3, fenced D3|D4')
    })

    it('counts the areas a fence closed, and the pass it brought', () => {
        const entry = turn({
            fence: geometry.parseEdge('A1-B1'),
            closed: [
                { pawnId: 0, squares: 1 },
                { pawnId: 7, squares: 12 }
            ],
            passedPlayerId: 'b'
        })
        expect(read(entrySegments(entry, geometry, names))).toBe(
            ' fenced A1|B1, closing off 1 square for White and 12 for Orange; Bob has no move and passes'
        )
        expect(read(entrySegments(entry, geometry, names, true))).toBe(
            ' fenced A1|B1, closing 1 for White and 12 for Orange; Bob must pass'
        )
    })

    it('says how the game ended', () => {
        const ending = { reason: EndReason.Majority, winnerId: 'a', white: 45, orange: 0 }
        const entry = turn({ fence: geometry.parseEdge('A1-B1'), ending })
        expect(read(entrySegments(entry, geometry, names, true))).toBe(
            ' fenced A1|B1; majority, White 45, Orange 0'
        )
    })

    it('says a placement', () => {
        const entry: PlaceEntry = { ...span, kind: 'place', color: Color.Orange, square: sq('A6') }
        expect(read(entrySegments(entry, geometry, names))).toBe(' placed a pawn on A6')
    })
})
