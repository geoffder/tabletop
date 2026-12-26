// Every look the game shows, drawn by the /looks page for scripts/render-looks.mjs to save.
import { GUILDS, TOWER_GUILDS } from '@tabletop/alien-city'
import { FLAT_VIEW, TILTED_VIEW, type BoardView, type Box } from '../view.js'
import { CAP_SEAT, PyramidSize } from '../geometry.js'
import {
    capLook,
    capShadowLook,
    rimLook,
    DOME_COLORS,
    domeLook,
    EMBLEM_SETS,
    emblemLook,
    coverLook,
    frameLook,
    shadowLook,
    tileLook,
    towerLook,
    towerShadowLook,
    FACE_LOOK,
    TABLE_LOOK
} from '../looks.js'
import type { Raster } from './noise.js'
import { drawPyramid, paintPyramid, pyramidShadow, type PyramidColor } from './pyramid.js'
import { domeRaster, type DomeGround } from './glass.js'
import {
    emblemRaster,
    faceRaster,
    slateRaster,
    frameRaster,
    coverRaster,
    shadowRaster,
    tileRaster
} from './city.js'
import { FRAME_PIXELS, PIECE_PIXELS, TILE_PIXELS } from './light.js'
import { rimRaster } from './rim.js'
import type { Point } from '@tabletop/common'

export type Look = { name: string; raster: Raster }

const VIEWS: readonly BoardView[] = [TILTED_VIEW, FLAT_VIEW]
const SUPERSAMPLE = 4

// A drawing painted on a canvas `SUPERSAMPLE` times finer, then halved down to size, which blends
// its edges as finely as the drawing is made.
function canvasRaster(
    box: Box,
    pixels: number,
    paint: (context: CanvasRenderingContext2D) => void
): Raster {
    const width = Math.ceil(box.width * pixels)
    const height = Math.ceil(box.height * pixels)
    let canvas = document.createElement('canvas')
    canvas.width = width * SUPERSAMPLE
    canvas.height = height * SUPERSAMPLE
    const context = canvas.getContext('2d')
    if (context === null) throw Error('No canvas')
    context.scale(pixels * SUPERSAMPLE, pixels * SUPERSAMPLE)
    context.translate(-box.x, -box.y)
    paint(context)
    for (let factor = SUPERSAMPLE / 2; factor >= 1; factor /= 2) {
        const smaller = document.createElement('canvas')
        smaller.width = width * factor
        smaller.height = height * factor
        const next = smaller.getContext('2d')
        if (next === null) throw Error('No canvas')
        next.imageSmoothingQuality = 'high'
        next.drawImage(canvas, 0, 0, smaller.width, smaller.height)
        canvas = smaller
    }
    const final = canvas.getContext('2d')
    if (final === null) throw Error('No canvas')
    const data = final.getImageData(0, 0, width, height).data
    return {
        width,
        height,
        rgba: new Uint8ClampedArray(data),
        anchorX: -box.x * pixels,
        anchorY: -box.y * pixels
    }
}

function boxAround(points: readonly Point[], pad: number): Box {
    const xs = points.map((point) => point.x)
    const ys = points.map((point) => point.y)
    const x = Math.min(...xs) - pad
    const y = Math.min(...ys) - pad
    return { x, y, width: Math.max(...xs) + pad - x, height: Math.max(...ys) + pad - y }
}

function pyramidRaster(view: BoardView, color: PyramidColor, size: PyramidSize, lift: number) {
    const drawing = drawPyramid(view, color, size, lift)
    return canvasRaster(boxAround(drawing.outline, 2), PIECE_PIXELS, (context) =>
        paintPyramid(context, drawing, color)
    )
}

const SHADOW_BLUR = 1.6
const SHADOW_OPACITY = 0.34

function shadowRasterOf(shapes: Point[][], box: Box): Raster {
    return canvasRaster(box, PIECE_PIXELS, (context) => {
        context.filter = `blur(${SHADOW_BLUR * PIECE_PIXELS * SUPERSAMPLE}px)`
        context.fillStyle = 'rgb(12 10 24)'
        context.beginPath()
        for (const shape of shapes) {
            shape.forEach((point, index) =>
                index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y)
            )
            context.closePath()
        }
        context.fill('nonzero')
    })
}

function faded(raster: Raster, opacity: number): Raster {
    const rgba = new Uint8ClampedArray(raster.rgba)
    for (let at = 3; at < rgba.length; at += 4) rgba[at] = Math.round(rgba[at] * opacity)
    return { ...raster, rgba }
}

// The tower's shadow, and the part of a capped tower's that the cap adds: laid over the tower's,
// the two darken the table as the capped tower's whole shadow does, without a darker overlap.
function shadowLooks(view: BoardView): { tower: Raster; cap: Raster } {
    const tower = pyramidShadow(view, PyramidSize.Large, 0)
    const cap = pyramidShadow(view, PyramidSize.Small, CAP_SEAT)
    const box = boxAround([...tower, ...cap], SHADOW_BLUR * 3)
    const alone = faded(shadowRasterOf([tower], box), SHADOW_OPACITY)
    const both = faded(shadowRasterOf([tower, cap], box), SHADOW_OPACITY)
    const rgba = new Uint8ClampedArray(both.rgba)
    for (let at = 3; at < rgba.length; at += 4) {
        const t = alone.rgba[at] / 255
        const u = both.rgba[at] / 255
        rgba[at] = Math.round(Math.max(0, (u - t) / (1 - t)) * 255)
    }
    return { tower: alone, cap: { ...both, rgba } }
}

// A look, and, as the icons show it tilted, its light edge.
function* withRim(view: BoardView, name: string, raster: Raster): Generator<Look> {
    yield { name, raster }
    if (!view.flat) yield { name: rimLook(name), raster: rimRaster(raster) }
}

export function* pieceLooks(): Generator<Look> {
    for (const view of VIEWS) {
        for (const guild of TOWER_GUILDS) {
            yield* withRim(
                view,
                towerLook(guild, view),
                pyramidRaster(view, guild, PyramidSize.Large, 0)
            )
        }
        for (const side of ['white', 'black'] as const) {
            yield* withRim(
                view,
                capLook(side, view),
                pyramidRaster(view, side, PyramidSize.Small, CAP_SEAT)
            )
        }
        const shadows = shadowLooks(view)
        yield { name: towerShadowLook(view), raster: shadows.tower }
        yield { name: capShadowLook(view), raster: shadows.cap }
        for (const emblems of EMBLEM_SETS) {
            for (const guild of GUILDS) {
                yield {
                    name: emblemLook(emblems, guild, view),
                    raster: emblemRaster(view, emblems, guild, PIECE_PIXELS)
                }
                yield {
                    name: coverLook(emblems, guild, view),
                    raster: coverRaster(view, emblems, guild, PIECE_PIXELS)
                }
            }
        }
    }
}

// On each guild's paving for the board, and, seen tilted, on the panels' ceramic for the cards
// and the action panel.
export function* domeLooks(view: BoardView): Generator<Look> {
    const grounds: DomeGround[] = view.flat ? [...GUILDS] : [...GUILDS, 'panel']
    for (const color of DOME_COLORS) {
        for (const ground of grounds) {
            const name = domeLook(color, ground, view)
            const raster = domeRaster(view, color, ground, PIECE_PIXELS)
            if (ground === 'panel') yield* withRim(view, name, raster)
            else yield { name, raster }
        }
    }
}

export function* tileLooks(): Generator<Look> {
    for (const view of VIEWS) {
        for (const guild of GUILDS) {
            yield { name: tileLook(guild, view), raster: tileRaster(view, guild, TILE_PIXELS) }
        }
    }
}

export function* boardLooks(): Generator<Look> {
    for (const view of VIEWS) {
        yield { name: frameLook(view), raster: frameRaster(view, FRAME_PIXELS) }
        yield { name: shadowLook(view), raster: shadowRaster(view, FRAME_PIXELS) }
    }
    yield { name: FACE_LOOK, raster: faceRaster(TILTED_VIEW, FRAME_PIXELS) }
    yield { name: TABLE_LOOK, raster: slateRaster() }
}
