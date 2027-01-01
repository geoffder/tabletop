import { Faction, type Outcome, UNSTABLE } from '@tabletop/king-is-dead'

// A heater shield about its middle: its edge, the field within the pale rim, and the half of that
// field turned from the light.
export const CREST = {
    edge: 'M-18.5-22.5H18.5V-4C18.5 9.4 11 18.2 0 23.8C-11 18.2-18.5 9.4-18.5-4Z',
    field: 'M-15.6-19.7H15.6V-4C15.6 7.8 9.3 15.5 0 20.5C-9.3 15.5-15.6 7.8-15.6-4Z',
    shade: 'M0-19.7H15.6V-4C15.6 7.8 9.3 15.5 0 20.5Z'
}

// What each faction bears on its crests and banners, and the half of it in shade: a saltire, a pair
// of chevronels and a cross, so they can be told apart without their colours.
export const CHARGES: Record<Faction, { whole: string; shade: string }> = {
    [Faction.Scottish]: {
        whole: 'M-15.6-19.7H-11.2L0-7.9L11.2-19.7H15.6V-15.2L4.6-3.2L13.6 6.6Q12 9.9 9.7 12.5L0 1.9L-9.7 12.5Q-12 9.9-13.6 6.6L-4.6-3.2L-15.6-15.2Z',
        shade: 'M0-7.9L11.2-19.7H15.6V-15.2L4.6-3.2L13.6 6.6Q12 9.9 9.7 12.5L0 1.9Z'
    },
    [Faction.Welsh]: {
        whole: 'M0-15.4L15.6-2V3.9L0-9.5L-15.6 3.9V-2ZM0-4.6L13.9 7.4Q12.8 9.8 11.2 11.8L0 2.2L-11.2 11.8Q-12.8 9.8-13.9 7.4Z',
        shade: 'M0-15.4L15.6-2V3.9L0-9.5ZM0-4.6L13.9 7.4Q12.8 9.8 11.2 11.8L0 2.2Z'
    },
    [Faction.English]: {
        whole: 'M-3.6-19.7H3.6V-7.6H15.6V-.4H3.6V18.4L0 20.5L-3.6 18.4V-.4H-15.6V-7.6H-3.6Z',
        shade: 'M0-19.7H3.6V-7.6H15.6V-.4H3.6V18.4L0 20.5Z'
    }
}

// A banner's cloth, the field within its pale hem, and the two folds that fall from the pole.
export const BANNER = {
    cloth: 'M-28-37H28V41L14 29L0 41L-14 29L-28 41Z',
    within: 'M-24.6-37H24.6V33.8L14 24.6L0 36.6L-14 24.6L-24.6 33.8Z',
    folds: 'M-24.6-37H-13V25.4L-14 24.6L-24.6 33.8ZM8-37H24.6V33.8L14 24.6L8 29.7Z'
}

// The same charges for a banner's cloth, each a line to draw as broad as its stroke.
export const BANNER_CHARGES: Record<Faction, { d: string; stroke: number }> = {
    [Faction.Scottish]: { d: 'M-30-36L30 26M30-36L-30 26', stroke: 10 },
    [Faction.Welsh]: { d: 'M-32 5L0-21L32 5M-32 27L0 1L32 27', stroke: 9 },
    [Faction.English]: { d: 'M0-40V44M-30-8H30', stroke: 11 }
}

// The fleur-de-lis of the French: three petals, the band that ties them, and their feet.
export const FLEUR_PATH =
    'M0-17.5C1.8-13.8 4.8-11.2 4.8-7.2C4.8-3.2 2.5-0.4 2.1 3.4L-2.1 3.4C-2.5-0.4-4.8-3.2-4.8-7.2C-4.8-11.2-1.8-13.8 0-17.5ZM3.6 3.4C4-1 6.2-8.4 10.8-9.4C14.8-10.3 17.6-7 17-3C16.5 0.4 13.6 2.6 10.8 1.6C13 0.8 13.6-1.4 12.6-3C11.4-4.8 9-3.8 7.9-1.2C7.3 0.3 7 1.8 6.9 3.4ZM-3.6 3.4C-4-1-6.2-8.4-10.8-9.4C-14.8-10.3-17.6-7-17-3C-16.5 0.4-13.6 2.6-10.8 1.6C-13 0.8-13.6-1.4-12.6-3C-11.4-4.8-9-3.8-7.9-1.2C-7.3 0.3-7 1.8-6.9 3.4ZM-7.2 4.5H7.2A1.6 1.6 0 0 1 7.2 7.7H-7.2A1.6 1.6 0 0 1-7.2 4.5ZM-2.3 8.8L2.3 8.8C2.4 11 3.9 12 3.9 13.4C3.9 15 1.6 16 0 18C-1.6 16-3.9 15-3.9 13.4C-3.9 12-2.4 11-2.3 8.8ZM3.6 8.8L6.6 8.8C7 10.8 8.6 11.8 11 11C10.6 13.8 8.2 15.2 6.2 14C4.6 13 3.9 10.8 3.6 8.8ZM-3.6 8.8L-6.6 8.8C-7 10.8-8.6 11.8-11 11C-10.6 13.8-8.2 15.2-6.2 14C-4.6 13-3.9 10.8-3.6 8.8Z'

export type Tincture = {
    field: string
    // The same turned from the light, and for edges.
    deep: string
    dark: string
    light: string
    charge: string
    chargeShade: string
    // A region won, laid over the vellum, and its name on that.
    wash: string
    name: string
}

export const TINCTURES: Record<Outcome, Tincture> = {
    [Faction.Scottish]: {
        field: '#2f63ae',
        deep: '#234c8b',
        dark: '#14305c',
        light: '#7ba7e0',
        charge: '#fbf4e2',
        chargeShade: '#dfe0dd',
        wash: '#3a6cb3',
        name: '#fdf6e4'
    },
    [Faction.Welsh]: {
        field: '#c03a30',
        deep: '#a02a23',
        dark: '#5c100e',
        light: '#e67e6f',
        charge: '#fbf4e2',
        chargeShade: '#ecd5c9',
        wash: '#bd4136',
        name: '#fdf6e4'
    },
    [Faction.English]: {
        field: '#ecb431',
        deep: '#d49721',
        dark: '#74480a',
        light: '#fbe08a',
        charge: '#8f241b',
        chargeShade: '#7c1a14',
        wash: '#e5a61f',
        name: '#3a2208'
    },
    [UNSTABLE]: {
        field: '#48464b',
        deep: '#38363b',
        dark: '#1e1d21',
        light: '#78757c',
        charge: '#e6c471',
        chargeShade: '#cfab58',
        wash: '#454349',
        name: '#fdf6e4'
    }
}
