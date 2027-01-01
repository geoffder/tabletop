import type { Point } from '@tabletop/common'
import { Faction, type Outcome, UNSTABLE } from '@tabletop/king-is-dead'

// A heater shield, 36 by 42 about its middle.
export const SHIELD_PATH = 'M-17-20H17V-3C17 9 9 16.5 0 20.5C-9 16.5-17 9-17-3Z'

// The same shield about another middle.
export function shieldAt({ x, y }: Point): string {
    return `M${x - 17} ${y - 20}h34v17c0 12-8 19.5-17 23.5c-9-4-17-11.5-17-23.5z`
}

// What each faction bears on its shields, seals and banners, drawn to fit that shield: a saltire, a
// chevron and a cross, so they can be told apart without their colours.
export const CHARGES: Record<Faction, string> = {
    [Faction.Scottish]:
        'M-17-20H-10.5L0-8.2L10.5-20H17V-14.6L5-1.2L14 8.9Q12 12.3 9.4 14.4L0 3.9L-9.4 14.4Q-12 12.3-14 8.9L-5-1.2L-17-14.6Z',
    [Faction.Welsh]: 'M0-12L17 3.5Q16.4 7.6 14.4 10.6L0-2.6L-14.4 10.6Q-16.4 7.6-17 3.5Z',
    [Faction.English]: 'M-4.2-20H4.2V-7.2H17V1H4.2V18.3L0 20.5L-4.2 18.3V1H-17V-7.2H-4.2Z'
}

export const FLEUR_PATH =
    'M0-15c4.6 5.4 6 9.6 4 15c5.4-6.8 12.2-5.4 12.2 0c0 4-5.4 5.4-8.2 2.7c-.8 4-4 5.4-6.2 5.4l1.9 6.8h-7.4l1.9-6.8c-2.2 0-5.4-1.4-6.2-5.4c-2.8 2.7-8.2 1.3-8.2-2.7c0-5.4 6.8-6.8 12.2 0c-2-5.4-.6-9.6 4-15z'

export type Tincture = {
    field: string
    // The same in shadow, for edges.
    dark: string
    light: string
    charge: string
    // A region won, laid over the vellum.
    wash: string
}

export const TINCTURES: Record<Outcome, Tincture> = {
    [Faction.Scottish]: {
        field: '#2d5da3',
        dark: '#173763',
        light: '#5d8bcb',
        charge: '#f7efdc',
        wash: '#3c69aa'
    },
    [Faction.Welsh]: {
        field: '#b5302a',
        dark: '#6d1714',
        light: '#d9645a',
        charge: '#f7efdc',
        wash: '#b8403a'
    },
    [Faction.English]: {
        field: '#e3ab2c',
        dark: '#8a5c0c',
        light: '#f6d274',
        charge: '#7c2118',
        wash: '#dda62f'
    },
    [UNSTABLE]: {
        field: '#48464b',
        dark: '#1e1d21',
        light: '#78757c',
        charge: '#e6c471',
        wash: '#4b494e'
    }
}
