// Looney Pyramids standing on the city, drawn as the translucent plastic they are: the far faces
// showing through the near ones, the thick edges deeper in colour, the size's teardrop pips
// pressed in near the foot of each face, as the card-territory games draw them. Only the /looks
// page draws them; the game shows the saved bitmaps.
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

// Looney Pyramids measure in half millimetres, a Large's base 50.8 of them: lots per half
// millimetre, which the pips are sized in, and board units per half millimetre, which the strokes
// are.
const UNIT = PYRAMID_BASE[PyramidSize.Large] / 50.8
const STROKE = CELL * UNIT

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

// A face lit by how squarely it meets the light, from the plastic's deep tone up to its lit one.
function faceRgb(color: PyramidColor, normal: Vec3): Rgb {
    const plastic = PLASTIC[color]
    const light = Math.max(0, dot(normal, LIGHT))
    return light > 0.55
        ? mix(plastic.body, plastic.lit, (light - 0.55) / 0.45)
        : mix(plastic.deep, plastic.body, light / 0.55)
}

function faceColor(color: PyramidColor, normal: Vec3): string {
    return css(faceRgb(color, normal))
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

// SVG's matrix(a b c d 0 0): local x to (a, b), local y to (c, d).
type Linear = { a: number; b: number; c: number; d: number }
type PipWalls = { lit: string; shadow: string; floor: string }

// A teardrop pressed into a face: its round end's centre on screen, the mapping of a unit
// teardrop onto the screen, the way towards the light in the teardrop's own terms, the plastic of
// its walls, and how steeply its face is seen (`steepnessOf`).
type Pip = { at: Point; axes: Linear; lightward: Point; walls: PipWalls; steepness: number }

export type PyramidDrawing = {
    faces: Face[]
    inner: Face[]
    rim: Point[][]
    edges: { from: Point; to: Point; facing: boolean }[]
    pips: Pip[]
    outline: Point[]
}

function between(from: number, to: number, share: number): number {
    return from + (to - from) * share
}

// The plastic of a pip's hollow: its far wall turned towards the light, its near wall away, and
// its floor the face's colour, deeper. As the style's `dark` says, the near wall and the floor are
// darker than the plastic itself, or they would fade into a bright face, the wall by more so that
// the hollow keeps its depth. Its `glint` lights the far wall even on a face turned from the light.
function hollowWalls(
    color: PyramidColor,
    normal: Vec3,
    steepness: number,
    style: PipStyle
): PipWalls {
    const plastic = PLASTIC[color]
    const inFace = sub(LIGHT, scale(normal, dot(LIGHT, normal)))
    const lightward = normalize(inFace)
    const turned = (sign: number) =>
        add(scale(normal, Math.cos(WALL_TILT)), scale(lightward, sign * Math.sin(WALL_TILT)))
    const dark = between(style.dark, STEEP_DARK, steepness)
    const darkened = (tone: Rgb, blackness: number) =>
        mix(tone, mix(plastic.deep, [0, 0, 0], blackness), dark)
    const farWall = mix(faceRgb(color, turned(1)), plastic.body, STEEP_LIT_DULLED * steepness)
    const unlit = Math.min(1, Math.max(0, -dot(normal, LIGHT)) / 0.4)
    return {
        lit: css(mix(farWall, plastic.lit, UNLIT_LIGHTENED * style.glint * unlit)),
        shadow: css(darkened(faceRgb(color, turned(-1)), WALL_BLACKNESS)),
        floor: css(
            darkened(mix(faceRgb(color, normal), plastic.deep, FLOOR_DEPTH), FLOOR_BLACKNESS)
        )
    }
}

const WALL_TILT = (55 * Math.PI) / 180
const FLOOR_DEPTH = 0.4
const WALL_BLACKNESS = 0.45
const FLOOR_BLACKNESS = 0.315
const STEEP_DARK = 0.6
const STEEP_LIT_DULLED = 0.25
const UNLIT_LIGHTENED = 0.45

// Faces turned further from the viewer than this show no pips, unless no face is turned nearer:
// a square-on tower's sides, seen within about fifteen degrees of edge on, would only smear them
// down its edges. From above every face is turned the same, and all show theirs.
const PIP_LEAST_FACING = 0.3

// One size on every pyramid, as in Looney Labs' drawings: the round end's radius, the gap between
// neighbours, and how far the round end sits above the base, in half millimetres. A Small's one
// pip is centred; a longer row starts by the left corner, `start` along the base to its first pip,
// and leaves the right of the face empty.
type PipRow = { radius: number; gap: number; lift: number; start: number }

// The row with its pips `larger` times that size. Larger ones stand closer together and to the
// base, and further along it, to stay as clear of the edge between two faces.
function pipRow(larger: number, steepness: number): PipRow {
    const more = larger - 1
    return {
        radius: 4 * larger,
        gap: 0.8 - 1.5 * more,
        lift: between(3.5 - 5.5 * more, 2.4, steepness),
        start: between(9.8 + 6 * more, 11.8, steepness)
    }
}

// How a pyramid's pips are drawn, to show as clearly whichever way it is seen: how many times the
// usual size, how dark the hollow is (from 0, the plastic's own deep tone, to 1), and how far the
// glint is moved to sit full round the round end (0 to 1).
type PipStyle = { larger: number; dark: number; glint: number }
const STANDING_FRONT: PipStyle = { larger: 1, dark: 0, glint: 0 }
const STANDING_SIDE: PipStyle = { larger: 1, dark: 0.5, glint: 1 }
const STANDING_FROM_ABOVE: PipStyle = { larger: 1.05, dark: 0.75, glint: 1 }

// A face turned to the viewer by more than FRONT_FACING, the cosine of the angle between, is a
// pyramid's front, by less than SIDE_FACING its side.
const FRONT_FACING = 0.72
const SIDE_FACING = 0.58

function pipStyleOf(view: BoardView, facing: number): PipStyle {
    if (view.flat) return STANDING_FROM_ABOVE
    const side = Math.min(1, Math.max(0, (FRONT_FACING - facing) / (FRONT_FACING - SIDE_FACING)))
    return {
        larger: between(STANDING_FRONT.larger, STANDING_SIDE.larger, side),
        dark: between(STANDING_FRONT.dark, STANDING_SIDE.dark, side),
        glint: between(STANDING_FRONT.glint, STANDING_SIDE.glint, side)
    }
}

// A face seen steeply squashes its teardrops flat, which no longer read as teardrops: each is
// drawn out up its face to at least this share of its width. Less from straight above, where every
// face is that steep and longer ones crowd a Small.
const PIP_LEAST_TALL = 0.75
const PIP_LEAST_TALL_FROM_ABOVE = 0.5

// The unit teardrop: a round end of radius 1 about the origin, its point TEARDROP_TIP up local y.
const TEARDROP_TIP = 2.4
const TANGENT_X = Math.sqrt(TEARDROP_TIP * TEARDROP_TIP - 1) / TEARDROP_TIP
const TANGENT_Y = 1 / TEARDROP_TIP

function teardrop(context: CanvasRenderingContext2D) {
    context.beginPath()
    context.moveTo(0, TEARDROP_TIP)
    context.lineTo(TANGENT_X, TANGENT_Y)
    context.arc(0, 0, 1, Math.atan2(TANGENT_Y, TANGENT_X), Math.atan2(TANGENT_Y, -TANGENT_X), true)
    context.closePath()
}

// Towards the light on screen, which falls from the upper left.
const TOWARD_LIGHT: Point = { x: -0.6, y: -0.8 }

// 1 on a face seen as steeply as the top of a pyramid lying pointing away, 0 on the rest, from the
// face's along and up directions on screen.
function steepnessOf(view: BoardView, along: Point, up: Point): number {
    const tall = Math.hypot(up.x, up.y) / Math.hypot(along.x, along.y)
    return view.flat ? 0 : Math.min(1, Math.max(0, (0.65 - tall) / 0.1))
}

// How many times longer than the face's own foreshortening a teardrop is drawn up the face. Never
// wider, so it never meets its neighbours.
function stretchUp(view: BoardView, along: Point, up: Point): number {
    const least = view.flat ? PIP_LEAST_TALL_FROM_ABOVE : PIP_LEAST_TALL
    return Math.max(1, (least * Math.hypot(along.x, along.y)) / Math.hypot(up.x, up.y))
}

function lightwardOf({ a, b, c, d }: Linear): Point {
    const det = a * d - b * c
    const x = (d * TOWARD_LIGHT.x - c * TOWARD_LIGHT.y) / det
    const y = (-b * TOWARD_LIGHT.x + a * TOWARD_LIGHT.y) / det
    const length = Math.hypot(x, y)
    return { x: x / length, y: y / length }
}

// Teardrops whose round ends lie towards the light have the glint slide thinly round one side. The
// light is taken as falling on them from the point, as it does on the near side of a standing
// pyramid, for as thick a glint about the round end.
const FROM_POINT = { across: 0.42, up: 0.91 }

function litFromPoint(light: Point, share: number): Point {
    const across = Math.min(FROM_POINT.across, Math.max(-FROM_POINT.across, light.x))
    const x = between(light.x, across, share)
    const y = between(light.y, FROM_POINT.up, share)
    const length = Math.hypot(x, y)
    return { x: x / length, y: y / length }
}

// The pip count of each size, in a row just above the base of the face, pointing up it.
function pipsOn(
    view: BoardView,
    size: PyramidSize,
    from: Vec3,
    to: Vec3,
    apex: Vec3,
    style: PipStyle,
    wallsAt: (steepness: number) => PipWalls
): Pip[] {
    const length = Math.hypot(...sub(to, from))
    const along = normalize(sub(to, from))
    const up = normalize(sub(apex, scale(add(from, to), 0.5)))
    const start = view.local(from)
    const onScreen = (offset: Vec3): Point => {
        const end = view.local(add(from, offset))
        return { x: end.x - start.x, y: end.y - start.y }
    }
    const alongOnScreen = onScreen(along)
    const upOnScreen = onScreen(up)
    const stretch = stretchUp(view, alongOnScreen, upOnScreen)
    const steepness = steepnessOf(view, alongOnScreen, upOnScreen)
    const row = pipRow(style.larger, steepness)
    const radius = row.radius * UNIT
    const spacing = (row.radius * 2 + row.gap) * UNIT
    const height = row.lift * UNIT + radius * stretch
    const first = size === PyramidSize.Small ? length / 2 : row.start * UNIT
    const axes: Linear = {
        a: alongOnScreen.x * radius,
        b: alongOnScreen.y * radius,
        c: upOnScreen.x * radius * stretch,
        d: upOnScreen.y * radius * stretch
    }
    const lightward = litFromPoint(lightwardOf(axes), style.glint * (1 - steepness))
    const walls = wallsAt(steepness)
    return Array.from({ length: size }, (_, index) => ({
        at: view.local(add(add(from, scale(along, first + index * spacing)), scale(up, height))),
        axes,
        lightward,
        walls,
        steepness
    }))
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
            return facing > 0 && (facing >= PIP_LEAST_FACING || facing > most - 1e-9)
        })
        .flatMap(({ from, to, normal }) => {
            const style = pipStyleOf(view, dot(normal, toViewer))
            return pipsOn(view, size, from, to, apex, style, (steepness) =>
                hollowWalls(color, normal, steepness, style)
            )
        })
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
        // The far ones no wider than the outline, whose corners their round ends would show past.
        context.lineWidth = (edge.facing ? 1.1 : OUTLINE_WIDTH) * STROKE
        context.stroke()
    }
    polygon(context, drawing.outline)
    context.globalAlpha = 0.95
    context.strokeStyle = deep
    context.lineWidth = OUTLINE_WIDTH * STROKE
    context.lineJoin = 'round'
    context.stroke()
    for (const pip of drawing.pips) paintPip(context, pip, body, pale)
    context.globalAlpha = 1
}

const OUTLINE_WIDTH = 1.5

// A teardrop within the pip's hollow: its round end's radius, how far that sits up towards the
// point and towards the light, and where its point is. One whose point falls short of the
// hollow's leaves a thin band of the hollow showing up both its sides.
type Inset = { radius: number; up: number; lightward: number; tip: number }

const GLINT: Inset = { radius: 0.9, up: 0.23, lightward: -0.09, tip: 2.4 }
const NEAR_WALL: Inset = { radius: 0.77, up: 0.29, lightward: 0.09, tip: 2.08 }
const FLOOR: Inset = { radius: 0.63, up: 0.63, lightward: -0.055, tip: 2.06 }
// Higher on a face seen steeply, for a thicker light at the round end.
const STEEP_NEAR_WALL: Inset = { radius: 0.77, up: 0.4, lightward: 0.11, tip: 2.1 }
const STEEP_FLOOR: Inset = { radius: 0.62, up: 0.68, lightward: 0, tip: 2.07 }

function insetPartway(from: Inset, to: Inset, share: number): Inset {
    return {
        radius: between(from.radius, to.radius, share),
        up: between(from.up, to.up, share),
        lightward: between(from.lightward, to.lightward, share),
        tip: between(from.tip, to.tip, share)
    }
}

// The cut's edge, then the hollow inside it, shrunk about the teardrop's middle: its far wall lit,
// with a glint thick at the round end and a thin line up both sides to the point, its near wall
// in shadow, and its floor.
function paintPip(context: CanvasRenderingContext2D, pip: Pip, body: string, pale: string) {
    const drop = (style: string, opacity: number, inset: Inset | 'hollow' | 'edge') => {
        context.save()
        context.translate(pip.at.x, pip.at.y)
        const { a, b, c, d } = pip.axes
        context.transform(a, b, c, d, 0, 0)
        if (inset !== 'edge') {
            context.translate(0, 0.056)
            context.scale(0.86, 0.86)
        }
        if (typeof inset === 'object') {
            const x = pip.lightward.x * inset.lightward
            const y = inset.up + pip.lightward.y * inset.lightward
            context.translate(x, y)
            context.transform(
                inset.radius,
                0,
                -x / TEARDROP_TIP,
                (inset.tip - y) / TEARDROP_TIP,
                0,
                0
            )
        }
        teardrop(context)
        context.restore()
        context.globalAlpha = opacity
        context.fillStyle = style
        context.fill()
    }
    drop(body, 0.9, 'edge')
    drop(pip.walls.lit, 1, 'hollow')
    drop(pale, 0.8, GLINT)
    drop(pip.walls.shadow, 1, insetPartway(NEAR_WALL, STEEP_NEAR_WALL, pip.steepness))
    drop(pip.walls.floor, 0.85, insetPartway(FLOOR, STEEP_FLOOR, pip.steepness))
}

// The shadow the pyramid casts along the light onto the tiles.
export function pyramidShadow(view: BoardView, size: PyramidSize, lift: number): Point[] {
    const { base, apex } = pyramidSolid(size, lift)
    const cast = [...base, apex].map(([x, y, z]) =>
        view.local([x - (LIGHT[0] / LIGHT[2]) * z, y - (LIGHT[1] / LIGHT[2]) * z, 0])
    )
    return hull(cast)
}
