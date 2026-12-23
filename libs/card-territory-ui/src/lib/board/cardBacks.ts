import backUrl from '../images/card-back.webp'
import { cardRules } from './cardRules.js'

// How a card's back is drawn: the tarot's, or, with the minimal faces and a title's emblem
// (cardRules.backEmblem), white or black with the emblem in the middle, as the faces are light
// or dark.
export type BackLook = 'tarot' | 'light' | 'dark'

// The minimal faces' card and ink, which the minimal backs are.
export const BACK_PAPER: Record<Exclude<BackLook, 'tarot'>, string> = {
    light: '#f6f2e7',
    dark: '#1c1a17'
}
// The pale line just inside a black back's edge, as a dark face has, and how wide the emblem is
// across the back.
export const BACK_EDGE = '#f6f2e7'
export const EMBLEM_SHARE = 0.66

// The back's look for the faces shown: 'tarot' for the art, 'light' or 'dark' for the minimal
// faces.
export function backLook(faces: 'tarot' | 'light' | 'dark'): BackLook {
    return faces !== 'tarot' && cardRules.backEmblem ? faces : 'tarot'
}

// A minimal back, light or dark, drawn in a title's colours round its emblem: one colour all over, or two either
// side of a slash from the card's top right corner to its bottom left; the emblem's ring drawn
// again in two colours split along the slash (`inner`, its inside edge, as a share of its
// radius); an ink line round the ring, and round the card (`edgeLine`, its width, a tarot
// card being 140 across).
export type BackDesign = {
    fill: string | readonly [string, string]
    ring?: { colors: readonly [string, string]; inner: number }
    ringLine?: boolean
    edgeLine?: number
}

// The backs of the titles whose emblems are Looney Labs' gold-ringed badges (Gnostica's,
// Zarcana's): the badge's gold and the darker gold of Gnostica's blades slashed across the card,
// the ring in the two the other way round, inked round the ring and, more heavily, the card.
export const SLASHED_GOLD_BACK: BackDesign = {
    fill: ['#f8c808', '#f8a000'],
    ring: { colors: ['#f8a000', '#f8c808'], inner: 0.73 },
    ringLine: true,
    edgeLine: 5
}

// The tarot's back as a CSS background, for the piles and hands drawn in HTML; the minimal backs
// are drawn by CardBack.
export function tarotBackground(): string {
    return `url(${backUrl}) center / cover`
}
