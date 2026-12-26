import type { Vec3 } from './view.js'

// The pieces' sizes in lots. Looney Pyramids measure in half millimetres: a Large's base is 50.8,
// a Small's 28.6; the city's lots are 66 of them across, so a tower stands clear of its
// neighbours.
const LOT_UNITS = 66

export enum PyramidSize {
    Small = 1,
    Large = 3
}

export const PYRAMID_BASE: Record<PyramidSize, number> = {
    [PyramidSize.Small]: 28.6 / LOT_UNITS,
    [PyramidSize.Large]: 50.8 / LOT_UNITS
}

export const PYRAMID_HEIGHT: Record<PyramidSize, number> = {
    [PyramidSize.Small]: 50.8 / LOT_UNITS,
    [PyramidSize.Large]: 89 / LOT_UNITS
}

// The plastic is about a tenth of the base thick.
export const WALL_SHARE = 0.1

// A Small set on a Large slides down until its hollow meets the Large's faces: where the Large is
// as wide as the Small's hollow is at its mouth.
export const CAP_SEAT =
    PYRAMID_HEIGHT[PyramidSize.Large] *
    (1 - (PYRAMID_BASE[PyramidSize.Small] * (1 - 2 * WALL_SHARE)) / PYRAMID_BASE[PyramidSize.Large])

// Turned about its upright axis: square in its lot, as players set them down.
export const STANDING_YAW = 0

// A dome is a cap of a glass sphere, `DOME_RADIUS` across its foot and `DOME_HEIGHT` high.
export const DOME_RADIUS = 0.34
export const DOME_HEIGHT = 0.24
export const DOME_SPHERE = (DOME_RADIUS ** 2 + DOME_HEIGHT ** 2) / (2 * DOME_HEIGHT)

export type PyramidSolid = { base: [Vec3, Vec3, Vec3, Vec3]; apex: Vec3 }

// A pyramid standing on its base `lift` lots up, about its lot's middle.
export function pyramidSolid(size: PyramidSize, lift: number): PyramidSolid {
    const half = PYRAMID_BASE[size] / 2
    const cos = Math.cos(STANDING_YAW)
    const sin = Math.sin(STANDING_YAW)
    const corner = (x: number, y: number): Vec3 => [x * cos - y * sin, x * sin + y * cos, lift]
    return {
        base: [corner(-half, -half), corner(half, -half), corner(half, half), corner(-half, half)],
        apex: [0, 0, lift + PYRAMID_HEIGHT[size]]
    }
}
