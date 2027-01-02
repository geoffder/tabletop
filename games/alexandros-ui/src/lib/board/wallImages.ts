import type { Point } from '@tabletop/common'
import { type LineId, lineOf } from '@tabletop/alexandros'
import acrossDark from '$lib/images/walls/wall-across-dark.webp'
import acrossDarkLatest from '$lib/images/walls/wall-across-dark-latest.webp'
import acrossRed from '$lib/images/walls/wall-across-red.webp'
import acrossRedLatest from '$lib/images/walls/wall-across-red-latest.webp'
import downDark from '$lib/images/walls/wall-down-dark.webp'
import downDarkLatest from '$lib/images/walls/wall-down-dark-latest.webp'
import downRed from '$lib/images/walls/wall-down-red.webp'
import downRedLatest from '$lib/images/walls/wall-down-red-latest.webp'
import towerDark from '$lib/images/walls/tower-dark.webp'
import towerDarkLatest from '$lib/images/walls/tower-dark-latest.webp'
import towerRed from '$lib/images/walls/tower-red.webp'
import towerRedLatest from '$lib/images/walls/tower-red-latest.webp'
import upDark from '$lib/images/walls/wall-up-dark.webp'
import upDarkLatest from '$lib/images/walls/wall-up-dark-latest.webp'
import upRed from '$lib/images/walls/wall-up-red.webp'
import upRedLatest from '$lib/images/walls/wall-up-red-latest.webp'
import { pointAt } from './layout.js'

// The walls and towers as `scripts/render-walls.mjs` draws them, `MARGIN` units of room round each
// for its height and its shadow.
const MARGIN = 22
// Walls rise up the picture, so they are set this much lower to stand astride their line.
const SETTLE = 2.5

export type WallKind = 'dark' | 'red' | 'dark latest' | 'red latest'
type Way = 'across' | 'down' | 'up'
type Picture = { href: string; x: number; y: number; width: number; height: number }

const PICTURES: Readonly<Record<WallKind, Readonly<Record<Way | 'tower', string>>>> = {
    dark: { across: acrossDark, down: downDark, up: upDark, tower: towerDark },
    red: { across: acrossRed, down: downRed, up: upRed, tower: towerRed },
    'dark latest': {
        across: acrossDarkLatest,
        down: downDarkLatest,
        up: upDarkLatest,
        tower: towerDarkLatest
    },
    'red latest': {
        across: acrossRedLatest,
        down: downRedLatest,
        up: upRedLatest,
        tower: towerRedLatest
    }
}

export function wallPicture(id: LineId, kind: WallKind): Picture {
    const [from, to] = [pointAt(lineOf(id).from), pointAt(lineOf(id).to)]
    const way = from.y === to.y ? 'across' : from.x < to.x === from.y < to.y ? 'down' : 'up'
    return {
        href: PICTURES[kind][way],
        x: Math.min(from.x, to.x) - MARGIN,
        y: Math.min(from.y, to.y) - MARGIN + SETTLE,
        width: Math.abs(to.x - from.x) + MARGIN * 2,
        height: Math.abs(to.y - from.y) + MARGIN * 2
    }
}

export function towerPicture({ x, y }: Point, kind: WallKind): Picture {
    return {
        href: PICTURES[kind].tower,
        x: x - MARGIN,
        y: y - MARGIN + SETTLE,
        width: MARGIN * 2,
        height: MARGIN * 2
    }
}

// What shows of a wall built from `start` as far as `end`.
export function builtPart(start: Point, end: Point): string {
    const length = Math.hypot(end.x - start.x, end.y - start.y)
    if (length === 0) return ''
    const aside = {
        x: (-(end.y - start.y) / length) * MARGIN,
        y: ((end.x - start.x) / length) * MARGIN
    }
    const corners = [
        [start.x + aside.x, start.y + aside.y],
        [end.x + aside.x, end.y + aside.y],
        [end.x - aside.x, end.y - aside.y],
        [start.x - aside.x, start.y - aside.y]
    ]
    return corners.map((corner) => corner.join()).join(' ')
}
