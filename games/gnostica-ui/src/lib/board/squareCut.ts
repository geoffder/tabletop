import { SQUARE_ACROSS, SQUARE_FOCUS, SQUARE_ZOOM } from './squareFocus.js'

// A square tile shows only the art inside its black frame: the frame and the paper round it, as
// shares of the art's width and height (the frame's inner edge stands 13 to 16 of the art's 400
// across in, as the scans wobble).
export const FRAME = { across: 18 / 400, down: 18 / 686 }

// How a square tile is cut from its art: the zoom, at 1 fitting the inside of the frame to the
// tile's width, and the tile's centre as shares of the art's width and height.
export type SquareCut = { zoom: number; across: number; focus: number }

// The art's size on a tile `side` across at `zoom`, drawn at its own 7:12.
export function artSize(side: number, zoom: number): { width: number; height: number } {
    const width = (side * Math.max(1, zoom)) / (1 - 2 * FRAME.across)
    return { width, height: (width * 12) / 7 }
}

// The cut moved as little as keeps the tile inside the frame.
export function insideFrame(side: number, cut: SquareCut): SquareCut {
    const art = artSize(side, cut.zoom)
    const within = (value: number, frame: number, length: number) => {
        const half = side / 2 / length
        return Math.min(1 - frame - half, Math.max(frame + half, value))
    }
    return {
        zoom: Math.max(1, cut.zoom),
        across: within(cut.across, FRAME.across, art.width),
        focus: within(cut.focus, FRAME.down, art.height)
    }
}

// Where a card's art is drawn on its square tile, centred on 0,0: as settled
// (board/squareFocus.ts), or as given.
export function squareArt(cardId: number, side: number, given?: SquareCut) {
    const cut = insideFrame(
        side,
        given ?? {
            zoom: SQUARE_ZOOM,
            across: SQUARE_ACROSS[cardId] ?? 0.5,
            focus: SQUARE_FOCUS[cardId] ?? 0.5
        }
    )
    const art = artSize(side, cut.zoom)
    return { x: -art.width * cut.across, y: -art.height * cut.focus, ...art }
}
