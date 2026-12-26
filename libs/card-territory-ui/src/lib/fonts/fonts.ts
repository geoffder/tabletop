import fellUrl from './im-fell-english-sc.woff2'

// The lettering of the name banner drawn on a square tile (CardDrawing), nearer the tarot art's
// own hand-drawn capitals than Georgia. SIL Open Font License; see its OFL text. Loaded from
// code rather than a stylesheet, so a title's dev server serves the file from the library and
// no title's stylesheet scoping touches it.
export const BANNER_FONT = 'Tarot IM Fell English SC'

let loaded = false
let arrived = false

export function loadBannerFont() {
    if (loaded || typeof document === 'undefined' || typeof FontFace === 'undefined') return
    loaded = true
    const face = new FontFace(BANNER_FONT, `url(${fellUrl}) format('woff2')`, { display: 'swap' })
    document.fonts.add(face)
    void face.load().then(() => (arrived = true))
}

// A width of the banner's lettering, `font` pixels tall, kept as a share of its size once the font
// has arrived: reading one lays the page out afresh, which held up every card drawn.
const widths = new Map<string, number>()
export function letteredWidth(key: string, font: number, measure: () => number): number {
    const known = widths.get(key)
    if (known !== undefined) return known * font
    const width = measure()
    if (arrived && font > 0) widths.set(key, width / font)
    return width
}

// Runs `measure` again once the font arrives, if it has yet to.
export function onceLettered(measure: () => void): () => void {
    if (arrived) return () => {}
    let live = true
    void document.fonts?.ready.then(() => {
        if (live) measure()
    })
    return () => {
        live = false
    }
}
