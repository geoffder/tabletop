import { isMajor, rankOf } from '@tabletop/gnostica'

// How the corner indices on the tarot art are drawn, while the looks are tried in the dev
// harness: on a pale tab like the art's banner, in its serif or a plain sans; bare, haloed in
// the card's paper; or on a tab with the suit's coin under the number. And which cards have
// them: the pips alone, ace to ten, or the royalty too.
export type IndexStyle = 'tab-serif' | 'tab-sans' | 'halo' | 'tab-suit'
export type IndexScope = 'pips' | 'all'
// The second index, in the bottom left: upright, as the cards never turn round on the table;
// turned, as a playing card's (where a 9 reads as a 6); or none.
export type IndexFoot = 'upright' | 'turned' | 'none'

export const INDEX_STYLES: readonly { value: IndexStyle; label: string }[] = [
    { value: 'tab-sans', label: 'Sans' },
    { value: 'tab-serif', label: 'Serif' },
    { value: 'halo', label: 'Halo' },
    { value: 'tab-suit', label: 'Suit' }
]

export const INDEX_SCOPES: readonly { value: IndexScope; label: string }[] = [
    { value: 'pips', label: 'A–10' },
    { value: 'all', label: 'A–K' }
]

export const INDEX_FEET: readonly { value: IndexFoot; label: string }[] = [
    { value: 'upright', label: 'Upright' },
    { value: 'turned', label: 'Turned' },
    { value: 'none', label: 'Top only' }
]

class IndexLook {
    style: IndexStyle = $state('tab-sans')
    scope: IndexScope = $state('pips')
    foot: IndexFoot = $state('upright')
}

export const indexLook = new IndexLook()

// A minor card's index, as the minimal faces mark it; none on a major.
const RANK_MARKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'P', 'Kn', 'Q', 'K']
export function indexMark(cardId: number, scope: IndexScope): string | undefined {
    if (isMajor(cardId)) return undefined
    const rank = rankOf(cardId)
    if (rank === undefined || (scope === 'pips' && rank > 10)) return undefined
    return RANK_MARKS[rank - 1]
}
