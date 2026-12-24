// Looney Pyramids standing on the city, drawn as the translucent plastic they are: the far faces
// showing through the near ones, the thick edges deeper in colour, the size's pips moulded near
// the foot of each face. Only the /looks page draws them; the game shows the saved bitmaps.
import type { Point } from '@tabletop/common'
import { CELL, type BoardView, type Vec3 } from '../view.js'
import {
    PYRAMID_BASE,
    PYRAMID_HEIGHT,
    pyramidSolid,
    PyramidSize,
    WALL_SHARE,
    type PyramidSolid
} from '../geometry.js'
import { LIGHT } from './light.js'
import { hull } from '../hull.js'

export type PyramidColor = 'red' | 'blue' | 'green' | 'white' | 'black'

type Rgb = readonly [number, number, number]
type Solid = PyramidSolid

// The colour light takes through the plastic, its deep tone where the plastic is thick, and how
// light its lit faces get.
const PLASTIC: Record<PyramidColor, { body: Rgb; deep: Rgb; lit: Rgb }> = {
    red: { body: [232, 34, 30], deep: [138, 8, 16], lit: [255, 128, 104] },
    green: { body: [30, 176, 62], deep: [6, 98, 34], lit: [128, 232, 130] },
    blue: { body: [52, 56, 214], deep: [22, 16, 128], lit: [128, 140, 255] },
    white: { body: [226, 228, 234], deep: [138, 142, 156], lit: [255, 255, 255] },
    black: { body: [58, 56, 66], deep: [10, 10, 14], lit: [150, 150, 168] }
}

// Board units per pyramid unit of Gnostica's drawing, which its strokes were tuned in.
const STROKE = (CELL * PYRAMID_BASE[PyramidSize.Large]) / 50.8

function add(a: Vec3, b: Vec3): Vec3 {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

function sub(a: Vec3, b: Vec3): Vec3 {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function scale(a: Vec3, factor: number): Vec3 {
    return [a[0] * factor, a[1] * factor, a[2] * factor]
}

function dot(a: Vec3, b: Vec3): number {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function cross(a: Vec3, b: Vec3): Vec3 {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function normalize(a: Vec3): Vec3 {
    return scale(a, 1 / Math.hypot(a[0], a[1], a[2]))
}

function mix(a: Rgb, b: Rgb, amount: number): Rgb {
    const blend = (from: number, to: number) => from + (to - from) * amount
    return [blend(a[0], b[0]), blend(a[1], b[1]), blend(a[2], b[2])]
}

function css([r, g, b]: Rgb): string {
    return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`
}

function faceColor(color: PyramidColor, normal: Vec3): string {
    const plastic = PLASTIC[color]
    const light = Math.max(0, dot(normal, LIGHT))
    return light > 0.55
        ? css(mix(plastic.body, plastic.lit, (light - 0.55) / 0.45))
        : css(mix(plastic.deep, plastic.body, light / 0.55))
}

export function plasticColor(color: PyramidColor, tone: 'body' | 'deep' | 'lit' | 'pale'): string {
    const plastic = PLASTIC[color]
    return css(tone === 'pale' ? mix(plastic.lit, [255, 255, 255], 0.6) : plastic[tone])
}

// The hollow, the solid shrunk about its insphere's centre so the walls are equally thick.
function hollowOf(size: PyramidSize, { base, apex }: Solid): Solid {
    const half = PYRAMID_BASE[size] / 2
    const height = PYRAMID_HEIGHT[size]
    const slant = Math.hypot(height, half)
    const volume = (4 * half * half * height) / 3
    const surface = 4 * half * half + 4 * half * slant
    const inradius = (3 * volume) / surface
    const shrink = 1 - (PYRAMID_BASE[size] * WALL_SHARE) / inradius
    const middle = scale(add(add(base[0], base[1]), add(base[2], base[3])), 0.25)
    const centre = add(middle, scale(sub(apex, middle), inradius / height))
    const toward = (corner: Vec3) => add(centre, scale(sub(corner, centre), shrink))
    return {
        base: [toward(base[0]), toward(base[1]), toward(base[2]), toward(base[3])],
        apex: toward(apex)
    }
}

type Face = { points: Point[]; fill: string; facing: boolean }
type Pip = { at: Point; angle: number; major: number; minor: number }

export type PyramidDrawing = {
    faces: Face[]
    inner: Face[]
    rim: Point[][]
    edges: { from: Point; to: Point; facing: boolean }[]
    pips: Pip[]
    outline: Point[]
}

const PIP_LEAST_ROUNDNESS = 0.6
const PIP_LEAST_FACING = 0.3

// A unit circle mapped by the columns (ax, ay) and (bx, by), as an ellipse no flatter than
// PIP_LEAST_ROUNDNESS: a face seen slantwise squashes its dots to dashes, which no longer read
// as dots.
function roundedDot(ax: number, ay: number, bx: number, by: number, at: Point): Pip {
    const e = (ax + by) / 2
    const f = (ax - by) / 2
    const g = (ay + bx) / 2
    const h = (ay - bx) / 2
    const q = Math.hypot(e, h)
    const r = Math.hypot(f, g)
    const major = q + r
    const minor = Math.max(Math.abs(q - r), major * PIP_LEAST_ROUNDNESS)
    return { at, angle: (Math.atan2(g, f) + Math.atan2(h, e)) / 2, major, minor }
}

function pipsOn(view: BoardView, size: PyramidSize, from: Vec3, to: Vec3, apex: Vec3): Pip[] {
    const length = Math.hypot(...sub(to, from))
    const along = normalize(sub(to, from))
    const middle = scale(add(from, to), 0.5)
    const up = normalize(sub(apex, middle))
    const normal = cross(along, up)
    const base = PYRAMID_BASE[size]
    const radius = base * 0.072
    const spacing = base * 0.185
    const first = length * 0.76 - spacing * (size - 1)
    return Array.from({ length: size }, (_, index) => {
        const centre = add(
            add(add(from, scale(along, first + index * spacing)), scale(up, base * 0.22)),
            scale(normal, 0.004)
        )
        const c = view.local(centre)
        const a = view.local(add(centre, scale(along, radius)))
        const b = view.local(add(centre, scale(up, radius)))
        return roundedDot(a.x - c.x, a.y - c.y, b.x - c.x, b.y - c.y, c)
    })
}

export function drawPyramid(
    view: BoardView,
    color: PyramidColor,
    size: PyramidSize,
    lift: number
): PyramidDrawing {
    const outer = pyramidSolid(size, lift)
    const { base, apex } = outer
    const hollow = hollowOf(size, outer)
    const centre = scale(add(add(base[0], base[1]), add(base[2], base[3])), 0.25)
    const project = (point: Vec3) => view.local(point)
    const sides = base.map((from, index) => {
        const to = base[(index + 1) % base.length]
        let normal = normalize(cross(sub(to, from), sub(apex, from)))
        if (dot(normal, sub(from, centre)) < 0) normal = scale(normal, -1)
        return { from, to, normal, facing: dot(normal, view.toViewer) > 0 }
    })
    const faces = sides
        .map((side) => ({
            points: [side.from, side.to, apex].map(project),
            // A face seen from inside shows its inner side, lit from the other way.
            fill: faceColor(color, side.facing ? side.normal : scale(side.normal, -1)),
            facing: side.facing
        }))
        .toSorted((a, b) => Number(a.facing) - Number(b.facing))
    const edges = [
        ...sides.map((side, index) => ({
            from: project(side.from),
            to: project(apex),
            facing: side.facing || (sides.at(index - 1)?.facing ?? false)
        })),
        ...sides.map((side) => ({
            from: project(side.from),
            to: project(side.to),
            facing: side.facing
        }))
    ].toSorted((a, b) => Number(a.facing) - Number(b.facing))
    const toViewer = normalize(view.toViewer)
    const facingBy = sides.map((side) => dot(side.normal, toViewer))
    const most = Math.max(...facingBy)
    const pips = sides
        .filter((_, index) => {
            const facing = facingBy[index]
            return facing > 0 && (facing >= PIP_LEAST_FACING || facing === most)
        })
        .flatMap((side) => pipsOn(view, size, side.from, side.to, apex))
    const inner = hollow.base.map((from, index) => {
        const to = hollow.base[(index + 1) % hollow.base.length]
        const side = sides[index]
        return {
            points: [from, to, hollow.apex].map(project),
            fill: faceColor(color, scale(side.normal, -1)),
            facing: side.facing
        }
    })
    return {
        faces,
        inner,
        rim: [base.map(project), hollow.base.map(project)],
        edges,
        pips,
        outline: hull([...base, apex].map(project))
    }
}

// Towards the light on screen, which falls from the upper left.
const TOWARD_LIGHT = { x: -0.6, y: -0.8 }

function polygon(context: CanvasRenderingContext2D, points: readonly Point[]) {
    context.beginPath()
    points.forEach((point, index) =>
        index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y)
    )
    context.closePath()
}

// Paints the drawing onto a canvas already scaled to board units: the far walls first, their
// hollow in front of them, the rim round the open base, the near walls, the edges, the outline,
// and the pips pressed into the near faces.
export function paintPyramid(
    context: CanvasRenderingContext2D,
    drawing: PyramidDrawing,
    color: PyramidColor
) {
    const deep = plasticColor(color, 'deep')
    const lit = plasticColor(color, 'lit')
    const pale = plasticColor(color, 'pale')
    const body = plasticColor(color, 'body')
    const fill = (points: readonly Point[], style: string, opacity: number) => {
        polygon(context, points)
        context.globalAlpha = opacity
        context.fillStyle = style
        context.fill()
    }
    for (const face of drawing.faces.filter((side) => !side.facing)) {
        fill(face.points, face.fill, 0.72)
    }
    for (const face of drawing.inner) fill(face.points, face.fill, face.facing ? 0.3 : 0.42)
    context.beginPath()
    for (const loop of drawing.rim) {
        loop.forEach((point, index) =>
            index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y)
        )
        context.closePath()
    }
    context.globalAlpha = 0.75
    context.fillStyle = deep
    context.fill('evenodd')
    for (const face of drawing.faces.filter((side) => side.facing)) {
        fill(face.points, face.fill, 0.5)
    }
    context.lineCap = 'round'
    for (const edge of drawing.edges) {
        context.beginPath()
        context.moveTo(edge.from.x, edge.from.y)
        context.lineTo(edge.to.x, edge.to.y)
        context.globalAlpha = edge.facing ? 0.75 : 0.5
        context.strokeStyle = edge.facing ? lit : deep
        context.lineWidth = (edge.facing ? 1.1 : 2.4) * STROKE
        context.stroke()
    }
    polygon(context, drawing.outline)
    context.globalAlpha = 0.95
    context.strokeStyle = deep
    context.lineWidth = 1.5 * STROKE
    context.lineJoin = 'round'
    context.stroke()
    for (const pip of drawing.pips) {
        context.save()
        context.translate(pip.at.x, pip.at.y)
        context.rotate(pip.angle)
        context.scale(pip.major, pip.minor)
        context.beginPath()
        context.arc(0, 0, 1, 0, 2 * Math.PI)
        context.restore()
        context.globalAlpha = 0.9
        context.fillStyle = body
        context.fill()
        const dotAt = (shift: number, style: string, opacity: number) => {
            context.beginPath()
            context.arc(
                pip.at.x + TOWARD_LIGHT.x * pip.major * shift,
                pip.at.y + TOWARD_LIGHT.y * pip.major * shift,
                pip.major * 0.72,
                0,
                2 * Math.PI
            )
            context.globalAlpha = opacity
            context.fillStyle = style
            context.fill()
        }
        dotAt(-0.3, pale, 0.95)
        dotAt(0.22, deep, 1)
    }
    context.globalAlpha = 1
}

// The shadow the pyramid casts along the light onto the tiles.
export function pyramidShadow(view: BoardView, size: PyramidSize, lift: number): Point[] {
    const { base, apex } = pyramidSolid(size, lift)
    const cast = [...base, apex].map(([x, y, z]) =>
        view.local([x - (LIGHT[0] / LIGHT[2]) * z, y - (LIGHT[1] / LIGHT[2]) * z, 0])
    )
    return hull(cast)
}
