// The twelve zodiac signs as stroked glyphs in a 20-unit box centred on the origin, Aries (1)
// first, drawn as paths so every browser shows the same shapes (the Unicode signs turn into
// emoji on phones).
export const ZODIAC_GLYPHS: readonly string[] = [
    // Aries: the ram's horns curling out of a V on one stem.
    'M0 8 V-1 C-1.2 -3.5 -2.8 -8.2 -5.5 -8.5 C-8.5 -8.8 -9.2 -4.5 -7.5 -2.5 M0 -1 C1.2 -3.5 2.8 -8.2 5.5 -8.5 C8.5 -8.8 9.2 -4.5 7.5 -2.5',
    // Taurus: a circle with horns, their tips curling out.
    'M-9.4 -7.6 C-8.5 -8.1 -7.2 -7.7 -6.5 -6 C-5.5 -3.5 -3.6 -2 0 -2 C3.6 -2 5.5 -3.5 6.5 -6 C7.2 -7.7 8.5 -8.1 9.4 -7.6 M0 -2 A4.8 4.8 0 1 0 0.01 -2',
    // Gemini: two pillars between two arcs.
    'M-7.5 -7.5 C-3 -5.5 3 -5.5 7.5 -7.5 M-7.5 7.5 C-3 5.5 3 5.5 7.5 7.5 M-3 -6 V6 M3 -6 V6',
    // Cancer: two curls, back to back.
    'M-4.5 -5 C-0.5 -8 6 -7 8.5 -2.5 M-7 -2.4 A2.6 2.6 0 1 0 -1.8 -2.4 A2.6 2.6 0 1 0 -7 -2.4 M4.5 5 C0.5 8 -6 7 -8.5 2.5 M7 2.4 A2.6 2.6 0 1 0 1.8 2.4 A2.6 2.6 0 1 0 7 2.4',
    // Leo: a ring, its stroke rising into the mane's arch and down to the tail's hook.
    'M-2.8 2.6 A2.6 2.6 0 1 1 -8 2.6 A2.6 2.6 0 1 1 -2.8 2.6 M-4 0.3 C-3.2 -1.8 -4.8 -3.5 -4.2 -5.8 C-3.6 -8.2 -1.2 -9 0.6 -8.8 C3.2 -8.5 4.8 -6.4 4.2 -3.8 C3.6 -1 2.3 2 2.5 5 C2.7 8.2 5 9 6.6 7.6 C7.3 7 7.6 6.2 7.8 5.4',
    // Virgo: an m whose last stem loops back across itself.
    'M-8.5 -6 C-7 -6.8 -5.5 -5.8 -5.5 -3.5 V7 M-5.5 -3 C-5.5 -7.5 -1 -7.5 -1 -3 V7 M-1 -3 C-1 -7.5 3.5 -7.5 3.5 -3 V3 C3.5 7 8.5 6.5 8.5 3 C8.5 0 5 0 1.5 7.5',
    // Libra: the scales' beam over its base.
    'M-8.5 6.5 H8.5 M-8.5 2 H-3.8 C-6 -1 -4 -6.5 0 -6.5 C4 -6.5 6 -1 3.8 2 H8.5',
    // Scorpio: an m whose last stem runs on into the scorpion's tail, sweeping down and out to
    // the right and up to a barbed point.
    'M-9.5 -6 C-8.3 -6.8 -7 -5.8 -7 -3.5 V5 M-7 -3 C-7 -7.2 -3 -7.2 -3 -3 V5 M-3 -3 C-3 -7.2 1 -7.2 1 -3 V4 C1 9 6 9.5 9.5 3.5 M5.2 3.6 L9.5 3.5 L9.6 7.8',
    // Sagittarius: the archer's arrow, crossed.
    'M-7.5 7.5 L7.5 -7.5 M1 -7.5 H7.5 V-1 M-5 -1.5 L1.5 5',
    // Capricorn: the sea-goat's horn and coiled tail, dropping steeply from the loop and curling
    // back at its end.
    'M-8.5 -6.5 C-7 -7.5 -5 -6.5 -5 -4 V4 M-5 -3.5 C-4.5 -9 2 -9 2 -3 V2.5 C2 6 4.5 7 6.5 6 C8.8 4.8 8.2 1.5 5.8 1.5 C3.6 1.5 3.2 4.5 2.8 6.5 C2.4 8.3 1.6 9.3 -0.2 9.4',
    // Aquarius: two waves.
    'M-8 -1 L-5 -4 L-2 -1 L1 -4 L4 -1 L7 -4 L8.5 -2.5 M-8 5 L-5 2 L-2 5 L1 2 L4 5 L7 2 L8.5 3.5',
    // Pisces: two fish, back to back, tied together.
    'M-5.5 -8 C-1.5 -4 -1.5 4 -5.5 8 M5.5 -8 C1.5 -4 1.5 4 5.5 8 M-7.5 0 H7.5'
]

export function zodiacGlyph(segment: number): string {
    const glyph = ZODIAC_GLYPHS[segment - 1]
    if (glyph === undefined) throw Error(`No segment ${segment}`)
    return glyph
}
