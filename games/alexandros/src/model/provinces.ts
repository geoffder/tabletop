import type { Emblem } from './cards.js'
import { emblemAt, type LineId, lineOf, spaceOf, SPACES, type SpaceId } from './geometry.js'

// Spaces joined without a wall between them. The edge of the map closes a province as a wall does.
export type Province = {
    // The lowest of its spaces, which names it until a wall divides it.
    id: SpaceId
    spaces: readonly SpaceId[]
    emblemSpaces: readonly SpaceId[]
    // Open spaces, each worth a point when taxes are levied.
    value: number
}

export type ProvinceMap = {
    provinces: readonly Province[]
    provinceOf(spaceId: SpaceId): Province
}

export function provincesWithin(walls: ReadonlySet<LineId>): ProvinceMap {
    const provinces: Province[] = []
    const bySpace = new Map<SpaceId, Province>()
    for (const { id } of SPACES) {
        if (bySpace.has(id)) continue
        const spaces: SpaceId[] = [id]
        const seen = new Set(spaces)
        for (const at of spaces) {
            for (const line of spaceOf(at).lines) {
                if (walls.has(line)) continue
                for (const next of lineOf(line).spaces) {
                    if (seen.has(next)) continue
                    seen.add(next)
                    spaces.push(next)
                }
            }
        }
        spaces.sort((a, b) => a - b)
        const emblemSpaces = spaces.filter((space) => emblemAt(space) !== undefined)
        const province: Province = {
            id,
            spaces,
            emblemSpaces,
            value: spaces.length - emblemSpaces.length
        }
        provinces.push(province)
        for (const space of spaces) bySpace.set(space, province)
    }
    return {
        provinces,
        provinceOf(spaceId) {
            const province = bySpace.get(spaceId)
            if (province === undefined) throw Error(`Space ${spaceId} is not on the map`)
            return province
        }
    }
}

export function emblemsOf(spaces: readonly SpaceId[]): Emblem[] {
    return spaces.flatMap((space) => emblemAt(space) ?? [])
}
