import { PowerKind, type SuitPower } from './powers.js'

export const SEGMENTS = 12

// Aries (1) is red, Taurus green, Gemini yellow, Cancer blue, and round again.
const SEGMENT_POWERS: readonly SuitPower[] = [
    PowerKind.Rod,
    PowerKind.Disc,
    PowerKind.Sword,
    PowerKind.Cup
]

export enum SegmentColor {
    Red = 'red',
    Green = 'green',
    Yellow = 'yellow',
    Blue = 'blue'
}

const SEGMENT_COLORS: readonly SegmentColor[] = [
    SegmentColor.Red,
    SegmentColor.Green,
    SegmentColor.Yellow,
    SegmentColor.Blue
]

export const ZODIAC_SIGNS = [
    'Aries',
    'Taurus',
    'Gemini',
    'Cancer',
    'Leo',
    'Virgo',
    'Libra',
    'Scorpio',
    'Sagittarius',
    'Capricorn',
    'Aquarius',
    'Pisces'
] as const

export function segmentPower(segment: number): SuitPower {
    const power = SEGMENT_POWERS[(segment - 1) % 4]
    if (power === undefined) throw Error(`No segment ${segment}`)
    return power
}

export function segmentColor(segment: number): SegmentColor {
    const color = SEGMENT_COLORS[(segment - 1) % 4]
    if (color === undefined) throw Error(`No segment ${segment}`)
    return color
}

export function signName(segment: number): string {
    const name = ZODIAC_SIGNS[segment - 1]
    if (name === undefined) throw Error(`No segment ${segment}`)
    return name
}

// The first placement may be anywhere; afterwards one to three segments clockwise.
export function canMoveZodiac(from: number | undefined, to: number): boolean {
    if (!Number.isInteger(to) || to < 1 || to > SEGMENTS) return false
    if (from === undefined) return true
    const steps = (to - from + SEGMENTS) % SEGMENTS
    return steps >= 1 && steps <= 3
}

export function zodiacChoices(from: number | undefined): number[] {
    const all = Array.from({ length: SEGMENTS }, (_, index) => index + 1)
    return all.filter((segment) => canMoveZodiac(from, segment))
}
