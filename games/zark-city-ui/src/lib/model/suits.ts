import { ZarkSuit } from '@tabletop/zark-city'

// The Zark City deck's five suits, each in its colour, and their pips drawn in a box one unit
// tall centred on 0,0.
export const SUIT_COLOURS: Record<ZarkSuit, string> = {
    [ZarkSuit.Stars]: '#d29a00',
    [ZarkSuit.Spades]: '#7a3db8',
    [ZarkSuit.Hearts]: '#d62828',
    [ZarkSuit.Clubs]: '#1f8a3a',
    [ZarkSuit.Diamonds]: '#0b9cc2'
}

function star(): string {
    const points = Array.from({ length: 10 }, (_, index) => {
        const radius = index % 2 === 0 ? 0.52 : 0.21
        const angle = (index * Math.PI) / 5 - Math.PI / 2
        return `${(radius * Math.cos(angle)).toFixed(3)},${(radius * Math.sin(angle) + 0.04).toFixed(3)}`
    })
    return `M${points.join('L')}Z`
}

export const PIP_PATHS: Record<ZarkSuit, string> = {
    [ZarkSuit.Stars]: star(),
    [ZarkSuit.Spades]:
        'M0,-0.5C-0.08,-0.36-0.48,-0.14-0.46,0.1C-0.45,0.3-0.22,0.36-0.06,0.22L-0.14,0.5H0.14L0.06,0.22C0.22,0.36,0.45,0.3,0.46,0.1C0.48,-0.14,0.08,-0.36,0,-0.5Z',
    [ZarkSuit.Hearts]:
        'M0,0.46C-0.1,0.32-0.5,0.08-0.48,-0.17C-0.46,-0.45-0.12,-0.5,0,-0.26C0.12,-0.5,0.46,-0.45,0.48,-0.17C0.5,0.08,0.1,0.32,0,0.46Z',
    [ZarkSuit.Clubs]:
        'M0,-0.5A0.2,0.2,0,1,0,0.001,-0.5ZM-0.26,-0.06A0.2,0.2,0,1,0,-0.259,-0.06ZM0.26,-0.06A0.2,0.2,0,1,0,0.261,-0.06ZM-0.06,0.05L-0.14,0.5H0.14L0.06,0.05Z',
    [ZarkSuit.Diamonds]: 'M0,-0.5L0.37,0L0,0.5L-0.37,0Z'
}

// Where each number card's pips stand, as shares of the card's width and height from its centre.
const COLUMN = 0.22
const ROW = 0.3
export const PIP_LAYOUTS: Record<number, readonly (readonly [number, number])[]> = {
    2: [
        [0, -ROW],
        [0, ROW]
    ],
    3: [
        [0, -ROW],
        [0, 0],
        [0, ROW]
    ],
    4: [
        [-COLUMN, -ROW],
        [COLUMN, -ROW],
        [-COLUMN, ROW],
        [COLUMN, ROW]
    ],
    5: [
        [-COLUMN, -ROW],
        [COLUMN, -ROW],
        [0, 0],
        [-COLUMN, ROW],
        [COLUMN, ROW]
    ],
    6: [
        [-COLUMN, -ROW],
        [COLUMN, -ROW],
        [-COLUMN, 0],
        [COLUMN, 0],
        [-COLUMN, ROW],
        [COLUMN, ROW]
    ],
    7: [
        [-COLUMN, -ROW],
        [COLUMN, -ROW],
        [0, -ROW / 2],
        [-COLUMN, 0],
        [COLUMN, 0],
        [-COLUMN, ROW],
        [COLUMN, ROW]
    ],
    8: [
        [-COLUMN, -ROW],
        [COLUMN, -ROW],
        [0, -ROW / 2],
        [-COLUMN, 0],
        [COLUMN, 0],
        [0, ROW / 2],
        [-COLUMN, ROW],
        [COLUMN, ROW]
    ],
    9: [
        [-COLUMN, -ROW],
        [COLUMN, -ROW],
        [-COLUMN, -ROW / 3],
        [COLUMN, -ROW / 3],
        [0, 0],
        [-COLUMN, ROW / 3],
        [COLUMN, ROW / 3],
        [-COLUMN, ROW],
        [COLUMN, ROW]
    ],
    10: [
        [-COLUMN, -ROW],
        [COLUMN, -ROW],
        [0, (-ROW * 2) / 3],
        [-COLUMN, -ROW / 3],
        [COLUMN, -ROW / 3],
        [-COLUMN, ROW / 3],
        [COLUMN, ROW / 3],
        [0, (ROW * 2) / 3],
        [-COLUMN, ROW],
        [COLUMN, ROW]
    ]
}

export function rankLabel(rank: number): string {
    return rank === 1
        ? 'A'
        : rank === 11
          ? 'J'
          : rank === 12
            ? 'Q'
            : rank === 13
              ? 'K'
              : String(rank)
}
