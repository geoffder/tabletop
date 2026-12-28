// The piecepack suits the city's guilds wore before Looney Labs' edition, as distances from their
// edge (negative inside) in units of their reach, about their middle, y up: the sun, the moon, the
// crown, and the arms, drawn as a fleur-de-lis, or as Abstract Play draws them, an anchor.
import type { Point } from '@tabletop/common'

export type Suit = 'sun' | 'moon' | 'crown' | 'fleur' | 'anchor'

function circle(p: Point, x: number, y: number, radius: number): number {
    return Math.hypot(p.x - x, p.y - y) - radius
}

function box(p: Point, x: number, y: number, halfWidth: number, halfHeight: number): number {
    const dx = Math.abs(p.x - x) - halfWidth
    const dy = Math.abs(p.y - y) - halfHeight
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0)
}

function segment(p: Point, a: Point, b: Point): number {
    const dx = b.x - a.x
    const dy = b.y - a.y
    if (dx === 0 && dy === 0) return Math.hypot(p.x - a.x, p.y - a.y)
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)))
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}

export function polygonDistance(p: Point, points: readonly Point[]): number {
    let inside = false
    let least = Infinity
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i]
        const b = points[j]
        least = Math.min(least, segment(p, a, b))
        if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
            inside = !inside
        }
    }
    return inside ? -least : least
}

const union = (...distances: number[]) => Math.min(...distances)
const cut = (from: number, away: number) => Math.max(from, -away)
const both = (a: number, b: number) => Math.max(a, b)

// Eight long rays and eight short round a disc, parted from it by a thin ring of ground.
const RAYS: Point[] = Array.from({ length: 32 }, (_, index) => {
    const angle = Math.PI / 2 + (index * Math.PI) / 16
    const step = index % 4
    const radius = step === 0 ? 1 : step === 2 ? 0.8 : 0.6
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
})

function sun(p: Point): number {
    return union(circle(p, 0, 0, 0.44), cut(polygonDistance(p, RAYS), circle(p, 0, 0, 0.54)))
}

// A crescent, its horns to the upper right.
function moon(p: Point): number {
    return cut(circle(p, -0.06, -0.04, 0.92), circle(p, 0.36, 0.24, 0.74))
}

// Three points tipped with pearls over a band.
const CROWN: Point[] = [
    { x: -0.7, y: -0.38 },
    { x: -0.84, y: 0.5 },
    { x: -0.4, y: 0.06 },
    { x: 0, y: 0.7 },
    { x: 0.4, y: 0.06 },
    { x: 0.84, y: 0.5 },
    { x: 0.7, y: -0.38 }
]

function crown(p: Point): number {
    return union(
        polygonDistance(p, CROWN),
        box(p, 0, -0.62, 0.74, 0.14),
        circle(p, -0.86, 0.62, 0.13),
        circle(p, 0, 0.84, 0.14),
        circle(p, 0.86, 0.62, 0.13)
    )
}

// The fleur-de-lis as heraldry draws it, each part outlined in cubic curves (control, control,
// end) from its start, y up: a tall pointed petal; two springing from below the band, sweeping out
// and over to curl back in under themselves; the band across them; and below it a short point
// between two small scrolls. A symmetric part is its right half, the rest a right side mirrored.
type Pair = [number, number]
type Outline = { symmetric: boolean; start: Pair; curves: [Pair, Pair, Pair][] }

const FLEUR_OUTLINES: Outline[] = [
    {
        symmetric: true,
        start: [0, 1.0],
        curves: [
            [
                [0.11, 0.84],
                [0.24, 0.66],
                [0.23, 0.44]
            ],
            [
                [0.22, 0.2],
                [0.09, 0.02],
                [0.08, -0.27]
            ],
            [
                [0.05, -0.27],
                [0.02, -0.27],
                [0, -0.27]
            ]
        ]
    },
    {
        symmetric: false,
        start: [0.07, -0.27],
        curves: [
            [
                [0.1, -0.03],
                [0.3, 0.3],
                [0.58, 0.32]
            ],
            [
                [0.88, 0.34],
                [1.0, 0.08],
                [0.87, -0.11]
            ],
            [
                [0.78, -0.22],
                [0.6, -0.18],
                [0.62, -0.04]
            ],
            [
                [0.63, 0.03],
                [0.71, 0.05],
                [0.74, 0.0]
            ],
            [
                [0.68, 0.08],
                [0.46, 0.1],
                [0.35, -0.02]
            ],
            [
                [0.27, -0.1],
                [0.25, -0.18],
                [0.25, -0.27]
            ]
        ]
    },
    {
        symmetric: true,
        start: [0, -0.24],
        curves: [
            [
                [0.15, -0.24],
                [0.3, -0.24],
                [0.35, -0.24]
            ],
            [
                [0.43, -0.24],
                [0.43, -0.43],
                [0.35, -0.43]
            ],
            [
                [0.3, -0.43],
                [0.15, -0.43],
                [0, -0.43]
            ]
        ]
    },
    {
        symmetric: true,
        start: [0, -0.9],
        curves: [
            [
                [0.05, -0.76],
                [0.1, -0.6],
                [0.09, -0.42]
            ],
            [
                [0.06, -0.42],
                [0.03, -0.42],
                [0, -0.42]
            ]
        ]
    },
    {
        symmetric: false,
        start: [0.08, -0.42],
        curves: [
            [
                [0.1, -0.56],
                [0.26, -0.72],
                [0.4, -0.68]
            ],
            [
                [0.53, -0.64],
                [0.55, -0.47],
                [0.44, -0.45]
            ],
            [
                [0.37, -0.43],
                [0.33, -0.5],
                [0.37, -0.55]
            ],
            [
                [0.28, -0.58],
                [0.21, -0.52],
                [0.19, -0.42]
            ]
        ]
    }
]

const CURVE_STEPS = 24

function traced({ start, curves }: Outline): Point[] {
    const points: Point[] = [{ x: start[0], y: start[1] }]
    let from = start
    for (const [a, b, to] of curves) {
        for (let step = 1; step <= CURVE_STEPS; step++) {
            const t = step / CURVE_STEPS
            const u = 1 - t
            const at = (k: 0 | 1) =>
                u * u * u * from[k] +
                3 * u * u * t * a[k] +
                3 * u * t * t * b[k] +
                t * t * t * to[k]
            points.push({ x: at(0), y: at(1) })
        }
        from = to
    }
    return points
}

const mirrored = (points: readonly Point[]) => points.map(({ x, y }) => ({ x: -x, y }))

const FLEUR: Point[][] = FLEUR_OUTLINES.flatMap((outline) => {
    const half = traced(outline)
    return outline.symmetric ? [[...half, ...mirrored(half).toReversed()]] : [half, mirrored(half)]
})

function fleur(p: Point): number {
    return union(...FLEUR.map((outline) => polygonDistance(p, outline)))
}

// A ring over a stock, the shank down to two arms curving up into barbed flukes.
function anchor(p: Point): number {
    const ring = Math.abs(circle(p, 0, 0.76, 0.15)) - 0.06
    const shank = box(p, 0, -0.06, 0.07, 0.66)
    const stock = box(p, 0, 0.44, 0.4, 0.06)
    const arms = both(Math.abs(circle(p, 0, 0.06, 0.66)) - 0.07, p.y - 0.02)
    const fluke = (side: number) =>
        polygonDistance(p, [
            { x: side * 0.5, y: -0.06 },
            { x: side * 0.88, y: -0.04 },
            { x: side * 0.68, y: 0.28 }
        ])
    return union(ring, shank, stock, arms, fluke(1), fluke(-1))
}

// How much larger each suit is drawn than its outline, so each comes as near its ring as the
// crown's pearls do.
const SCALE: Record<Suit, number> = { sun: 1.15, moon: 1.15, crown: 1, fleur: 1.15, anchor: 1 }

export function suitDistance(suit: Suit, p: Point): number {
    const scale = SCALE[suit]
    return outlineDistance(suit, { x: p.x / scale, y: p.y / scale }) * scale
}

function outlineDistance(suit: Suit, p: Point): number {
    switch (suit) {
        case 'sun':
            return sun(p)
        case 'moon':
            return moon(p)
        case 'crown':
            return crown(p)
        case 'fleur':
            return fleur(p)
        case 'anchor':
            return anchor(p)
    }
}
