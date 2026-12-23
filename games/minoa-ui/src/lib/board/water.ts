import { LINES, type HydratedMinoaGameState, type StickColor } from '@tabletop/minoa'
import { lineEndsOnPlane, triangleCentre, type BoardView } from './geometry.js'
import { regionLoops, regionPath } from './regions.js'
import { TRIAL } from './trial.js'

// A region is sealed off once every edge line round it holds a stick. When they are all one
// colour the water that comes in by them fills it in that colour; when they are not, it stays
// dry. Each sealed region is drawn as one pool, so the water can spread across it as one.
export type Flood = StickColor | 'dry'
export type DrawnPool = { key: string; color: Flood; triangles: number[] }
// What lies on each triangle of a pool: the pool's colour and key.
export type Flooded = ReadonlyMap<number, { color: Flood; pool: string }>

export function poolsOf(state: HydratedMinoaGameState): DrawnPool[] {
    const board = state.board
    return board.regions().flatMap(({ owner, triangles, edgeLines }): DrawnPool[] => {
        if (owner !== undefined) return [pool(owner, triangles)]
        const sealed = edgeLines.every((line) => !board.isVacant(line))
        return sealed && TRIAL.drawDry ? [pool('dry', triangles)] : []
    })
}

function pool(color: Flood, triangles: number[]): DrawnPool {
    return { key: `${color}:${triangles.join(',')}`, color, triangles }
}

export function floodedBy(pools: readonly DrawnPool[]): Flooded {
    return new Map(
        pools.flatMap((pool) =>
            pool.triangles.map((triangle) => [triangle, { color: pool.color, pool: pool.key }])
        )
    )
}

// A pool's name for the page: its id in `url(#…)`.
export function poolId(pool: DrawnPool): string {
    return `minoa-flood-${pool.color.toLowerCase()}-${pool.triangles.join('-')}`
}

// A pool's surface, `height` above the board.
export function poolSurface(pool: DrawnPool, view: BoardView, height: number): string {
    return regionPath(pool, view, height)
}

// Spots across a pool on screen, `height` above the board: its outline's corners and its
// triangles' middles.
export function poolSpots(pool: DrawnPool, view: BoardView, height: number) {
    return [
        ...regionLoops(pool).flatMap((loop) => loop),
        ...pool.triangles.map(triangleCentre)
    ].map((point) => view.project(point, height))
}

// The board's printed lines seen under a pool: the lines between two of its triangles.
export function poolLines(pool: DrawnPool, view: BoardView): string {
    const inside = new Set(pool.triangles)
    return LINES.filter(
        (line) => !line.edge && line.triangles.every((triangle) => inside.has(triangle))
    )
        .map((line) => {
            const [a, b] = lineEndsOnPlane(line.index).map((point) => view.project(point))
            return `M${round(a.x)} ${round(a.y)}L${round(b.x)} ${round(b.y)}`
        })
        .join('')
}

function round(value: number): number {
    return Math.round(value * 100) / 100
}
