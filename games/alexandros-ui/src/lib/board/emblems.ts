import { Emblem } from '@tabletop/alexandros'

// Each emblem as a painter would lay it on: a filled figure, and lines drawn over it `LINE_WIDTH`
// thick. Both sit in a box 100 units square about 0,0. Absolute M, L, C and Z only, so
// `placedPath` can move them.
export type EmblemFigure = { fill: string; line: string }

export const LINE_WIDTH = 5

export const EMBLEM_FIGURES: Readonly<Record<Emblem, EmblemFigure>> = {
    [Emblem.Temple]: {
        fill:
            'M-48 -14 L0 -45 L48 -14 Z M-20 -20 L20 -20 L0 -33 Z ' +
            'M-43 -10 L43 -10 L43 -2 L-43 -2 Z ' +
            'M-38 1 L-27 1 L-28 26 L-37 26 Z M-16 1 L-5 1 L-6 26 L-15 26 Z ' +
            'M5 1 L16 1 L15 26 L6 26 Z M27 1 L38 1 L37 26 L28 26 Z ' +
            'M-43 29 L43 29 L43 35 L-43 35 Z M-49 38 L49 38 L49 45 L-49 45 Z',
        line: ''
    },
    [Emblem.Amphora]: {
        fill:
            'M-14 -47 L14 -47 L14 -41 L9 -40 C9 -32 10 -27 14 -23 C28 -15 31 0 26 14 ' +
            'C22 26 12 33 7 39 L13 42 L13 47 L-13 47 L-13 42 L-7 39 C-12 33 -22 26 -26 14 ' +
            'C-31 0 -28 -15 -14 -23 C-10 -27 -9 -32 -9 -40 L-14 -41 Z ' +
            'M-27 -4 L-27 0 L27 0 L27 -4 Z M-26 9 L-25 13 L25 13 L26 9 Z',
        line: 'M9 -39 C27 -42 35 -26 24 -12 M-9 -39 C-27 -42 -35 -26 -24 -12'
    },
    [Emblem.Horse]: {
        fill:
            'M-34 46 C-37 18 -31 -8 -15 -24 C-11 -30 -7 -35 -2 -38 L-1 -49 L7 -40 ' +
            'C16 -37 22 -30 26 -20 L41 4 C44 10 41 17 35 18 C30 19 25 17 21 13 ' +
            'C15 11 9 11 4 9 C2 20 8 32 17 46 Z ' +
            'M9 -23 C11 -26 16 -25 17 -21 C14 -19 11 -20 9 -23 Z ' +
            'M-14 -16 L-24 -4 L-21 -1 L-10 -11 Z M-23 2 L-29 17 L-25 19 L-18 5 Z ' +
            'M-28 25 L-29 40 L-25 40 L-23 26 Z',
        line: ''
    },
    [Emblem.Lyre]: {
        fill:
            'M-25 18 C-14 12 14 12 25 18 C28 34 15 47 0 47 C-15 47 -28 34 -25 18 Z ' +
            'M-11 27 L11 27 L11 31 L-11 31 Z',
        line:
            'M-19 20 C-42 2 -34 -18 -27 -30 C-24 -36 -26 -42 -33 -45 ' +
            'M19 20 C42 2 34 -18 27 -30 C24 -36 26 -42 33 -45 ' +
            'M-32 -27 L32 -27 M-10 -27 L-8 18 M0 -27 L0 18 M10 -27 L8 18'
    },
    [Emblem.Helmet]: {
        fill:
            'M-39 -12 C-39 -58 39 -58 39 -12 L31 -14 C28 -42 -28 -42 -31 -14 Z ' +
            'M-28 -12 C-24 -37 24 -37 28 -12 C33 6 30 26 26 42 L8 48 L5 16 L-5 16 L-8 48 ' +
            'L-26 42 C-30 26 -33 6 -28 -12 Z ' +
            'M-23 0 C-20 -8 -10 -8 -5 1 C-10 6 -18 6 -23 0 Z M23 0 C20 -8 10 -8 5 1 C10 6 18 6 23 0 Z',
        line: ''
    }
}

// A figure's path moved to a point and scaled, so the same figures at many places are one path.
export function placedPath(path: string, x: number, y: number, scale: number): string {
    let across = true
    return path.replace(/-?\d+(?:\.\d+)?/g, (digits) => {
        const value = Number(digits) * scale + (across ? x : y)
        across = !across
        return String(Math.round(value * 10) / 10)
    })
}
