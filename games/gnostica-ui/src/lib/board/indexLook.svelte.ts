import { isMajor, rankOf } from '@tabletop/gnostica'

// How the corner numbers on the tarot art are drawn, while the looks are tried in the dev
// harness: in the banners' lettering, bare, or haloed in the card's paper so it reads over dark
// art; and the bottom left's copy upright, as the cards never turn round on the table, turned as
// a playing card's (where a 9 reads as a 6), or none.
export type IndexStyle = 'ink' | 'halo'
export type IndexFoot = 'upright' | 'turned' | 'none'

export const INDEX_STYLES: readonly { value: IndexStyle; label: string }[] = [
    { value: 'ink', label: 'Bare' },
    { value: 'halo', label: 'Haloed' }
]

export const INDEX_FEET: readonly { value: IndexFoot; label: string }[] = [
    { value: 'upright', label: 'Upright' },
    { value: 'turned', label: 'Turned' },
    { value: 'none', label: 'Top only' }
]

class IndexLook {
    style: IndexStyle = $state('ink')
    foot: IndexFoot = $state('upright')
}

export const indexLook = new IndexLook()

// A pip's number, two to ten: the ace, the royalty and the majors have their names printed in
// a banner on the art.
export function indexMark(cardId: number): string | undefined {
    if (isMajor(cardId)) return undefined
    const rank = rankOf(cardId)
    return rank !== undefined && rank >= 2 && rank <= 10 ? String(rank) : undefined
}
