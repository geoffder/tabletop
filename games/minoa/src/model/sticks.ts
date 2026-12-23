import * as Type from 'typebox'
import { assertExists } from '@tabletop/common'
import { LINE_COUNT, EDGE_LINES } from './geometry.js'

export enum StickColor {
    Black = 'Black',
    Red = 'Red',
    Blue = 'Blue',
    Yellow = 'Yellow',
    Green = 'Green'
}

// The players' colours in seat order, red first: partners in the four-player game face each
// other across the table, so red plays with yellow and blue with green.
export const SEAT_COLORS = [
    StickColor.Red,
    StickColor.Blue,
    StickColor.Yellow,
    StickColor.Green
] as const

export type SeatColor = (typeof SEAT_COLORS)[number]

export const SeatColor = Type.Union([
    Type.Literal(StickColor.Red),
    Type.Literal(StickColor.Blue),
    Type.Literal(StickColor.Yellow),
    Type.Literal(StickColor.Green)
])

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = SEAT_COLORS.length

// Each player's coloured sticks: together they fill the board's 24 edge lines exactly.
export function coloredSticksPerPlayer(playerCount: number): number {
    const perPlayer = { 2: 12, 3: 8, 4: 6 }[playerCount]
    assertExists(perPlayer, `Minoa is played by 2 to 4 players, not ${playerCount}`)
    if (perPlayer * playerCount !== EDGE_LINES.length) {
        throw Error('The coloured sticks fill the edge')
    }
    return perPlayer
}

// A stick's id is its place in the order sticks went onto the board.
export const StickId = Type.Integer({ minimum: 0, maximum: LINE_COUNT - 1 })

export const LineIndex = Type.Integer({ minimum: 0, maximum: LINE_COUNT - 1 })

export type Stick = Type.Static<typeof Stick>
export const Stick = Type.Object({
    id: StickId,
    color: Type.Enum(StickColor),
    line: LineIndex
})
