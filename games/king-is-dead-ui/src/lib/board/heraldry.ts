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

// The same charges for a banner's cloth, each a line to draw as broad as its stroke.
export const BANNER_CHARGES: Record<Faction, { d: string; stroke: number }> = {
    [Faction.Scottish]: { d: 'M-30-36L30 26M30-36L-30 26', stroke: 10 },
    [Faction.Welsh]: { d: 'M-32 5L0-21L32 5M-32 27L0 1L32 27', stroke: 9 },
    [Faction.English]: { d: 'M0-40V44M-30-8H30', stroke: 11 }
}

export const FLEUR_PATH =
    'M0-15c4.6 5.4 6 9.6 4 15c5.4-6.8 12.2-5.4 12.2 0c0 4-5.4 5.4-8.2 2.7c-.8 4-4 5.4-6.2 5.4l1.9 6.8h-7.4l1.9-6.8c-2.2 0-5.4-1.4-6.2-5.4c-2.8 2.7-8.2 1.3-8.2-2.7c0-5.4 6.8-6.8 12.2 0c-2-5.4-.6-9.6 4-15z'

// A wooden cube seen from above one corner, its edges rounded: its outline and the three faces.
export const CUBE = {
    edge: 'M-2.6-21.2Q0-22.7 2.6-21.2L17-11.9Q19-10.6 19-8.2V8.2Q19 10.4 17 11.7L2.6 21.2Q0 22.8-2.6 21.2L-17 11.7Q-19 10.4-19 8.2V-8.2Q-19-10.6-17-11.9Z',
    top: 'M-2.6-21.2Q0-22.7 2.6-21.2L17-11.9Q18.6-10.7 17-9.6L2.6-.2Q0 1.3-2.6-.2L-17-9.6Q-18.6-10.7-17-11.9Z',
    left: 'M-19-8.4Q-18.8-9.4-17.4-8.6L-2.2 1.2Q-.4 2.4-.4 4.6V20.2Q-.4 22.2-2.6 21.1L-17 11.7Q-19 10.4-19 8.2Z',
    right: 'M19-8.4Q18.8-9.4 17.4-8.6L2.2 1.2Q.4 2.4.4 4.6V20.2Q.4 22.2 2.6 21.1L17 11.7Q19 10.4 19 8.2Z'
}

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

// A follower in a card's picture; `any` stands for one of whichever faction you like.
export type Figure = Faction | 'any'

// Bare wood, or an unpainted shield.
export const BARE = { field: '#dcc79c', deep: '#c9b184', dark: '#5d4630' }

// The light on a cube's faces, each from one corner or end to the other, and along its edges.
export const CUBE_PAINTS: Record<
    Figure,
    { top: [string, string]; left: [string, string]; right: [string, string]; glint: string }
> = {
    [Faction.Scottish]: {
        top: ['#8fb6e8', '#6797d6'],
        left: ['#3c72bf', '#2a589d'],
        right: ['#23498a', '#1a3868'],
        glint: '#b4d0f2'
    },
    [Faction.Welsh]: {
        top: ['#f0998a', '#dd6c5d'],
        left: ['#cb463b', '#ab2c25'],
        right: ['#98261f', '#771714'],
        glint: '#f9c3b6'
    },
    [Faction.English]: {
        top: ['#fdeaa6', '#f6d265'],
        left: ['#f0bb3a', '#dc9d20'],
        right: ['#cb8d1b', '#a96d10'],
        glint: '#fff3c4'
    },
    any: {
        top: ['#f6ead0', '#e6d3ab'],
        left: ['#d8c195', '#c3a877'],
        right: ['#ab9063', '#8f754b'],
        glint: '#fff8e6'
    }
}
