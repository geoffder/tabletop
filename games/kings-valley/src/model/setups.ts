import { Color } from '@tabletop/common'
import {
    geometryOf,
    MOON_PILLAR_STARTS,
    otherSide,
    SIDES,
    type Cell,
    type Side
} from './layouts.js'
import { Layout, Setup } from './variants.js'
import type { Piece, Pillar } from './board.js'

// The king starts in the middle of its first row, but on King's Valley Hex in that row's wide
// corner: light on A1 and dark on E5, at either end of the long line through the valley.
function kingCell(layout: Layout, side: Side): Cell {
    const home = geometryOf(layout).homes[side]
    if (layout === Layout.Hex) return side === Color.White ? home[0] : home[home.length - 1]
    return home[(home.length - 1) / 2]
}

export function startingPieces(layout: Layout, setup: Setup): Piece[] {
    const geometry = geometryOf(layout)
    const perSide = geometry.size
    return SIDES.flatMap((side, index) => {
        const king = kingCell(layout, setup === Setup.Standard ? side : otherSide(side))
        const soldiers = geometry.homes[side].filter((cell) => cell !== kingCell(layout, side))
        return [king, ...soldiers].map((cell, n) => ({ id: index * perSide + n, cell }))
    })
}

export function startingPillars(layout: Layout): Pillar[] {
    if (layout !== Layout.MoonLabyrinth) return []
    const geometry = geometryOf(layout)
    return MOON_PILLAR_STARTS.map((name, id) => ({ id, cell: geometry.cellNamed(name) }))
}
