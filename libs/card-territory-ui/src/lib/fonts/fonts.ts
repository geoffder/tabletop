import fellUrl from './im-fell-english-sc.woff2'

// The lettering of the name banner drawn on a square tile (CardDrawing), nearer the tarot art's
// own hand-drawn capitals than Georgia. SIL Open Font License; see its OFL text. Loaded from
// code rather than a stylesheet, so a title's dev server serves the file from the library and
// no title's stylesheet scoping touches it.
export const BANNER_FONT = 'Tarot IM Fell English SC'

let loaded = false

export function loadBannerFont() {
    if (loaded || typeof document === 'undefined' || typeof FontFace === 'undefined') return
    loaded = true
    const face = new FontFace(BANNER_FONT, `url(${fellUrl}) format('woff2')`, { display: 'swap' })
    document.fonts.add(face)
    void face.load()
}
