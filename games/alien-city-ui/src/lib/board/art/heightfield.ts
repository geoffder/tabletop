// Draws a stretch of the table seen through a view, its surface given as a height above the tiles
// at each point: each pixel's line of sight is marched down to where it meets the surface, which
// is then shaded there. Only the /looks page runs this.
import { ROWS } from '@tabletop/alien-city'
import { CELL, type BoardView, type Box, type Vec3 } from '../view.js'
import { rasterOf, type Raster, type Rgb } from './noise.js'

export type Surface = {
    // Height in lots at a point of the table, or undefined where nothing is drawn.
    height(x: number, y: number): number | undefined
    // The colour seen at a point of the surface, in linear light, and how much it covers.
    shade(point: Vec3, normal: Vec3): [Rgb, number]
    // The highest the surface reaches, where the march starts.
    top: number
}

const STEP = 0.004
const SUPERSAMPLE = 3

export function normalAt(surface: Surface, x: number, y: number, h: number): Vec3 {
    const e = 0.0015
    const at = (dx: number, dy: number) => surface.height(x + dx, y + dy) ?? h
    const nx = (at(-e, 0) - at(e, 0)) / (2 * e)
    const ny = (at(0, -e) - at(0, e)) / (2 * e)
    const length = Math.hypot(nx, ny, 1)
    return [nx / length, ny / length, 1 / length]
}

// Where the line of sight through a point of the screen (board units) meets the surface.
export function hitSurface(
    view: BoardView,
    surface: Surface,
    sx: number,
    sy: number
): Vec3 | undefined {
    const x = sx / CELL
    if (view.flat) {
        const y = ROWS - sy / CELL
        const h = surface.height(x, y)
        return h === undefined ? undefined : [x, y, h]
    }
    const y0 = ROWS - (sy / CELL + surface.top * view.rise) / view.tilt
    let previous = { y: y0, z: surface.top }
    for (let t = STEP; t < 4; t += STEP) {
        const z = surface.top - t * view.tilt
        const y = y0 + t * view.rise
        const h = surface.height(x, y)
        if (h !== undefined && z <= h) {
            let low = previous
            let high = { y, z }
            for (let k = 0; k < 10; k++) {
                const mid = { y: (low.y + high.y) / 2, z: (low.z + high.z) / 2 }
                const hm = surface.height(x, mid.y)
                if (hm !== undefined && mid.z <= hm) high = mid
                else low = mid
            }
            return [x, high.y, surface.height(x, high.y) ?? high.z]
        }
        if (h === undefined && z <= 0) return undefined
        if (z < -1) return undefined
        previous = { y, z }
    }
    return undefined
}

// The surface over a box of the screen, `pixels` to a board unit, its anchor at the box's top left.
export function renderSurface(view: BoardView, surface: Surface, box: Box, pixels: number): Raster {
    const width = Math.round(box.width * pixels)
    const height = Math.round(box.height * pixels)
    return rasterOf(width, height, 0, 0, (i, j) => {
        let r = 0
        let g = 0
        let b = 0
        let cover = 0
        for (let sj = 0; sj < SUPERSAMPLE; sj++) {
            for (let si = 0; si < SUPERSAMPLE; si++) {
                const sx = box.x + (i + (si + 0.5) / SUPERSAMPLE) / pixels
                const sy = box.y + (j + (sj + 0.5) / SUPERSAMPLE) / pixels
                const hit = hitSurface(view, surface, sx, sy)
                if (hit === undefined) continue
                const [color, alpha] = surface.shade(hit, normalAt(surface, hit[0], hit[1], hit[2]))
                r += color[0] * alpha
                g += color[1] * alpha
                b += color[2] * alpha
                cover += alpha
            }
        }
        const samples = SUPERSAMPLE * SUPERSAMPLE
        if (cover === 0) return [[0, 0, 0], 0]
        return [[r / cover, g / cover, b / cover], cover / samples]
    })
}
