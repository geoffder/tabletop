import { describe, expect, it } from 'vitest'
import { ActionSource, Color, type GameAction } from '@tabletop/common'
import { ActionType, geometryOf } from '@tabletop/fendo'
import { historyEntries } from './historyEntries.js'
import { lastTurn } from './lastTurn.js'

const geometry = geometryOf(7)
const sq = (name: string) => geometry.parseSquare(name)
const edge = (name: string) => geometry.parseEdge(name)

let counter = 0
function action(playerId: string, fields: { type: string } & Record<string, unknown>): GameAction {
    counter += 1
    return { id: `a${counter}`, gameId: 'g', source: ActionSource.User, playerId, ...fields }
}

const move = (playerId: string, pawnId: number, from: string, to: string) =>
    action(playerId, {
        type: ActionType.MovePawn,
        pawnId,
        to: sq(to),
        metadata: { from: sq(from) }
    })
const fence = (playerId: string, pawnId: number, at: string, extra: Record<string, unknown> = {}) =>
    action(playerId, {
        type: ActionType.BuildFence,
        pawnId,
        edge: edge(at),
        metadata: { fence: { id: 0, edge: edge(at) }, closed: [], ...extra }
    })
const place = (playerId: string, pawnId: number, to: string, extra: Record<string, unknown> = {}) =>
    action(playerId, {
        type: ActionType.PlacePawn,
        to: sq(to),
        metadata: { pawnId, ...extra }
    })

describe('historyEntries', () => {
    it('folds each fence into the move before it, and keeps a fence alone and a placement apart', () => {
        const closed = [{ pawnId: 7, squares: 3 }]
        const entries = historyEntries([
            move('a', 0, 'D1', 'D3'),
            fence('a', 0, 'D3-D4'),
            fence('b', 7, 'D6-D7', { closed, passedPlayerId: 'a' }),
            place('b', 8, 'A6')
        ])
        expect(entries).toMatchObject([
            {
                kind: 'turn',
                playerId: 'a',
                color: Color.White,
                move: { from: sq('D1'), to: sq('D3') },
                fence: edge('D3-D4'),
                firstIndex: 0,
                lastIndex: 1
            },
            {
                kind: 'turn',
                color: Color.Orange,
                fence: edge('D6-D7'),
                closed,
                passedPlayerId: 'a',
                firstIndex: 2
            },
            { kind: 'place', color: Color.Orange, square: sq('A6'), firstIndex: 3 }
        ])
        expect(entries[1]).not.toHaveProperty('move')
    })

    it('keeps a move whose fence is still to come on its own', () => {
        expect(historyEntries([move('a', 0, 'D1', 'B3')])).toMatchObject([
            { kind: 'turn', move: { from: sq('D1'), to: sq('B3') }, closed: [] }
        ])
    })

    it('starts a fence whose move is not shown as an entry of its own', () => {
        expect(historyEntries([fence('a', 0, 'B3-C3')])).toMatchObject([
            { kind: 'turn', fence: edge('B3-C3'), firstIndex: 0, lastIndex: 0 }
        ])
    })
})

describe('lastTurn', () => {
    it('reads the move and its fence, or a placement', () => {
        expect(lastTurn([move('a', 0, 'D1', 'D3'), fence('a', 0, 'D3-D4')])).toEqual({
            from: sq('D1'),
            to: sq('D3'),
            fence: edge('D3-D4')
        })
        expect(
            lastTurn([move('a', 0, 'D1', 'D3'), fence('a', 0, 'D3-D4'), place('b', 8, 'A6')])
        ).toEqual({ to: sq('A6') })
    })

    it('stops at the turn before a fence built without moving', () => {
        expect(lastTurn([place('b', 8, 'A6'), fence('a', 0, 'D1-E1')])).toEqual({
            fence: edge('D1-E1')
        })
        expect(lastTurn([fence('b', 7, 'D6-D7'), fence('a', 0, 'D1-E1')])).toEqual({
            fence: edge('D1-E1')
        })
    })

    it('marks a move whose fence is still to come', () => {
        expect(lastTurn([move('a', 0, 'D1', 'D3')])).toEqual({ from: sq('D1'), to: sq('D3') })
    })
})
