import { SEGMENTS } from '@tabletop/gnostica'
import type { BoardView, Vec3 } from './view.js'

// The Star Wheel's twelve-sided die: a dodecahedron with a sign on each face, opposite faces
// adding to thirteen as on a real die, seen as the board is (from the near side, or from
// above). Rotations are 3×3 matrices in the table's space: x to the right, y away from the
// viewer, z up.
export type Rotation = readonly [Vec3, Vec3, Vec3]

const PHI = (1 + Math.sqrt(5)) / 2

function add(a: Vec3, b: Vec3): Vec3 {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
function scale(a: Vec3, by: number): Vec3 {
    return [a[0] * by, a[1] * by, a[2] * by]
}
function dot(a: Vec3, b: Vec3): number {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
function cross(a: Vec3, b: Vec3): Vec3 {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
function normal(a: Vec3): Vec3 {
    return scale(a, 1 / Math.sqrt(dot(a, a)))
}
function apply(rotation: Rotation, v: Vec3): Vec3 {
    return [dot(rotation[0], v), dot(rotation[1], v), dot(rotation[2], v)]
}
export function compose(a: Rotation, b: Rotation): Rotation {
    const columns: Vec3[] = [0, 1, 2].map(
        (column) => [b[0][column], b[1][column], b[2][column]] as Vec3
    )
    return [0, 1, 2].map((row) =>
        columns.map((column) => dot(a[row], column))
    ) as unknown as Rotation
}

// Turning by an angle (radians) about an axis, in the die's own frame.
export function turning(axis: Vec3, angle: number): Rotation {
    const [x, y, z] = normal(axis)
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const t = 1 - c
    return [
        [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
        [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
        [t * x * z - s * y, t * y * z + s * x, t * z * z + c]
    ]
}

const VERTICES: Vec3[] = [
    ...[-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z] as Vec3))),
    ...[-1, 1].flatMap((a) =>
        [-1, 1].flatMap((b) => [
            [0, a / PHI, b * PHI] as Vec3,
            [a / PHI, b * PHI, 0] as Vec3,
            [a * PHI, 0, b / PHI] as Vec3
        ])
    )
]

type Face = {
    sign: number
    corners: Vec3[]
    centre: Vec3
    normal: Vec3
    // The way a glyph's top points across the face, and its right.
    up: Vec3
    right: Vec3
}

// Each face's normal is one of the icosahedron's vertices; its corners are the five vertices
// nearest that direction, in order round it.
const NORMALS: Vec3[] = [-1, 1].flatMap((a) =>
    [-1, 1].flatMap((b) => [
        normal([0, a * PHI, b]),
        normal([a * PHI, b, 0]),
        normal([a, 0, b * PHI])
    ])
)
// Signs 1 to 6 on the faces leaning one way, their opposites 12 to 7.
const leading = (v: Vec3) => v.find((value) => Math.abs(value) > 1e-9) ?? 0
const FORWARD = NORMALS.filter((v) => leading(v) > 0)
const FACES: Face[] = [
    ...FORWARD.map((v, index) => ({ v, sign: index + 1 })),
    ...FORWARD.map((v, index) => ({ v: scale(v, -1), sign: SEGMENTS - index }))
].map(({ v, sign }) => {
    const near = VERTICES.toSorted((a, b) => dot(b, v) - dot(a, v)).slice(0, 5)
    const centre = scale(
        near.reduce((sum, corner) => add(sum, corner), [0, 0, 0] as Vec3),
        1 / 5
    )
    const first = normal(add(near[0] ?? centre, scale(centre, -1)))
    const side = cross(v, first)
    const angle = (corner: Vec3) => {
        const offset = add(corner, scale(centre, -1))
        return Math.atan2(dot(offset, side), dot(offset, first))
    }
    const corners = near.toSorted((a, b) => angle(a) - angle(b))
    return { sign, corners, centre, normal: v, up: first, right: cross(first, v) }
})

const CIRCUMRADIUS = Math.sqrt(3)
const FACE_RADIUS = Math.sqrt(
    dot(
        add(FACES[0]?.corners[0] ?? [0, 0, 0], scale(FACES[0]?.centre ?? [0, 0, 0], -1)),
        add(FACES[0]?.corners[0] ?? [0, 0, 0], scale(FACES[0]?.centre ?? [0, 0, 0], -1))
    )
)
// The die stands on a face, its centre this high above the table, in units of its circumradius.
export const RESTING_HEIGHT =
    dot(FACES[0]?.centre ?? [0, 0, 1], FACES[0]?.normal ?? [0, 0, 1]) / CIRCUMRADIUS

// The die lying with a sign's face up, the glyph's top pointing away from the viewer, turned
// by a little yaw so it lies as a die thrown would.
export function restingOn(sign: number, yaw = 0): Rotation {
    const face = FACES.find((each) => each.sign === sign) ?? FACES[0]
    if (!face) throw Error('No die faces')
    const lie: Rotation = [face.right, face.up, face.normal]
    return compose(turning([0, 0, 1], yaw), lie)
}

// Light from the upper left, over the viewer's shoulder.
const LIGHT = normal([-0.55, 0.3, 0.8])

export type DrawnFace = {
    sign: number
    points: string
    // How lit the face is, from 0 to 1.
    light: number
    // An SVG matrix that lays a glyph drawn in a 20-unit box onto the face, or none when the
    // face is too steep to read.
    glyph: string | undefined
}

// The die's faces facing the viewer, as drawn at a radius (the circumradius on screen)
// centred on the origin. Visible faces of a convex solid never overlap, so their order is free.
export function drawDie(rotation: Rotation, view: BoardView, radius: number): DrawnFace[] {
    const unit = radius / CIRCUMRADIUS
    const toScreen = (v: Vec3) => {
        const [x, y, z] = apply(rotation, v)
        return { x: x * unit, y: -(y * view.tilt + z * view.rise) * unit }
    }
    const drawn: DrawnFace[] = []
    for (const face of FACES) {
        const facing = apply(rotation, face.normal)
        const toward = dot(facing, view.toViewer)
        if (toward <= 1e-6) continue
        const points = face.corners
            .map((corner) => {
                const { x, y } = toScreen(corner)
                return `${x.toFixed(2)},${y.toFixed(2)}`
            })
            .join(' ')
        const light = 0.32 + 0.68 * Math.max(0, dot(facing, LIGHT))
        let glyph: string | undefined
        if (toward > 0.3) {
            const size = (FACE_RADIUS * 0.84) / 20
            const origin = toScreen(face.centre)
            const across = toScreen(add(face.centre, scale(face.right, size)))
            const down = toScreen(add(face.centre, scale(face.up, -size)))
            const m = [
                across.x - origin.x,
                across.y - origin.y,
                down.x - origin.x,
                down.y - origin.y,
                origin.x,
                origin.y
            ]
            glyph = `matrix(${m.map((value) => value.toFixed(3)).join(' ')})`
        }
        drawn.push({ sign: face.sign, points, light, glyph })
    }
    return drawn
}
