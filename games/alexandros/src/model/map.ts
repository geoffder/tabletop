import { Emblem } from './cards.js'

// One character for each triangle of a row, the first of every row's columns at the left: a letter
// for the emblem printed there, a dot for an open space, a blank for the sea. A triangle points up
// where its row and column add up to an even number.
export const MAP_ROWS: readonly string[] = [
    '.H...L.H       L.H.A.L ',
    'S.....T..S    .S..T...H',
    ' T.H.S.A..H. .A..L.S..A',
    '  A..L.T...T.L.H.....L.',
    '     .H..A..S.T..A.T..H',
    '       S.L...A..S....S.',
    'S..L  A.T..H...L.H..A.T',
    '.H.T.S.H..S..T...T...L ',
    '....A.L...A.L  A..S....',
    ' .L..H..T       ....H.S',
    '  T.A.S.         L.A.T '
]

export const MAP_LETTERS: Readonly<Record<string, Emblem>> = {
    T: Emblem.Temple,
    A: Emblem.Amphora,
    H: Emblem.Horse,
    L: Emblem.Lyre,
    S: Emblem.Helmet
}

// Where Alexander sets out: the tip of the first triangle.
export const MAP_START = { x: 1, y: 0 } as const
