import type { Vec3 } from '../view.js'

// The sun in table space (x right, y away from the viewer, z up): high to the left and beyond the
// city, the same for every look.
export const LIGHT: Vec3 = normalize3([-0.5, 0.35, 0.8])

// Pixels to a board unit in the saved looks: the pieces, the tiles, and the frame round them.
export const PIECE_PIXELS = 4
export const TILE_PIXELS = 3
export const FRAME_PIXELS = 2

export function normalize3([x, y, z]: Vec3): Vec3 {
    const length = Math.hypot(x, y, z)
    return [x / length, y / length, z / length]
}
