import { isMajor, rankOf } from '@tabletop/gnostica'

// How the corner numbers on the tarot art are drawn, while the looks are tried in the dev
// harness: lettered as the banners are, filled black or white, outlined in the other colour at
// one of a few weights or not at all; and the bottom left's copy turned, as a playing card's and
// the minimal faces' are, upright, as the cards never turn round on the table, or none.
export type IndexFill = 'black' | 'white'
export type IndexOutline = 'none' | 'thin' | 'medium' | 'thick'
export type IndexFoot = 'upright' | 'turned' | 'none'

export const INDEX_FILLS: readonly { value: IndexFill; label: string }[] = [
    { value: 'black', label: 'Black' },
    { value: 'white', label: 'White' }
]

export const INDEX_OUTLINES: readonly { value: IndexOutline; label: string }[] = [
    { value: 'none', label: 'No outline' },
    { value: 'thin', label: 'Thin' },
    { value: 'medium', label: 'Medium' },
    { value: 'thick', label: 'Thick' }
]

export const INDEX_FEET: readonly { value: IndexFoot; label: string }[] = [
    { value: 'upright', label: 'Upright' },
    { value: 'turned', label: 'Turned' },
    { value: 'none', label: 'Top only' }
]

// The outline's width each side of the letters, as a share of their size.
export const OUTLINE_WIDTHS: Record<IndexOutline, number> = {
    none: 0,
    thin: 0.035,
    medium: 0.07,
    thick: 0.11
}

export const INDEX_INKS: Record<IndexFill, string> = { black: '#1c1512', white: '#fbf6ea' }

class IndexLook {
    fill: IndexFill = $state('black')
    outline: IndexOutline = $state('thin')
    foot: IndexFoot = $state('turned')
}

export const indexLook = new IndexLook()

// A pip's number, two to ten: the ace, the royalty and the majors have their names printed in
// a banner on the art.
export function indexMark(cardId: number): string | undefined {
    if (isMajor(cardId)) return undefined
    const rank = rankOf(cardId)
    return rank !== undefined && rank >= 2 && rank <= 10 ? String(rank) : undefined
}
