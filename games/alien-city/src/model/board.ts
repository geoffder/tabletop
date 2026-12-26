import * as Type from 'typebox'
import { Compile } from 'typebox/compile'
import { assert, assertExists, Hydratable } from '@tabletop/common'
import {
    Corner,
    cornerLot,
    isLot,
    Lot,
    LOT_COUNT,
    lotsOfTile,
    neighborsOf,
    TILE_COUNT,
    tileOf,
    type TileIndex
} from './lots.js'
import {
    CapId,
    capSide,
    Guild,
    type Side,
    structure,
    StructureId,
    StructureKind,
    STRUCTURE_COUNT,
    CAPS_PER_SIDE
} from './pieces.js'

// A tile is zoned for one guild, whose icon sits on one of its lots.
export type Tile = Type.Static<typeof Tile>
export const Tile = Type.Object({ guild: Type.Enum(Guild), icon: Corner })

export type Building = Type.Static<typeof Building>
export const Building = Type.Object({ id: StructureId, lot: Lot })

export type Cap = Type.Static<typeof Cap>
export const Cap = Type.Object({ id: CapId, towerId: StructureId })

export type AlienCityBoard = Type.Static<typeof AlienCityBoard>
export const AlienCityBoard = Type.Object({
    // By position: tile 0 holds A1–B2, tile 1 C1–D2, and so on row by row.
    tiles: Type.Array(Tile, { minItems: TILE_COUNT, maxItems: TILE_COUNT }),
    buildings: Type.Array(Building, { maxItems: STRUCTURE_COUNT }),
    caps: Type.Array(Cap, { maxItems: 2 * CAPS_PER_SIDE })
})

// A street distance: the empty lots crossed from one structure to another.
export type TowerScore = {
    towerId: StructureId
    // Structures of other guilds within two lots of street.
    customerIds: StructureId[]
    // The nearest other tower of its guild, if any stands in the city.
    competitorIds: StructureId[]
    // To the competition, or with none, to the farthest structure in the city.
    distance: number
    points: number
}

export type GreenBonus = {
    greenId: StructureId
    // The red or blue towers nearest the green one, all capped by the side paid.
    towerIds: StructureId[]
    side: Side
    distance: number
    points: number
}

export type SideScore = { towers: TowerScore[]; bonuses: GreenBonus[]; total: number }

export const CUSTOMER_REACH = 2
// The bonus is 10 less twice the distance, so towers beyond 4 lots earn none.
const BONUS_BASE = 10
const BONUS_REACH = 4

const AlienCityBoardValidator = Compile(AlienCityBoard)

type Derived = { occupant: (StructureId | undefined)[]; whole?: boolean[]; open?: boolean[] }

const derived = new WeakMap<HydratedAlienCityBoard, Derived>()

export class HydratedAlienCityBoard
    extends Hydratable<typeof AlienCityBoard>
    implements AlienCityBoard
{
    declare tiles: Tile[]
    declare buildings: Building[]
    declare caps: Cap[]

    constructor(data: AlienCityBoard) {
        super(data, AlienCityBoardValidator)
    }

    occupantOf(lot: Lot): StructureId | undefined {
        return this.derived().occupant[lot]
    }

    isEmpty(lot: number): boolean {
        return isLot(lot) && this.occupantOf(lot) === undefined
    }

    lotOf(id: StructureId): Lot {
        const building = this.buildings.find((candidate) => candidate.id === id)
        assertExists(building, `Structure ${id} is not built`)
        return building.lot
    }

    isBuilt(id: StructureId): boolean {
        return this.buildings.some((building) => building.id === id)
    }

    guildOfTile(tile: TileIndex): Guild {
        return this.tiles[tile].guild
    }

    iconLot(tile: TileIndex): Lot {
        return cornerLot(tile, this.tiles[tile].icon)
    }

    builtOnTile(tile: TileIndex): number {
        return lotsOfTile(tile).filter((lot) => !this.isEmpty(lot)).length
    }

    towers(): StructureId[] {
        return this.buildings
            .map((building) => building.id)
            .filter((id) => structure(id).kind === StructureKind.Tower)
    }

    capOn(towerId: StructureId): Cap | undefined {
        return this.caps.find((cap) => cap.towerId === towerId)
    }

    uncappedTowers(): StructureId[] {
        return this.towers().filter((id) => this.capOn(id) === undefined)
    }

    // Building here keeps every lot of the city joined over the streets: the empty lots stay one
    // network, and every structure, this one included, still faces onto it.
    keepsStreetsWhole(lot: Lot): boolean {
        if (!this.isEmpty(lot)) return false
        const occupied = (candidate: Lot) => candidate === lot || !this.isEmpty(candidate)
        const streets: Lot[] = []
        for (let candidate = 0; candidate < LOT_COUNT; candidate += 1) {
            if (!occupied(candidate)) streets.push(candidate)
        }
        if (streets.length === 0) return false
        const reached = new Set<Lot>([streets[0]])
        const queue = [streets[0]]
        while (queue.length > 0) {
            const next = queue.pop()!
            for (const neighbor of neighborsOf(next)) {
                if (!occupied(neighbor) && !reached.has(neighbor)) {
                    reached.add(neighbor)
                    queue.push(neighbor)
                }
            }
        }
        if (reached.size !== streets.length) return false
        const facesStreet = (built: Lot) =>
            neighborsOf(built).some((neighbor) => !occupied(neighbor))
        return [lot, ...neighborsOf(lot).filter((neighbor) => !this.isEmpty(neighbor))].every(
            facesStreet
        )
    }

    // A tile's icon lot is built last: only once every other empty lot of the tile would break
    // the streets.
    isOpen(lot: Lot): boolean {
        return this.openLots()[lot]
    }

    // An empty lot no structure may take, as building there would split the streets or cut a
    // structure off from them: a street the city must keep, for now at least.
    isLockedStreet(lot: Lot): boolean {
        return this.isEmpty(lot) && !this.wholeLots()[lot]
    }

    private wholeLots(): readonly boolean[] {
        const cached = this.derived()
        cached.whole ??= Array.from({ length: LOT_COUNT }, (_, lot) => this.keepsStreetsWhole(lot))
        return cached.whole
    }

    openLots(): readonly boolean[] {
        const cached = this.derived()
        if (cached.open === undefined) {
            const whole = this.wholeLots()
            cached.open = whole.map((keeps, lot) => {
                if (!keeps) return false
                const tile = tileOf(lot)
                if (lot !== this.iconLot(tile)) return true
                return lotsOfTile(tile).every((other) => other === lot || !whole[other])
            })
        }
        return cached.open
    }

    // The colour rules: a dome on its own guild's tiles unless none of them has an open lot,
    // when it may go anywhere open; a tower of any guild on a black tile or a tile already
    // holding two structures, and otherwise on its own guild's tiles.
    canHold(kind: StructureKind, guild: Guild, lot: number): boolean {
        if (!isLot(lot) || !this.isOpen(lot)) return false
        const tile = tileOf(lot)
        const tileGuild = this.guildOfTile(tile)
        if (tileGuild === guild) return true
        if (kind === StructureKind.Dome) return !this.hasOpenLotOn(guild)
        return tileGuild === Guild.Black || this.builtOnTile(tile) >= 2
    }

    legalLots(kind: StructureKind, guild: Guild): Lot[] {
        const lots: Lot[] = []
        for (let lot = 0; lot < LOT_COUNT; lot += 1) {
            if (this.canHold(kind, guild, lot)) lots.push(lot)
        }
        return lots
    }

    hasLegalLot(kind: StructureKind, guild: Guild): boolean {
        for (let lot = 0; lot < LOT_COUNT; lot += 1) {
            if (this.canHold(kind, guild, lot)) return true
        }
        return false
    }

    build(id: StructureId, lot: Lot) {
        const { kind, guild } = structure(id)
        assert(!this.isBuilt(id), `Structure ${id} is already built`)
        assert(this.canHold(kind, guild, lot), `A ${guild} ${kind} cannot be built on lot ${lot}`)
        this.buildings.push({ id, lot })
        derived.delete(this)
    }

    cap(id: CapId, towerId: StructureId) {
        assert(this.uncappedTowers().includes(towerId), `Tower ${towerId} cannot be capped`)
        assert(
            this.caps.every((cap) => cap.id !== id),
            `Cap ${id} is already on a tower`
        )
        this.caps.push({ id, towerId })
    }

    // The city as it would stand with `id` built on `lot`, for weighing a build before making it.
    withBuilding(id: StructureId, lot: Lot): HydratedAlienCityBoard {
        const { kind, guild } = structure(id)
        assert(!this.isBuilt(id), `Structure ${id} is already built`)
        assert(this.canHold(kind, guild, lot), `A ${guild} ${kind} cannot be built on lot ${lot}`)
        return new HydratedAlienCityBoard({
            tiles: this.tiles,
            buildings: [...this.buildings, { id, lot }],
            caps: this.caps
        })
    }

    // The empty lots of a shortest walk over the streets from one structure to another, in order.
    streetPath(fromId: StructureId, toId: StructureId): Lot[] {
        const start = this.lotOf(fromId)
        const goal = new Set(neighborsOf(this.lotOf(toId)))
        const cameFrom = new Map<Lot, Lot | undefined>()
        const queue: Lot[] = []
        for (const lot of neighborsOf(start)) {
            if (this.isEmpty(lot) && !cameFrom.has(lot)) {
                cameFrom.set(lot, undefined)
                queue.push(lot)
            }
        }
        for (let head = 0; head < queue.length; head += 1) {
            const lot = queue[head]
            if (goal.has(lot)) {
                const path: Lot[] = []
                for (let at: Lot | undefined = lot; at !== undefined; at = cameFrom.get(at)) {
                    path.push(at)
                }
                return path.reverse()
            }
            for (const neighbor of neighborsOf(lot)) {
                if (this.isEmpty(neighbor) && !cameFrom.has(neighbor)) {
                    cameFrom.set(neighbor, lot)
                    queue.push(neighbor)
                }
            }
        }
        throw Error(`No street joins structures ${fromId} and ${toId}`)
    }

    // How many empty lots a walk over the streets crosses from `id` to each structure.
    distancesFrom(id: StructureId): Map<StructureId, number> {
        const start = this.lotOf(id)
        const street = new Map<Lot, number>()
        let frontier = neighborsOf(start).filter((lot) => this.isEmpty(lot))
        for (const lot of frontier) street.set(lot, 1)
        let distance = 1
        while (frontier.length > 0) {
            distance += 1
            const next: Lot[] = []
            for (const lot of frontier) {
                for (const neighbor of neighborsOf(lot)) {
                    if (this.isEmpty(neighbor) && !street.has(neighbor)) {
                        street.set(neighbor, distance)
                        next.push(neighbor)
                    }
                }
            }
            frontier = next
        }
        const distances = new Map<StructureId, number>()
        for (const building of this.buildings) {
            if (building.id === id) continue
            const reach = neighborsOf(building.lot)
                .map((lot) => street.get(lot))
                .filter((value) => value !== undefined)
            if (reach.length > 0) distances.set(building.id, Math.min(...reach))
        }
        return distances
    }

    towerScore(towerId: StructureId): TowerScore {
        const { guild } = structure(towerId)
        const distances = this.distancesFrom(towerId)
        const customerIds = [...distances]
            .filter(([id, distance]) => distance <= CUSTOMER_REACH && structure(id).guild !== guild)
            .map(([id]) => id)
            .toSorted((a, b) => a - b)
        const rivals = [...distances].filter(
            ([id]) => structure(id).kind === StructureKind.Tower && structure(id).guild === guild
        )
        const nearest = (entries: [StructureId, number][]) => {
            const least = Math.min(...entries.map(([, distance]) => distance))
            return {
                ids: entries.filter(([, value]) => value === least).map(([id]) => id),
                least
            }
        }
        const competition = rivals.length > 0 ? nearest(rivals) : undefined
        const distance =
            competition?.least ?? (distances.size > 0 ? Math.max(...distances.values()) : 0)
        return {
            towerId,
            customerIds,
            competitorIds: competition?.ids ?? [],
            distance,
            points: customerIds.length * distance
        }
    }

    // Each uncapped green tower pays the side that capped the nearest red tower, and the nearest
    // blue one, 10 less twice the distance. Towers tied for nearest pay only if one side capped
    // them all.
    greenBonuses(): GreenBonus[] {
        const bonuses: GreenBonus[] = []
        for (const greenId of this.uncappedTowers()) {
            if (structure(greenId).guild !== Guild.Green) continue
            const distances = this.distancesFrom(greenId)
            for (const guild of [Guild.Red, Guild.Blue]) {
                const towers = [...distances].filter(
                    ([id]) =>
                        structure(id).kind === StructureKind.Tower && structure(id).guild === guild
                )
                if (towers.length === 0) continue
                const distance = Math.min(...towers.map(([, value]) => value))
                if (distance > BONUS_REACH) continue
                const towerIds = towers
                    .filter(([, value]) => value === distance)
                    .map(([id]) => id)
                    .toSorted((a, b) => a - b)
                const sides = towerIds.map((id) => this.capOn(id))
                const first = sides[0]
                if (first === undefined) continue
                const side = capSide(first.id)
                if (!sides.every((cap) => cap !== undefined && capSide(cap.id) === side)) continue
                bonuses.push({
                    greenId,
                    towerIds,
                    side,
                    distance,
                    points: BONUS_BASE - 2 * distance
                })
            }
        }
        return bonuses
    }

    scoreOf(side: Side): SideScore {
        const towers = this.caps
            .filter((cap) => capSide(cap.id) === side)
            .map((cap) => this.towerScore(cap.towerId))
        const bonuses = this.greenBonuses().filter((bonus) => bonus.side === side)
        const total =
            towers.reduce((sum, tower) => sum + tower.points, 0) +
            bonuses.reduce((sum, bonus) => sum + bonus.points, 0)
        return { towers, bonuses, total }
    }

    private derived(): Derived {
        let cached = derived.get(this)
        if (cached === undefined) {
            const occupant: (StructureId | undefined)[] = Array.from({ length: LOT_COUNT })
            for (const building of this.buildings) occupant[building.lot] = building.id
            cached = { occupant }
            derived.set(this, cached)
        }
        return cached
    }

    private hasOpenLotOn(guild: Guild): boolean {
        for (let lot = 0; lot < LOT_COUNT; lot += 1) {
            if (this.isOpen(lot) && this.guildOfTile(tileOf(lot)) === guild) return true
        }
        return false
    }
}
