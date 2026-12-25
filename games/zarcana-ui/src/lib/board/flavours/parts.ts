import type { Point } from '@tabletop/common'
import { type BoardView, fx, type Ink, type Outline, type Shade } from '@tabletop/card-territory-ui'

// What Zarcana's flavours are drawn from besides the shared shapes (fx).

const { dot, polygon, round } = fx

// A point on the table round `at`: `r` out at `angle`, laid back with the table.
export function onTable(at: Point, r: number, angle: number, view: BoardView): Point {
    return { x: at.x + r * Math.cos(angle), y: at.y + r * Math.sin(angle) * view.tilt }
}

// The outline at a share of its size.
export function scaled(outline: Outline, share: number): Outline {
    return outline.kind === 'round'
        ? { ...outline, reach: outline.reach * share }
        : { ...outline, width: outline.width * share, height: outline.height * share }
}

// How far out along `angle`, on the table, the outline reaches.
export function edgeAt(outline: Outline, angle: number): number {
    if (outline.kind === 'round') return outline.reach
    const lies = angle - (outline.turn * Math.PI) / 180
    return Math.min(
        outline.width / 2 / Math.max(1e-6, Math.abs(Math.cos(lies))),
        outline.height / 2 / Math.max(1e-6, Math.abs(Math.sin(lies)))
    )
}

export function heart(at: Point, size: number, turn: number): string {
    if (size <= 0.4) return ''
    const points = Array.from({ length: 18 }, (_, index) => {
        const a = (index / 18) * Math.PI * 2
        const x = (16 * Math.sin(a) ** 3 * size) / 17
        const y =
            (-(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) *
                size) /
            17
        return {
            x: at.x + x * Math.cos(turn) - y * Math.sin(turn),
            y: at.y + x * Math.sin(turn) + y * Math.cos(turn)
        }
    })
    return polygon(points)
}

// A crescent moon, its horns to the right, `r` across.
export function crescentMoon(at: Point, r: number, turn = -0.35): string {
    if (r <= 0.5) return ''
    const horn = 0.92
    const top = { x: at.x + r * Math.cos(turn - horn), y: at.y + r * Math.sin(turn - horn) }
    const foot = { x: at.x + r * Math.cos(turn + horn), y: at.y + r * Math.sin(turn + horn) }
    return (
        `M${round(top.x)} ${round(top.y)}` +
        `A${round(r)} ${round(r)} 0 1 0 ${round(foot.x)} ${round(foot.y)}` +
        `A${round(r * 0.86)} ${round(r * 0.86)} 0 1 1 ${round(top.x)} ${round(top.y)}Z`
    )
}

// Gold, lit from above: a face of it, and one in shade.
export const GOLD: Shade = {
    angle: 90,
    stops: [
        [0, '#fff3b0'],
        [0.3, '#f8cf3f'],
        [0.68, '#dd9a1a'],
        [1, '#a8650c']
    ]
}
export const GOLD_BAR: Shade = {
    angle: 90,
    stops: [
        [0, '#c9860f'],
        [0.28, '#ffe98a'],
        [0.6, '#eab02a'],
        [1, '#94560a']
    ]
}
export const GOLD_EDGE = '#5a3306'

// A crown `size` from its middle to its side: five points tipped with pearls, over a red lining, on
// a band set with jewels.
export type Crown = { gold: string; lining: string; pearls: string; band: string; jewels: string }
export const CROWN_INKS: Record<keyof Crown, Ink> = {
    lining: {
        fill: {
            angle: 90,
            stops: [
                [0, '#d8323c'],
                [1, '#6d0d1a']
            ]
        },
        stroke: '#4d0a12',
        width: 1.3
    },
    gold: { fill: GOLD, stroke: GOLD_EDGE, width: 1.6 },
    band: { fill: GOLD_BAR, stroke: GOLD_EDGE, width: 1.4 },
    pearls: {
        fill: {
            angle: 90,
            stops: [
                [0, '#ffffff'],
                [1, '#cfc4b4']
            ]
        },
        stroke: GOLD_EDGE,
        width: 1.1
    },
    jewels: {
        fill: {
            angle: 60,
            stops: [
                [0, '#ff8c96'],
                [0.5, '#d81e36'],
                [1, '#7c0618']
            ]
        },
        stroke: '#4d0a12',
        width: 0.9
    }
}
export const CROWN_PARTS = ['lining', 'gold', 'band', 'pearls', 'jewels'] as const

export function crown(at: Point, size: number, turn = 0): Crown {
    const place = (x: number, y: number) => ({
        x: at.x + (x * Math.cos(turn) - y * Math.sin(turn)) * size,
        y: at.y + (x * Math.sin(turn) + y * Math.cos(turn)) * size
    })
    const tips: [number, number][] = [
        [-1.04, -0.42],
        [-0.56, -0.66],
        [0, -0.86],
        [0.56, -0.66],
        [1.04, -0.42]
    ]
    const dips: [number, number][] = [
        [-0.72, -0.02],
        [-0.26, -0.06],
        [0.26, -0.06],
        [0.72, -0.02]
    ]
    const bow = (x: number) => 0.13 * (1 - (x / 0.82) ** 2)
    const curve = (y: number) => [-0.82, -0.42, 0, 0.42, 0.82].map((x) => place(x, y + bow(x)))
    const points = tips.flatMap((tip, index) => {
        const dip = dips[index]
        return dip ? [place(...tip), place(...dip)] : [place(...tip)]
    })
    const jewel = (x: number, r: number) => {
        const { x: cx, y: cy } = place(x, 0.46 + bow(x))
        return polygon([
            { x: cx, y: cy - r * size },
            { x: cx + r * size * 1.15, y: cy },
            { x: cx, y: cy + r * size },
            { x: cx - r * size * 1.15, y: cy }
        ])
    }
    return {
        gold: polygon([...points, ...curve(0.4).reverse()]),
        band: polygon([...curve(0.28), ...curve(0.64).reverse()]),
        lining: polygon([
            place(-0.8, 0.3),
            place(-0.74, -0.24),
            place(-0.3, -0.42),
            place(0.3, -0.42),
            place(0.74, -0.24),
            place(0.8, 0.3)
        ]),
        pearls: tips
            .map(([x, y]) => place(x, y))
            .map(({ x, y }) => dot(x, y, size * 0.13))
            .join(''),
        jewels: jewel(-0.48, 0.09) + jewel(0, 0.12) + jewel(0.48, 0.09)
    }
}

// A drop of light or fire, its point up, `size` from its middle to its tip.
export function drop(at: Point, size: number): string {
    if (size <= 0.4) return ''
    const { x, y } = at
    const w = size * 0.52
    return (
        `M${round(x)} ${round(y - size)}` +
        `C${round(x + w * 0.35)} ${round(y - size * 0.35)} ${round(x + w)} ${round(y)} ${round(x + w)} ${round(y + size * 0.28)}` +
        `C${round(x + w)} ${round(y + size * 0.92)} ${round(x - w)} ${round(y + size * 0.92)} ${round(x - w)} ${round(y + size * 0.28)}` +
        `C${round(x - w)} ${round(y)} ${round(x - w * 0.35)} ${round(y - size * 0.35)} ${round(x)} ${round(y - size)}Z`
    )
}
