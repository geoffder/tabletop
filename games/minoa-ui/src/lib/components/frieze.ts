// A band of running spirals, as Minoan frescoes border their panels: a row of curls, each joined
// to the next by a line running from the top of one to the bottom of the next. The path fills a
// band `width` wide and `height` high, with curls about `height` apart.
export function friezePath(width: number, height: number): string {
    const count = Math.max(1, Math.round(width / (height * 1.25)))
    const step = width / count
    const r = height * 0.36
    const inner = r * 0.45
    const middle = height / 2
    const parts: string[] = []
    for (let index = 0; index < count; index++) {
        const cx = step * (index + 0.5)
        // The curl: round the circle from its bottom, back up and inward to its eye.
        parts.push(
            `M${f(cx)} ${f(middle + r)}`,
            `A${f(r)} ${f(r)} 0 1 1 ${f(cx)} ${f(middle - r)}`,
            `A${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${f(middle)}`,
            `A${f((r + inner) / 2)} ${f((r + inner) / 2)} 0 0 1 ${f(cx - inner + (r - inner))} ${f(middle)}`
        )
        if (index < count - 1) {
            // From the top of this curl down to the bottom of the next.
            parts.push(`M${f(cx)} ${f(middle - r)}`, `L${f(cx + step)} ${f(middle + r)}`)
        }
    }
    return parts.join(' ')
}

function f(value: number): number {
    return Math.round(value * 100) / 100
}
