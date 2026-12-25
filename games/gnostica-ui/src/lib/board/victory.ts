import type { Point } from '@tabletop/common'
import {
    type Ending,
    fx,
    plasticColor,
    type PyramidColor,
    TEMPO,
    VICTORY_FADE
} from '@tabletop/card-territory-ui'

const { easeIn, eased, heart, kit, placer, polygon, dot, sparkle, swell, through } = fx

const PLUNGE = 0.2 * TEMPO
const GAP = 0.13 * TEMPO
// The three swords' ways in, each pointing along its turn: from the upper left, the upper right, and
// down from above, last.
const WAYS = [Math.PI / 4, (Math.PI * 3) / 4, Math.PI / 2] as const

// The badge: the total on a heart in the winner's colour, which three swords run through.
export const PIERCED: Ending = {
    behind(at, color, r, struck, gone) {
        const { inks, at: part } = heartKit(color)
        const middle = { x: at.x, y: at.y + r * 0.14 }
        return {
            kind: 'drawn',
            length: gone + VICTORY_FADE,
            inks,
            draw(t, pen) {
                const grown = eased(through(t, struck, 0.26 * TEMPO))
                const left = 1 - through(t, gone, VICTORY_FADE)
                // It beats as each sword goes in.
                const beats = WAYS.reduce(
                    (sum, _, index) => sum + swell(through(t, runsIn(struck, index), 0.2 * TEMPO)),
                    0
                )
                const size = r * 2.02 * grown * (1 + 0.07 * beats)
                pen(part('edge'), heart(middle, size, 0), left)
                pen(part('body'), heart(middle, size * 0.93, 0), left)
                const shine = { x: middle.x - size * 0.5, y: middle.y - size * 0.44 }
                pen(part('shine'), heart(shine, size * 0.24, -0.5), 0.8 * left)

                const swords = { blade: '', shaded: '', hilt: '', hiltLit: '' }
                let sparks = ''
                WAYS.forEach((turn, index) => {
                    const begins = runsIn(struck, index) - PLUNGE
                    const v = through(t, begins, PLUNGE)
                    if (v <= 0) return
                    const place = placer(middle, turn)
                    const drawn = sword(place, r, (1 - easeIn(v)) * -190)
                    swords.blade += drawn.blade
                    swords.shaded += drawn.shaded
                    swords.hilt += drawn.hilt
                    swords.hiltLit += drawn.hiltLit
                    const spark = through(t, begins + PLUNGE, 0.4 * TEMPO)
                    const tip = place(r * 2.35, 0)
                    sparks += sparkle(tip.x, tip.y, 17 * swell(spark))
                })
                for (const name of ['blade', 'shaded', 'hilt', 'hiltLit'] as const)
                    pen(part(name), swords[name], left)
                pen(part('sparks'), sparks)
            }
        }
    }
}

function runsIn(struck: number, index: number): number {
    return struck + 0.26 * TEMPO + PLUNGE + index * GAP
}

function heartKit(color: PyramidColor) {
    return kit({
        edge: { fill: plasticColor(color, 'deep'), stroke: '#1b120a', width: 1.6 },
        body: { fill: plasticColor(color, 'body') },
        shine: { fill: plasticColor(color, 'pale') },
        blade: { fill: '#fccc0b', stroke: '#6b3d06', width: 1.3 },
        shaded: { fill: '#f59a0c' },
        hilt: { fill: '#5fb9bd', stroke: '#123c47', width: 1.3 },
        hiltLit: { fill: '#b9eeee' },
        sparks: { fill: '#fffbe8', stroke: '#a87608', width: 0.8 }
    })
}

// A sword through the heart, its point `back` short of where it ends: the blade from the guard to
// where it goes in, by the coin, and from where it comes out to its point.
function sword(place: (x: number, y: number) => Point, r: number, back: number) {
    const HALF = 6.5
    const guard = -r * 1.42 + back
    const point = r * 2.35 + back
    const shape = (points: readonly (readonly [number, number])[]) =>
        polygon(points.map(([x, y]) => place(x, y)))
    const goesIn = Math.max(guard, Math.min(-r * 0.6, point))
    const half = (side: number) => {
        const above = shape([
            [guard, 0],
            [guard, HALF * side],
            [goesIn, HALF * side],
            [goesIn, 0]
        ])
        const neck = Math.max(r * 0.6, point - 12)
        const below =
            point > r * 0.6
                ? shape([
                      [r * 0.6, 0],
                      [r * 0.6, HALF * side],
                      [neck, HALF * side],
                      [point, 0]
                  ])
                : ''
        return above + below
    }
    const knobs = [place(guard, -19), place(guard, 19)]
    return {
        blade: half(1) + half(-1),
        shaded: half(1),
        hilt:
            shape([
                [guard - 4, -18],
                [guard + 4, -18],
                [guard + 4, 18],
                [guard - 4, 18]
            ]) +
            shape([
                [guard - 36, -4.5],
                [guard - 3, -4.5],
                [guard - 3, 4.5],
                [guard - 36, 4.5]
            ]) +
            shape([
                [guard - 42, -7],
                [guard - 34, -7],
                [guard - 34, 7],
                [guard - 42, 7]
            ]) +
            knobs.map(({ x, y }) => dot(x, y, 5)).join(''),
        hiltLit: shape([
            [guard - 33, -2.6],
            [guard - 5, -2.6],
            [guard - 5, 0],
            [guard - 33, 0]
        ])
    }
}
