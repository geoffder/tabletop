import { describe, expect, it } from 'vitest'
import { ActionSource, Color } from '@tabletop/common'
import { ActionType, geometryOf, Layout, type MovePiece } from '@tabletop/kings-valley'
import { facingOf, headingOf, lastMoves, turnBetween } from './facing.js'
import { headingsOf } from './looks.js'
import { boardView } from './view.js'

const square = geometryOf(Layout.Classic)
const hex = geometryOf(Layout.Hex)

function move(pieceId: number, from: string, to: string): MovePiece {
    return {
        id: `${pieceId}-${from}-${to}`,
        gameId: 'g',
        source: ActionSource.User,
        playerId: 'p',
        type: ActionType.MovePiece,
        pieceId,
        to: square.cellNamed(to),
        metadata: { from: square.cellNamed(from) }
    }
}

describe('facing', () => {
    it('starts each side facing the other across the board, from either end', () => {
        const near = boardView(Layout.Classic, false, false)
        const far = boardView(Layout.Classic, false, true)
        expect(facingOf(near, Color.White, undefined, true)).toBe(90)
        expect(facingOf(near, Color.Black, undefined, true)).toBe(270)
        expect(facingOf(far, Color.White, undefined, true)).toBe(270)
        expect(facingOf(far, Color.Black, undefined, true)).toBe(90)
    })

    it('lays the hex board across, the kings’ corners nearest and farthest', () => {
        const near = boardView(Layout.Hex, false, false)
        const far = boardView(Layout.Hex, false, true)
        expect(near.top.width).toBeGreaterThan(near.top.height)
        const a1 = near.centre(hex.cellNamed('A1'))
        const e5 = near.centre(hex.cellNamed('E5'))
        expect(a1.x).toBeCloseTo(e5.x, 6)
        expect(a1.y).toBeGreaterThan(e5.y)
        expect(facingOf(near, Color.White, undefined, true)).toBe(90)
        expect(facingOf(near, Color.Black, undefined, true)).toBe(270)
        expect(facingOf(far, Color.White, undefined, true)).toBe(270)
        expect(facingOf(far, Color.Black, undefined, true)).toBe(90)
    })

    it('faces the soldiers square across from their row, the kings at each other', () => {
        const views = [
            [boardView(Layout.Classic, false, false), 90, 90],
            [boardView(Layout.Hex, false, false), 90, 120],
            [boardView(Layout.Hex, false, true), 270, 300],
            [boardView(Layout.Hex, false, false, true), 0, 30]
        ] as const
        for (const [view, king, soldier] of views) {
            expect(facingOf(view, Color.White, undefined, true)).toBe(king)
            expect(facingOf(view, Color.White, undefined, false)).toBe(soldier)
            expect(facingOf(view, Color.Black, undefined, false)).toBe((soldier + 180) % 360)
        }
    })

    it('stands the hex board up as a narrower diamond, a quarter turn from across', () => {
        const across = boardView(Layout.Hex, false, false)
        const upright = boardView(Layout.Hex, false, false, true)
        expect(upright.turnDegrees - across.turnDegrees).toBe(-90)
        expect(upright.top.width).toBeLessThan(across.top.width * 0.7)
        expect(upright.top.height).toBeGreaterThan(across.top.height)
        expect(facingOf(upright, Color.White, undefined, true)).toBe(0)
        expect(facingOf(upright, Color.Black, undefined, true)).toBe(180)
    })

    it('leaves square boards as they are when asked to stand up', () => {
        expect(boardView(Layout.Classic, false, false, true).turnDegrees).toBe(0)
    })

    it('faces the way each piece last moved, until it moves again', () => {
        const view = boardView(Layout.Classic, false, false)
        const moves = lastMoves([move(1, 'A1', 'A4'), move(2, 'B1', 'D3'), move(1, 'A4', 'E4')])
        const facing = (id: number) => facingOf(view, Color.White, moves.get(id), false)
        expect(facing(1)).toBe(0)
        expect(facing(2)).toBe(45)
        expect(facing(3)).toBe(90)
    })

    it('draws every way along each board at its very heading, in every view', () => {
        for (const [layout, geometry] of [
            [Layout.Classic, square],
            [Layout.Hex, hex]
        ] as const) {
            for (const upright of [false, true]) {
                for (const turned of [false, true]) {
                    const view = boardView(layout, false, turned, upright)
                    const ways = new Set<number>()
                    for (let direction = 0; direction < geometry.directions; direction++) {
                        const to = geometry.neighbor(geometry.valley, direction)
                        if (to === undefined) throw Error('The valley has a neighbour each way')
                        const way = view.heading(geometry.valley, to)
                        const degrees = (Math.atan2(-way.y, way.x) * 180) / Math.PI
                        const heading = headingOf(view, geometry.valley, to)
                        expect(Math.abs(((degrees - heading + 540) % 360) - 180)).toBeLessThan(0.01)
                        expect(headingsOf(view.pieceSet)).toContain(heading)
                        ways.add(heading)
                    }
                    expect(ways.size).toBe(geometry.directions)
                }
            }
        }
    })

    it("turns the shorter way round through the board's headings between", () => {
        expect(turnBetween(90, 90, 'square').through).toEqual([])
        const quarter = turnBetween(90, 0, 'square')
        expect(quarter.sweep).toBe(-90)
        expect(quarter.through.map((step) => step.heading)).toEqual([45, 0])
        const ats = quarter.through.map((step) => step.at)
        expect(ats).toEqual(ats.toSorted())
        expect(ats.at(-1)).toBe(0.75)
        const across = turnBetween(315, 45, 'square').through
        expect(across.map((step) => step.heading)).toEqual([0, 45])
        const hexAcross = turnBetween(90, 210, 'hex').through
        expect(hexAcross.map((step) => step.heading)).toEqual([120, 150, 180, 210])
        const upright = turnBetween(90, 0, 'hex-upright').through
        expect(upright.map((step) => step.heading)).toEqual([60, 30, 0])
    })
})
