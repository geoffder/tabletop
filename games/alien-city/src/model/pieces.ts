import * as Type from 'typebox'
import { Color } from '@tabletop/common'

// The four guilds, by the colour of their tiles, towers and domes: red energy, blue synthesis,
// green control and black builders, who have domes but no towers.
export enum Guild {
    Red = 'red',
    Blue = 'blue',
    Green = 'green',
    Black = 'black'
}

export const GUILDS: readonly Guild[] = [Guild.Red, Guild.Blue, Guild.Green, Guild.Black]
export const TOWER_GUILDS: readonly Guild[] = [Guild.Red, Guild.Blue, Guild.Green]

export enum StructureKind {
    Tower = 'tower',
    Dome = 'dome'
}

// A builder plays the caps of one colour. Black moves first.
export type Side = Color.White | Color.Black
export const SideColor = Type.Union([Type.Literal(Color.White), Type.Literal(Color.Black)])
export const SIDES: readonly Side[] = [Color.Black, Color.White]

export function otherSide(side: Side): Side {
    return side === Color.White ? Color.Black : Color.White
}

export type Structure = {
    readonly id: StructureId
    readonly side: Side
    readonly kind: StructureKind
    readonly guild: Guild
}

const TOWERS: Record<Side, Record<Guild, number>> = {
    [Color.White]: { [Guild.Red]: 3, [Guild.Blue]: 2, [Guild.Green]: 2, [Guild.Black]: 0 },
    [Color.Black]: { [Guild.Red]: 2, [Guild.Blue]: 3, [Guild.Green]: 2, [Guild.Black]: 0 }
}
const DOMES_PER_GUILD = 3
export const CAPS_PER_SIDE = 3

function supplyOf(side: Side, firstId: number): Structure[] {
    const kinds = [
        ...GUILDS.flatMap((guild) =>
            Array.from({ length: TOWERS[side][guild] }, () => ({
                kind: StructureKind.Tower,
                guild
            }))
        ),
        ...GUILDS.flatMap((guild) =>
            Array.from({ length: DOMES_PER_GUILD }, () => ({ kind: StructureKind.Dome, guild }))
        )
    ]
    return kinds.map((kind, index) => ({ id: firstId + index, side, ...kind }))
}

const WHITE_SUPPLY = supplyOf(Color.White, 0)
export const STRUCTURES: readonly Structure[] = [
    ...WHITE_SUPPLY,
    ...supplyOf(Color.Black, WHITE_SUPPLY.length)
]
export const STRUCTURE_COUNT = STRUCTURES.length

// Each structure's id says whose supply it came from, what it is and its guild.
export type StructureId = Type.Static<typeof StructureId>
export const StructureId = Type.Integer({ minimum: 0, maximum: STRUCTURE_COUNT - 1 })

// Caps 0–2 are White's, 3–5 Black's.
export type CapId = Type.Static<typeof CapId>
export const CapId = Type.Integer({ minimum: 0, maximum: 2 * CAPS_PER_SIDE - 1 })

export function structure(id: StructureId): Structure {
    const found = STRUCTURES[id]
    if (found === undefined) throw Error(`No structure ${id}`)
    return found
}

export function supply(side: Side): readonly Structure[] {
    return STRUCTURES.filter((candidate) => candidate.side === side)
}

export function capSide(id: CapId): Side {
    return id < CAPS_PER_SIDE ? Color.White : Color.Black
}

export function capsOf(side: Side): readonly CapId[] {
    const first = side === Color.White ? 0 : CAPS_PER_SIDE
    return Array.from({ length: CAPS_PER_SIDE }, (_, index) => first + index)
}

export function isTower(id: StructureId): boolean {
    return structure(id).kind === StructureKind.Tower
}
