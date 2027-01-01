import { Faction } from './factions.js'

export enum Region {
    Moray = 'moray',
    Strathclyde = 'strathclyde',
    Lancaster = 'lancaster',
    Northumbria = 'northumbria',
    Gwynedd = 'gwynedd',
    Warwick = 'warwick',
    Essex = 'essex',
    Devon = 'devon'
}

export const REGIONS = [
    Region.Moray,
    Region.Strathclyde,
    Region.Lancaster,
    Region.Northumbria,
    Region.Gwynedd,
    Region.Warwick,
    Region.Essex,
    Region.Devon
] as const

// North to south, each border once.
export const BORDERS: readonly (readonly [Region, Region])[] = [
    [Region.Moray, Region.Strathclyde],
    [Region.Strathclyde, Region.Lancaster],
    [Region.Strathclyde, Region.Northumbria],
    [Region.Lancaster, Region.Northumbria],
    [Region.Lancaster, Region.Gwynedd],
    [Region.Lancaster, Region.Warwick],
    [Region.Northumbria, Region.Warwick],
    [Region.Northumbria, Region.Essex],
    [Region.Gwynedd, Region.Warwick],
    [Region.Gwynedd, Region.Devon],
    [Region.Warwick, Region.Essex],
    [Region.Warwick, Region.Devon],
    [Region.Essex, Region.Devon]
]

export function neighboursOf(region: Region): Region[] {
    return REGIONS.filter((other) => areBordering(region, other))
}

export function areBordering(one: Region, other: Region): boolean {
    return BORDERS.some(([a, b]) => (a === one && b === other) || (a === other && b === one))
}

export const HOME_REGIONS: Record<Faction, Region> = {
    [Faction.Scottish]: Region.Moray,
    [Faction.Welsh]: Region.Gwynedd,
    [Faction.English]: Region.Essex
}
