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

// A back as a CSS background, for the piles and hands drawn in HTML.
export function backBackground(look: BackLook): string {
    const emblem = cardRules.backEmblem
    if (look === 'tarot' || !emblem) return `url(${backUrl}) center / cover`
    const size = `${EMBLEM_SHARE * 100}% auto`
    return `url(${emblem}) center / ${size} no-repeat, ${BACK_PAPER[look]}`
}
