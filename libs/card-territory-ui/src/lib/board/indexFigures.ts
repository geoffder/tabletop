import { isMajor, minorCard, rankOf, Suit } from '@tabletop/card-territory'

// The corner numbers on the tarot art's pips: lettered as the banners are, in IM Fell English SC,
// and placed by their ink, not their type, as the minimal faces' (MinimalFace) bold sans figures
// are set. Each figure's ink is as far in from the card's side as the sans figure's, and centred
// on it up and down, so the old-style figures, some short, some rising or falling from the line,
// stand in the corners as the lining figures do.

// A pip's number, two to ten: the ace, the royalty and the majors have their names printed in
// a banner on the art.
export function indexMark(cardId: number): string | undefined {
    if (isMajor(cardId)) return undefined
    const rank = rankOf(cardId)
    return rank !== undefined && rank >= 2 && rank <= 10 ? String(rank) : undefined
}

// Black with a thin paper edge, white with a black edge on the cards whose corners are night.
export const INDEX_INKS = { dark: '#1c1512', light: '#fbf6ea' }
const NIGHT_CORNERS = new Set([minorCard(Suit.Swords, 9), minorCard(Suit.Swords, 10)])
export function indexColours(cardId: number): { ink: string; edge: string } {
    return NIGHT_CORNERS.has(cardId)
        ? { ink: INDEX_INKS.light, edge: INDEX_INKS.dark }
        : { ink: INDEX_INKS.dark, edge: INDEX_INKS.light }
}
// The edge's width each side of the figures, as a share of their size.
export const INDEX_EDGE = 0.035

// The IM Fell figures are set this much larger than the sans, so the tall 6 and 8 stand as high.
export const INDEX_FIGURE_SCALE = 1.17

// A figure's ink, per em of its size: in IM Fell, its left and right from where the text starts,
// and its top above the baseline and bottom below; in the minimal faces' bold sans (Helvetica, or
// Arial or Liberation Sans in its place), set to end at a point, how far its right falls short of
// it, its top and its bottom. Measured from the pixels of each figure set as SVG text at 1000
// units in Chromium, on the faces as the game loads them.
const FELL: Record<string, readonly [left: number, right: number, top: number, bottom: number]> = {
    '2': [0.044, 0.434, 0.387, 0.009],
    '3': [0.023, 0.311, 0.407, 0.228],
    '4': [0.02, 0.482, 0.422, 0.234],
    '5': [0.047, 0.335, 0.448, 0.214],
    '6': [0.049, 0.436, 0.566, -0.005],
    '7': [0.038, 0.412, 0.399, 0.235],
    '8': [0.056, 0.338, 0.591, 0.004],
    '9': [-0.012, 0.387, 0.432, 0.118],
    '10': [0.043, 0.802, 0.417, 0.005]
}
const SANS: Record<string, readonly [short: number, top: number, bottom: number]> = {
    '2': [0.04, 0.698, 0],
    '3': [0.036, 0.698, 0.011],
    '4': [0.005, 0.688, 0],
    '5': [0.028, 0.688, 0.01],
    '6': [0.036, 0.698, 0.01],
    '7': [0.044, 0.688, 0],
    '8': [0.031, 0.698, 0.01],
    '9': [0.037, 0.698, 0.01],
    '10': [0.041, 0.698, 0.01]
}
// Where the minimal faces' text puts its baseline, below the point it is set at, per em.
const SANS_DROP = 0.36

export type IndexPlace = {
    // The middle of the figure's ink in the top right corner; the bottom left's is across the
    // card's middle from it, turned.
    x: number
    y: number
    // Where the text starts and its baseline, from the middle of its ink.
    textX: number
    textY: number
    font: number
}

// Where a figure goes, for a minimal face's number set at `size`, its right end at `right` and
// its middle at `middle`; the IM Fell ink thickened by `thicken` of its size all round.
export function indexPlace(
    mark: string,
    size: number,
    right: number,
    middle: number,
    thicken: number
): IndexPlace {
    const fell = FELL[mark] ?? FELL['10']
    const sans = SANS[mark] ?? SANS['10']
    const font = size * INDEX_FIGURE_SCALE
    // The sans figure's ink: set to end at `right`, its baseline below `middle`.
    const sansRight = right - sans[0] * size
    const sansMiddle = middle + SANS_DROP * size + ((sans[2] - sans[1]) / 2) * size
    const [left, inkRight, top, bottom] = fell
    return {
        x: sansRight - thicken * font - ((inkRight - left) / 2) * font,
        y: sansMiddle,
        textX: -((left + inkRight) / 2) * font,
        textY: ((top - bottom) / 2) * font,
        font
    }
}
