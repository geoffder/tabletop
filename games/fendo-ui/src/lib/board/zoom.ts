import type { BoardSize } from '@tabletop/fendo'
import { boardView } from './view.js'

// How far the board may be scaled up: to fit its space, and by zooming in. The looks are rendered
// at 2.5 times the most it is fitted at (scripts/render-looks.mjs).
const MOST_FIT = 2.5
const MOST_ZOOM = 4
// The widest the board may be drawn, in device pixels: docs/phone-rendering.md has MarraCash's
// 5,526 px as the size already known to crash-loop iPhones.
const MOST_DRAWN = 5500

export type ZoomLimits = { maxScale: number; maxFitScale: number }

// The scales a board of `size` may reach on a screen of `pixelRatio`, the same in either view so
// a toggle never changes them.
export function zoomLimits(size: BoardSize, pixelRatio: number): ZoomLimits {
    const width = Math.max(...[false, true].map((flat) => boardView(size, flat, 0).frame.width))
    const maxScale = Math.min(MOST_ZOOM, MOST_DRAWN / (pixelRatio * width))
    return { maxScale, maxFitScale: Math.min(MOST_FIT, maxScale) }
}
