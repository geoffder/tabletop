import type { Point } from '@tabletop/common'
import { sameSpace, type Space } from '@tabletop/card-territory'
import {
    asPyramidColor,
    type BoardView,
    type CardLayout,
    fx,
    plasticColor,
    type PyramidColor,
    screenCentre,
    type StillInk
} from '@tabletop/card-territory-ui'
import type { HydratedZarkCityGameState } from '@tabletop/zark-city'
import { NIGHT } from '$lib/model/badgeInks.js'
import { rounded } from './outlines.js'
import { around, type BlockCard } from './won.js'

// The marquee that a power block would raise, left standing in the colour of an opponent who holds two
// of its cards: its bulbs lit round those two and out round the one they want.

const { dot } = fx

const RIM = { edge: 14.5, color: 12.5, face: 8.6 }
const BULB = { glow: 5.6, lit: 3.1, hot: 1.7, out: 2.7 }
const CORNER = { rim: 7.4, boss: 3.6 }
// How many bulbs stand along a card's side, across the screen and down it.
const ACROSS = 6
const DOWN = 5

type NearBlock = { cards: (BlockCard & { held: boolean })[]; color: PyramidColor }

function nearBlocks(
    state: HydratedZarkCityGameState,
    viewer: number | undefined,
    layout: CardLayout,
    view: BoardView
): NearBlock[] {
    const cardOn = (space: Space, held: boolean) => {
        const at = screenCentre(layout, view, space)
        const cell = {
            x: Math.round(at.x / layout.pitch),
            y: Math.round(at.y / (layout.pitch * view.tilt))
        }
        return { at, cell, held }
    }
    return state.factions
        .filter(({ id }) => id !== viewer)
        .flatMap(({ id, color }) =>
            state.board.nearPowerBlocks(id).map(({ spaces, missing }) => ({
                cards: spaces.map((space) => cardOn(space, !sameSpace(space, missing))),
                color: asPyramidColor(color)
            }))
        )
}

// The bulbs along the outer sides of a block, each where it stands whichever block draws it.
function bulbsOf(
    { cards }: NearBlock,
    pitch: number,
    view: BoardView
): (Point & { lit: boolean })[] {
    const inBlock = (x: number, y: number) => cards.some(({ cell }) => cell.x === x && cell.y === y)
    const half = { x: pitch / 2, y: (pitch * view.tilt) / 2 }
    const along = (count: number) =>
        Array.from({ length: count }, (_, index) => (2 * index + 1) / count - 1)
    return cards.flatMap(({ at, cell, held }) =>
        [
            { x: 0, y: -1 },
            { x: 0, y: 1 },
            { x: -1, y: 0 },
            { x: 1, y: 0 }
        ]
            .filter((out) => !inBlock(cell.x + out.x, cell.y + out.y))
            .flatMap((out) =>
                along(out.x === 0 ? ACROSS : DOWN).map((share) => ({
                    x: at.x + half.x * (out.x === 0 ? share : out.x),
                    y: at.y + half.y * (out.y === 0 ? share : out.y),
                    lit: held
                }))
            )
    )
}

// Every such frame on the board for its viewer, a bulb that two of them share lit if either lights it.
export function nearWinFrames(
    state: HydratedZarkCityGameState,
    viewer: number | undefined,
    layout: CardLayout,
    view: BoardView
): StillInk[] {
    const { pitch } = layout
    const blocks = nearBlocks(state, viewer, layout, view)
    const rims = blocks.flatMap(({ cards, color }): StillInk[] => {
        const corners = around({ cards, pitch }, view, 0)
        const line = rounded(corners, 9)
        const discs = (radius: number) => corners.map(({ x, y }) => dot(x, y, radius)).join('')
        const body = plasticColor(color, 'body')
        return [
            { ink: { stroke: NIGHT.edge, width: RIM.edge }, d: line, opacity: 1 },
            { ink: { stroke: body, width: RIM.color }, d: line, opacity: 1 },
            { ink: { stroke: NIGHT.deep, width: RIM.face }, d: line, opacity: 1 },
            {
                ink: { fill: body, stroke: NIGHT.edge, width: 1.2 },
                d: discs(CORNER.rim),
                opacity: 1
            },
            { ink: { fill: NIGHT.deep }, d: discs(CORNER.boss), opacity: 1 }
        ]
    })
    const bulbs = new Map<string, Point & { lit: boolean }>()
    for (const bulb of blocks.flatMap((block) => bulbsOf(block, pitch, view))) {
        const spot = `${Math.round(bulb.x)},${Math.round(bulb.y)}`
        if (bulb.lit || !bulbs.has(spot)) bulbs.set(spot, bulb)
    }
    const dots = (lit: boolean, radius: number) =>
        [...bulbs.values()]
            .filter((bulb) => bulb.lit === lit)
            .map(({ x, y }) => dot(x, y, radius))
            .join('')
    return [
        ...rims,
        {
            ink: { fill: '#4d4459', stroke: NIGHT.edge, width: 0.7 },
            d: dots(false, BULB.out),
            opacity: 1
        },
        { ink: { fill: 'rgba(255, 205, 90, 0.35)' }, d: dots(true, BULB.glow), opacity: 1 },
        { ink: { fill: '#ffcf4a' }, d: dots(true, BULB.lit), opacity: 1 },
        { ink: { fill: '#fffdf0' }, d: dots(true, BULB.hot), opacity: 1 }
    ].filter(({ d }) => d !== '')
}
