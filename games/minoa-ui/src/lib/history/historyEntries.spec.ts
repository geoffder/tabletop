import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import { ActionType, StickColor, type PlaceStick } from '@tabletop/minoa'
import { historyEntries } from './historyEntries.js'
import { entrySegments, type Segment } from './entryText.js'

function placed(index: number, metadata: PlaceStick['metadata']): PlaceStick {
    return {
        id: `a${index}`,
        gameId: 'g',
        source: ActionSource.User,
        playerId: 'alice',
        type: ActionType.PlaceStick,
        line: 7,
        index,
        metadata
    }
}

const joined = (segments: Segment[]) =>
    segments
        .map((segment) => {
            switch (segment.kind) {
                case 'text':
                    return segment.text
                case 'stick':
                    return `[${segment.color}]`
                case 'playerStick':
                    return `[${segment.playerId}'s]`
                case 'player':
                    return segment.playerId
                case 'line':
                    return `line ${segment.line}`
            }
        })
        .join('')

describe('historyEntries', () => {
    it('makes one entry of each placed stick, with what it filled and scored', () => {
        const actions: GameAction[] = [
            placed(0, { stickId: 0, color: StickColor.Black, gains: [] }),
            placed(1, {
                stickId: 1,
                color: StickColor.Red,
                filledPlayerId: 'bob',
                filledStickIds: [2, 3],
                gains: [{ color: StickColor.Blue, triangles: 7 }]
            })
        ]
        const entries = historyEntries(actions)
        expect(entries.map((entry) => entry.kind)).toEqual(['place', 'place'])
        expect(entries[1]).toMatchObject({
            color: StickColor.Red,
            filled: { playerId: 'bob', stickIds: [2, 3] },
            gains: [{ color: StickColor.Blue, triangles: 7 }]
        })
    })

    it('refuses a placed stick with no record of what it did', () => {
        expect(() => historyEntries([placed(0, undefined)])).toThrow()
    })
})

describe('entrySegments', () => {
    const [plain, filling] = historyEntries([
        placed(0, { stickId: 0, color: StickColor.Black, gains: [] }),
        placed(1, {
            stickId: 1,
            color: StickColor.Red,
            filledPlayerId: 'bob',
            filledStickIds: [2, 3],
            gains: [
                { color: StickColor.Red, triangles: 5 },
                { color: StickColor.Blue, triangles: 7 }
            ]
        })
    ])

    it('says where a stick went, with the spaces inside the text', () => {
        if (plain.kind !== 'place') throw Error('A placed stick')
        expect(joined(entrySegments(plain))).toBe(' placed [Black] on line 7')
    })

    it('tells the edge filled and the triangles scored, in full and briefly', () => {
        if (filling.kind !== 'place') throw Error('A placed stick')
        expect(joined(entrySegments(filling))).toBe(
            " placed [Red] on line 7; bob's last 2 [bob's] filled the edge, scoring 5 for [Red] and 7 for [Blue]"
        )
        expect(joined(entrySegments(filling, true))).toBe(
            ' placed [Red] on line 7, filling the edge, [Red]+5 [Blue]+7'
        )
    })
})
