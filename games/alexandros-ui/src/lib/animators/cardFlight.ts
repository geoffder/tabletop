// Where a card shows in the dock: its middle, its width and its turn in degrees.
export type CardSpot = { x: number; y: number; width: number; turn: number }

// How far a card rises on its way for the distance it goes, and at most.
const RISE = 0.18
const MOST_RISE = 44
// How much larger it is halfway, nearer the eye.
const SWELL = 0.1

// A card `t` of the way from one spot to another: lifted clear of the others, then laid down.
export function flightAt(from: CardSpot, to: CardSpot, t: number): CardSpot {
    const mix = (a: number, b: number) => a + (b - a) * t
    const arc = Math.sin(Math.PI * t)
    const rise = Math.min(MOST_RISE, Math.hypot(to.x - from.x, to.y - from.y) * RISE)
    return {
        x: mix(from.x, to.x),
        y: mix(from.y, to.y) - rise * arc,
        width: mix(from.width, to.width) * (1 + SWELL * arc),
        turn: mix(from.turn, to.turn)
    }
}

// How much of a card turning over shows `t` of the way, against its full width: below nothing
// while its back is up. It is over by two thirds of the way, so its face is seen to land.
export function turnedOver(t: number): number {
    const u = Math.min(1, t / 0.67)
    return -Math.cos(Math.PI * u * u * (3 - 2 * u))
}

// The transform that shows a card lying at `rest` at another spot.
export function poseAt(rest: CardSpot, at: CardSpot, over = 1): string {
    const scale = at.width / rest.width
    return (
        `translate(${at.x - rest.x}px, ${at.y - rest.y}px) rotate(${at.turn - rest.turn}deg) ` +
        `scale(${scale * Math.abs(over)}, ${scale})`
    )
}

// Where a card is now, from the corner of `root`. A card in a fan is turned by the `placed` element
// around it.
export function spotOf(node: HTMLElement, root: HTMLElement, placed = node): CardSpot {
    const { left, top } = root.getBoundingClientRect()
    const box = node.getBoundingClientRect()
    const { a, b } = new DOMMatrixReadOnly(getComputedStyle(placed).transform)
    return {
        x: box.left + box.width / 2 - left,
        y: box.top + box.height / 2 - top,
        width: node.offsetWidth * Math.hypot(a, b),
        turn: (Math.atan2(b, a) * 180) / Math.PI
    }
}
