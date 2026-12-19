// The twelve zodiac signs as stroked glyphs in a 20-unit box centred on the origin, Aries (1)
// first, drawn as paths so every browser shows the same shapes (the Unicode signs turn into
// emoji on phones).
export const ZODIAC_GLYPHS: readonly string[] = [
    // Aries: the ram's horns curling out from one stem.
    'M0 8 V-3 C0 -8 -3 -9 -5.5 -8.5 C-8.5 -8 -9 -4 -7.5 -2.5 M0 -3 C0 -8 3 -9 5.5 -8.5 C8.5 -8 9 -4 7.5 -2.5',
    // Taurus: a circle with horns.
    'M-8 -8 C-7 -3.5 -4 -2 0 -2 C4 -2 7 -3.5 8 -8 M0 -2 A4.8 4.8 0 1 0 0.01 -2',
    // Gemini: two pillars between two arcs.
    'M-7.5 -7.5 C-3 -5.5 3 -5.5 7.5 -7.5 M-7.5 7.5 C-3 5.5 3 5.5 7.5 7.5 M-3 -6 V6 M3 -6 V6',
    // Cancer: two curls, back to back.
    'M-4.5 -5 C-0.5 -8 6 -7 8.5 -2.5 M-7 -2.4 A2.6 2.6 0 1 0 -1.8 -2.4 A2.6 2.6 0 1 0 -7 -2.4 M4.5 5 C0.5 8 -6 7 -8.5 2.5 M7 2.4 A2.6 2.6 0 1 0 1.8 2.4 A2.6 2.6 0 1 0 7 2.4',
    // Leo: the lion's mane and tail.
    'M-4.5 4.5 A3 3 0 1 1 -1.6 1.2 C-3.5 -3 -2.5 -8 2 -8 C6.5 -8 7 -3.5 4.5 1 C2.5 4.5 3.5 8 7.5 6.5',
    // Virgo: an m whose last stem loops back across itself.
    'M-8.5 -6 C-7 -6.8 -5.5 -5.8 -5.5 -3.5 V7 M-5.5 -3 C-5.5 -7.5 -1 -7.5 -1 -3 V7 M-1 -3 C-1 -7.5 3.5 -7.5 3.5 -3 V3 C3.5 7 8.5 6.5 8.5 3 C8.5 0 5 0 1.5 7.5',
    // Libra: the scales' beam over its base.
    'M-8.5 6.5 H8.5 M-8.5 2 H-3.8 C-6 -1 -4 -6.5 0 -6.5 C4 -6.5 6 -1 3.8 2 H8.5',
    // Scorpio: an m with the scorpion's barbed tail.
    'M-8.5 -6 C-7 -6.8 -5.5 -5.8 -5.5 -3.5 V6 M-5.5 -3 C-5.5 -7.5 -1 -7.5 -1 -3 V6 M-1 -3 C-1 -7.5 3.5 -7.5 3.5 -3 V5 C3.5 7 5.5 7.5 8.5 6 M5.8 4 L8.5 6 L6.3 8.5',
    // Sagittarius: the archer's arrow, crossed.
    'M-7.5 7.5 L7.5 -7.5 M1 -7.5 H7.5 V-1 M-5 -1.5 L1.5 5',
    // Capricorn: the sea-goat's horn and coiled tail.
    'M-8.5 -5.5 C-7 -6.5 -5 -5.5 -5 -3 V6.5 M-5 -2.5 C-4.5 -8 2 -8 2 -2 V4 C2 7.5 5 8.5 7 7.5 C9.5 6 8.5 2 6 2 C3.5 2 2.5 5 1 8',
    // Aquarius: two waves.
    'M-8 -1 L-5 -4 L-2 -1 L1 -4 L4 -1 L7 -4 L8.5 -2.5 M-8 5 L-5 2 L-2 5 L1 2 L4 5 L7 2 L8.5 3.5',
    // Pisces: two fish, back to back, tied together.
    'M-7 -8 C-2.5 -4 -2.5 4 -7 8 M7 -8 C2.5 -4 2.5 4 7 8 M-5 0 H5'
]

export function zodiacGlyph(segment: number): string {
    const glyph = ZODIAC_GLYPHS[segment - 1]
    if (glyph === undefined) throw Error(`No segment ${segment}`)
    return glyph
}
