import { Emblem } from '@tabletop/alexandros'

// The glaze each emblem is painted on, the same on the map and on its cards.
export const EMBLEM_COLORS: Readonly<Record<Emblem, string>> = {
    [Emblem.Temple]: '#3f7592',
    [Emblem.Amphora]: '#8f2f42',
    [Emblem.Horse]: '#71833c',
    [Emblem.Lyre]: '#cf6a2f',
    [Emblem.Helmet]: '#d7a02f'
}

export const SLIP = '#f6ebd0'
export const INK = '#2a1b14'
