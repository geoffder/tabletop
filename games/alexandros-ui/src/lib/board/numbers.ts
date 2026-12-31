import { placedPath } from './emblems.js'
import { DIGITS } from './digits.js'

// As tall as fits between the walls of a space.
export function numberHeight(text: string): number {
    if (text.length === 1) return 30
    return text.length === 2 ? 25 : 19
}

// As tall as fits a disc on a space.
export function discNumberHeight(text: string): number {
    return text.length === 1 ? 24 : 18
}

// A number as one path about a point, `height` tall.
export function numberPath(value: number | string, x: number, y: number, height: number): string {
    const glyphs = [...String(value)].flatMap((digit) => DIGITS[digit] ?? [])
    const scale = height / 100
    let left = x - (glyphs.reduce((sum, glyph) => sum + glyph.width, 0) * scale) / 2
    return glyphs
        .map((glyph) => {
            const path = placedPath(absolute(glyph.d), left, y, scale)
            left += glyph.width * scale
            return path
        })
        .join('')
}

// The font's outlines with every H and V written out as an L, so each number is an x or a y in turn.
function absolute(path: string): string {
    let [x, y] = ['0', '0']
    return path.replace(/([MLHVQCZ])([^MLHVQCZ]*)/g, (_, command: string, rest: string) => {
        const values = rest.match(/-?\d*\.?\d+/g) ?? []
        if (command === 'H') x = values[0] ?? x
        else if (command === 'V') y = values[0] ?? y
        else if (values.length >= 2) [x, y] = [values.at(-2) ?? x, values.at(-1) ?? y]
        if (command === 'H' || command === 'V') return `L${x} ${y}`
        return `${command}${values.join(' ')}`
    })
}
