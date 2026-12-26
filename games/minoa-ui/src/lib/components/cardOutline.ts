// The outline the player cards' counts sit on: a plate of dried earth, cracked away from the
// ground round it, a fixed shape per card, from its seed.
type Point = [number, number]

const f = (n: number) => n.toFixed(1)

// A fixed sequence per card, so each card keeps its own outline from render to render.
function wobble(seed: number): () => number {
    let value = seed * 7919 + 101
    return () => {
        value = (value * 1103515245 + 12345) % 2147483648
        return value / 2147483648
    }
}

// The corners of the box clockwise from its top left, each cut back `cut` along both its sides.
function corners(left: number, right: number, top: number, bottom: number, cuts: number[]) {
    const [a, b, c, d] = cuts
    return [
        { from: [left + a, top], to: [right - b, top], out: [0, -1] },
        { from: [right, top + b], to: [right, bottom - c], out: [1, 0] },
        { from: [right - c, bottom], to: [left + d, bottom], out: [0, 1] },
        { from: [left, bottom - d], to: [left, top + a], out: [-1, 0] }
    ] satisfies { from: Point; to: Point; out: Point }[]
}

// Points along a side about `span` apart, the first at its start.
function along(from: Point, to: Point, span: number): Point[] {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    const count = Math.max(1, Math.round(length / span))
    return Array.from({ length: count }, (_, i) => [
        from[0] + ((to[0] - from[0]) * i) / count,
        from[1] + ((to[1] - from[1]) * i) / count
    ])
}

// A plate of dried earth: straight cracks round it, a little in and out, its corners broken off
// at angles.
const CRACK = { span: 34, jag: 2.6, cut: [5, 12] as const }

export function plateOutline(
    left: number,
    right: number,
    top: number,
    bottom: number,
    seed: number
): string {
    const random = wobble(seed + 1)
    const cuts = [0, 1, 2, 3].map(() => CRACK.cut[0] + random() * (CRACK.cut[1] - CRACK.cut[0]))
    const points = corners(left, right, top, bottom, cuts).flatMap(({ from, to, out }) =>
        along(from, to, CRACK.span * (0.8 + random() * 0.4)).map((point, i): Point => {
            // A corner stays where it is cut; between, the crack wanders in and out.
            const jag = i === 0 ? 0 : (random() * 2 - 1) * CRACK.jag
            return [point[0] + out[0] * jag, point[1] + out[1] * jag]
        })
    )
    return `M ${points.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L ')} Z`
}
