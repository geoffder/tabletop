import { describe, expect, it } from 'vitest'
import { ActionSource, type GameAction } from '@tabletop/common'
import { ActionType, Guild, parseLot, StructureKind } from '@tabletop/alien-city'
import { historyEntries } from './historyEntries.js'
import { entrySegments, type Segment } from './entryText.js'

let counter = 0
function action(fields: { type: string } & Record<string, unknown>): GameAction {
    counter += 1
    return { id: `a${counter}`, gameId: 'g', source: ActionSource.User, ...fields }
}

const build = (
    playerId: string,
    guild: Guild,
    kind: StructureKind,
    lot: string,
    structureId: number,
    passedPlayerId?: string
) =>
    action({
        type: ActionType.Build,
        playerId,
        kind,
        guild,
        lot: parseLot(lot),
        metadata: { structureId, ...(passedPlayerId ? { passedPlayerId } : {}) }
    })
const cap = (playerId: string, towerId: number, passedPlayerId?: string) =>
    action({
        type: ActionType.CapTower,
        playerId,
        towerId,
        metadata: { capId: 3, ...(passedPlayerId ? { passedPlayerId } : {}) }
    })
const skip = (playerId: string) => action({ type: ActionType.SkipCap, playerId, metadata: {} })

function joined(segments: Segment[]): string {
    return segments
        .map((segment) =>
            segment.kind === 'text'
                ? segment.text
                : segment.kind === 'lot'
                  ? segment.lot
                  : segment.kind === 'player'
                    ? `<${segment.playerId}>`
                    : '▲'
        )
        .join('')
}

// Structure 0 is White's first red tower.
describe('History entries', () => {
    it('fold a build with the cap after it', () => {
        const entries = historyEntries([
            build('b', Guild.Red, StructureKind.Tower, 'C3', 0),
            cap('b', 0)
        ])
        expect(entries).toHaveLength(1)
        const [entry] = entries
        expect(entry.kind).toBe('turn')
        expect(entry.lastIndex).toBe(1)
        if (entry.kind !== 'turn') return
        expect(joined(entrySegments(entry))).toBe(
            ' built a ▲red tower on C3 and capped the ▲red tower on C3'
        )
        expect(joined(entrySegments(entry, true))).toBe(
            ' built ▲red tower C3, capped ▲red tower C3'
        )
    })

    it('fold a skipped cap without a word', () => {
        const entries = historyEntries([
            build('b', Guild.Blue, StructureKind.Dome, 'D4', 20),
            skip('b')
        ])
        expect(entries).toHaveLength(1)
        const [entry] = entries
        if (entry.kind !== 'turn') throw Error('A turn')
        expect(entry.capped).toBeUndefined()
        expect(joined(entrySegments(entry))).toBe(' built a ▲blue dome on D4')
    })

    it('give a cap whose build came before the history shown its own entry', () => {
        const entries = historyEntries([cap('w', 0)])
        expect(entries.map((entry) => entry.kind)).toEqual(['cap'])
        const [entry] = entries
        if (entry.kind !== 'cap') throw Error('A cap')
        expect(entry.capped).toEqual({ guild: Guild.Red, lot: undefined })
        expect(joined(entrySegments(entry))).toBe(' capped the ▲red tower')
    })

    it('note the builder passed over, from the last action of the turn', () => {
        const entries = historyEntries([
            build('b', Guild.Red, StructureKind.Tower, 'C3', 0),
            skip('b'),
            build('b', Guild.Blue, StructureKind.Dome, 'D4', 20, 'w')
        ])
        expect(entries).toHaveLength(2)
        const last = entries[1]
        if (last.kind !== 'turn') throw Error('A turn')
        expect(joined(entrySegments(last))).toBe(
            ' built a ▲blue dome on D4; <w> could not build, and was passed over'
        )
        expect(joined(entrySegments(last, true))).toBe(' built ▲blue dome D4; <w> cannot build')
    })

    it('keep each player’s turns apart', () => {
        const entries = historyEntries([
            build('b', Guild.Red, StructureKind.Tower, 'C3', 0),
            cap('w', 0)
        ])
        expect(entries.map((entry) => entry.kind)).toEqual(['turn', 'cap'])
    })
})
