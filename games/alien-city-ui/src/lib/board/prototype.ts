// PROTOTYPE: the board styles under comparison.
export type CityStyle = {
    medallion: number
    rings: boolean
    lines: 'pillow' | 'crisp'
    // The raised ring's width and rise, the dish within it, and how strongly the glaze pools at
    // its foot and thins over its crest, in lots.
    ring?: { width: number; rise: number }
    dish?: number
    glaze?: { pool: number; thin: number }
    // How far the glaze within the ring turns deep (or pale, below zero), the tiles' corner
    // radius and how glossy the glaze is.
    well?: number
    corner?: number
    gloss?: number
}
const STYLES = {
    now: { medallion: 0.28, rings: false, lines: 'pillow' },
    piecepack: { medallion: 0.34, rings: false, lines: 'crisp' },
    ringed: { medallion: 0.34, rings: true, lines: 'crisp' },
    dished: {
        medallion: 0.34,
        rings: true,
        lines: 'crisp',
        dish: 0.006,
        glaze: { pool: 0.22, thin: 0.3 }
    },
    bold: {
        medallion: 0.34,
        rings: true,
        lines: 'crisp',
        ring: { width: 0.032, rise: 0.013 },
        dish: 0.01,
        glaze: { pool: 0.32, thin: 0.45 }
    },
    deepWell: {
        medallion: 0.34,
        rings: true,
        lines: 'crisp',
        ring: { width: 0.03, rise: 0.012 },
        dish: 0.008,
        glaze: { pool: 0.3, thin: 0.45 },
        well: 0.3,
        corner: 0.1,
        gloss: 2.2
    },
    paleWell: {
        medallion: 0.34,
        rings: true,
        lines: 'crisp',
        ring: { width: 0.03, rise: 0.012 },
        dish: 0.008,
        glaze: { pool: 0.3, thin: 0.45 },
        well: -0.35,
        corner: 0.1,
        gloss: 2.2
    }
} satisfies Record<string, CityStyle>
export const STYLE: CityStyle = STYLES.deepWell

// How a paved icon lot shows its emblem: on a porcelain medallion in a wide plaza, on a cast-iron
// cover in a junction little wider than the road, or painted on the asphalt like a lane marking.
export const PAVED: 'medallion' | 'cover' | 'paint' = 'cover'
// How the guild's colour shows on a cover or paint: not at all, in the emblem, or as the field
// round it.
export const TINT: 'none' | 'emblem' | 'field' = 'field'
// Whether a lone locked lot without an emblem fills its ring with asphalt.
export const FILL_LONE = false

// In lots: the cover's radius, and the emblem's reach on the cover or painted.
export const COVER = 0.2
export const SMALL_EMBLEM = { cover: 0.135, paint: 0.125 }

// In board units, how much wider than the road a paved icon lot is.
const CELL = 40
const ROAD_HALF = 5.25
const KERB = 1.5
export const PLAZA_WIDEN = {
    medallion: STYLE.medallion * CELL + KERB - ROAD_HALF,
    cover: COVER * CELL + 0.75 - ROAD_HALF,
    paint: SMALL_EMBLEM.paint * CELL + 1.75 - ROAD_HALF
}[PAVED]
export const LONE_WIDEN = STYLE.medallion * CELL - ROAD_HALF

// The mood of the whole board: as it is, a city at night, alien materials, or retro space age.
export const THEME: 'none' | 'night' | 'alien' | 'retro' = 'none'
