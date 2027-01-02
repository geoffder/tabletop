// Draws the walls and their towers: small stone models, lit from the upper left and seen from above
// and a little in front, as images in src/lib/images/walls. Run with `pnpm run render-walls` after
// changing them.
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

// Pixels to a unit of the map, a side of a space being 100 units, and rays to a pixel each way.
const SCALE = Number(process.env.SCALE ?? 4)
const RAYS = Number(process.env.RAYS ?? 3)
// How far up the picture a unit of height reaches.
const RISE = 0.5
// As in src/lib/board/wallImages.ts.
const MARGIN = 22
const SIDE = 100
const ROW = SIDE * Math.sin(Math.PI / 3)
const TOP = 19

const WAYS = {
    across: { from: [0, 0], to: [SIDE, 0] },
    down: { from: [0, 0], to: [SIDE / 2, ROW] },
    up: { from: [SIDE / 2, 0], to: [0, ROW] }
}
const STONES = {
    dark: [0.27, 0.215, 0.18],
    red: [0.62, 0.11, 0.07],
    'dark-latest': [0.98, 0.62, 0.29],
    'red-latest': [0.9, 0.15, 0.08]
}

const clamp = (value, low, high) => Math.min(high, Math.max(low, value))
const mod = (value, by) => ((value % by) + by) % by
const unit = ([x, y, z]) => {
    const length = Math.hypot(x, y, z)
    return [x / length, y / length, z / length]
}
function chance(a, b, c = 0) {
    const value = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
    return value - Math.floor(value)
}
function box(x, y, z, width, depth, height, round) {
    const [a, b, c] = [
        Math.abs(x) - width + round,
        Math.abs(y) - depth + round,
        Math.abs(z) - height + round
    ]
    return (
        Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) +
        Math.min(Math.max(a, b, c), 0) -
        round
    )
}

// Small on the table, so plain: long dressed blocks under a coping, a few to a side of a space.
// How near a place is to a joint between blocks, and the tone of the block it is on.
function block(along, length, count) {
    const column = Math.floor(along / length)
    return {
        joint: (0.5 - Math.abs(along / length - column - 0.5)) * length,
        tone: chance(mod(column, count), count)
    }
}

// A wall along x without an end; it repeats every side of a space.
const BLOCKS = 5
const WALL = {
    distance(u, v, z) {
        const body = box(0, v, z - 3, 1, 3.9, 3.6, 0.3)
        const coping = box(0, v, z - 7.3, 1, 4.7, 1.3, 0.75)
        return Math.min(body, coping)
    },
    stone(u) {
        return block(u, SIDE / BLOCKS, BLOCKS)
    }
}
const POST = { foot: 6.6, cap: 7.6 }
// A hexagon with its sides along the lines of the map.
function hexagon(x, y, reach) {
    const [a, b] = [Math.abs(x), Math.abs(y)]
    return Math.max(b, a * 0.866 + b * 0.5) - reach
}
const TOWER = {
    distance(x, y, z) {
        const body = Math.max(hexagon(x, y, POST.foot), z - 10)
        const inset = Math.max(0, z - 10.6) * 0.9
        const cap = Math.max(hexagon(x, y, POST.cap - inset), 9 - z, z - 12.4) * 0.8
        return Math.min(body, cap)
    },
    stone() {
        return { joint: 9, tone: 0.5 }
    }
}

const SUN = unit([-0.55, -0.34, 0.95])

function normalAt(shape, x, y, z) {
    const e = 0.06
    return unit([
        shape.distance(x + e, y, z) - shape.distance(x - e, y, z),
        shape.distance(x, y + e, z) - shape.distance(x, y - e, z),
        shape.distance(x, y, z + e) - shape.distance(x, y, z - e)
    ])
}
// How much of the sun reaches a place, its shadows softer further from what casts them.
function sunAt(shape, x, y, z, [a, b, c] = SUN) {
    let light = 1
    for (let way = 0.35; way < 34;) {
        const near = shape.distance(x + a * way, y + b * way, z + c * way)
        if (near < 0.01) return 0
        light = Math.min(light, (9 * near) / way)
        way += clamp(near * 0.8, 0.15, 2)
    }
    return light
}
function skyAt(shape, x, y, z, [a, b, c]) {
    let shut = 0
    for (const [way, weight] of [
        [0.6, 0.5],
        [1.6, 0.26],
        [3.4, 0.15],
        [6, 0.08]
    ]) {
        shut +=
            (weight * Math.max(0, way - shape.distance(x + a * way, y + b * way, z + c * way))) /
            way
    }
    return clamp(1 - shut * 1.15, 0, 1)
}

// What the ray through a place on the picture meets: [red, green, blue, cover].
function look(shape, color, px, py, { rise = RISE, top = TOP, sun: from = SUN } = {}) {
    for (let z = top; z > 0;) {
        const y = py + z * rise
        const near = shape.distance(px, y, z)
        if (near < 0.02) {
            const normal = normalAt(shape, px, y, z)
            const { joint, tone } = shape.stone(px, y, z)
            const groove = clamp(joint / 0.5, 0, 1)
            const facing = Math.max(
                0,
                normal[0] * from[0] + normal[1] * from[1] + normal[2] * from[2]
            )
            const sun =
                facing *
                sunAt(shape, px + normal[0] * 0.1, y + normal[1] * 0.1, z + normal[2] * 0.1, from)
            const sky = skyAt(shape, px, y, z, normal) * (0.62 + 0.38 * normal[2])
            const grain =
                (chance(Math.round(px * 3), Math.round(y * 3), Math.round(z * 3)) - 0.5) * 0.07
            const worn = (0.84 + tone * 0.34 + grain) * (0.55 + 0.45 * groove)
            return [
                color[0] * worn * (sun * 1.02 + sky * 0.52),
                color[1] * worn * (sun * 0.97 + sky * 0.52),
                color[2] * worn * (sun * 0.86 + sky * 0.56),
                1
            ]
        }
        z -= Math.max(0.03, near * 0.62)
    }
    // Open ground, darkened by the shadow on it.
    const sun = sunAt(shape, px, py, 0.02, from)
    const sky = skyAt(shape, px, py, 0.02, [0, 0, 1])
    return [0.09, 0.05, 0.03, 1 - (1 - 0.4 * (1 - sun)) * (0.45 + 0.55 * sky)]
}

function draw(width, height, at) {
    const pixels = new Uint8ClampedArray(width * height * 4)
    for (let row = 0; row < height; row += 1) {
        for (let column = 0; column < width; column += 1) {
            const sum = [0, 0, 0, 0]
            for (let ray = 0; ray < RAYS * RAYS; ray += 1) {
                const x = (column + ((ray % RAYS) + 0.5) / RAYS) / SCALE - MARGIN
                const y = (row + (Math.floor(ray / RAYS) + 0.5) / RAYS) / SCALE - MARGIN
                const [r, g, b, cover] = at(x, y)
                sum[0] += r * cover
                sum[1] += g * cover
                sum[2] += b * cover
                sum[3] += cover
            }
            const index = (row * width + column) * 4
            for (let part = 0; part < 3; part += 1) {
                const linear = sum[3] > 0 ? sum[part] / sum[3] : 0
                pixels[index + part] = 255 * Math.pow(clamp(linear, 0, 1), 1 / 1.25)
            }
            pixels[index + 3] = (255 * sum[3]) / (RAYS * RAYS)
        }
    }
    return { width, height, pixels }
}

const pictures = []
for (const [stone, color] of Object.entries(STONES)) {
    for (const [way, { from, to }] of Object.entries(WAYS)) {
        const along = [(to[0] - from[0]) / SIDE, (to[1] - from[1]) / SIDE]
        // The wall turned to lie this way; only its ground plan turns, so the light stays put.
        const turned = {
            distance: (x, y, z) => WALL.distance(...flat(x, y), z),
            stone: (x, y) => WALL.stone(...flat(x, y))
        }
        function flat(x, y) {
            const [a, b] = [x - from[0], y - from[1]]
            return [a * along[0] + b * along[1], b * along[0] - a * along[1]]
        }
        const width = Math.round((Math.abs(to[0] - from[0]) + MARGIN * 2) * SCALE)
        const height = Math.round((Math.abs(to[1] - from[1]) + MARGIN * 2) * SCALE)
        // Cut square across its way a hair past each end, where the next one carries on.
        const picture = draw(width, height, (x, y) => {
            const [u] = flat(x, y)
            return u < -0.15 || u > SIDE + 0.15 ? [0, 0, 0, 0] : look(turned, color, x, y)
        })
        pictures.push({ name: `wall-${way}-${stone}`, ...picture })
    }
    const size = MARGIN * 2 * SCALE
    pictures.push({
        name: `tower-${stone}`,
        ...draw(size, size, (x, y) => look(TOWER, color, x, y))
    })
}

// Against the clay, a little paler than on the map.
const PALER = [0.42, 0.34, 0.28]
// Two lengths of wall meeting at a post, for the count of the walls left. Drawn by itself and
// larger than on the map, so it is seen from lower down and has room for its courses.
const CORNER = {
    posts: [
        [-27, -8],
        [0, 7],
        [27, -8]
    ],
    tall: 12,
    width: 86,
    height: 46,
    view: { rise: 0.85, top: 20, sun: unit([-0.6, 0.3, 0.9]) }
}
const courses = (along, up) => {
    const row = Math.floor(up / 4.1)
    const { joint, tone } = block(along + (mod(row, 2) === 0 ? 0 : 4.4), 8.8, 7)
    const bed = (0.5 - Math.abs(up / 4.1 - row - 0.5)) * 4.1
    return { joint: Math.min(joint, bed), tone: mod(tone + row * 0.37, 1) }
}
const corner = (() => {
    const { posts, tall } = CORNER
    const runs = [
        [posts[0], posts[1]],
        [posts[1], posts[2]]
    ].map(([from, to]) => {
        const long = Math.hypot(to[0] - from[0], to[1] - from[1])
        const [c, s] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long]
        return {
            long,
            at: (x, y) => [
                (x - from[0]) * c + (y - from[1]) * s,
                (y - from[1]) * c - (x - from[0]) * s
            ]
        }
    })
    const wall = ({ long, at }, x, y, z) => {
        const [u, v] = at(x, y)
        return Math.min(
            box(u - long / 2, v, z - tall / 2, long / 2, 3.9, tall / 2, 0.3),
            box(u - long / 2, v, z - tall - 0.6, long / 2, 4.9, 1.5, 0.6)
        )
    }
    const post = ([a, b], x, y, z) => {
        const [dx, dy] = [x - a, y - b]
        const inset = Math.max(0, z - tall - 4.4) * 0.9
        return Math.min(
            Math.max(hexagon(dx, dy, 5.2), z - tall - 2),
            Math.max(hexagon(dx, dy, 6.3 - inset), tall + 1.6 - z, z - tall - 6) * 0.8
        )
    }
    return {
        distance: (x, y, z) =>
            Math.min(
                ...runs.map((run) => wall(run, x, y, z)),
                ...posts.map((at) => post(at, x, y, z))
            ),
        stone(x, y, z) {
            if (Math.min(...posts.map((at) => post(at, x, y, z))) < 0.1)
                return { joint: z > tall + 1.4 ? 9 : courses(0, z).joint + 0.1, tone: 0.6 }
            const run = runs.toSorted((a, b) => wall(a, x, y, z) - wall(b, x, y, z))[0]
            const [u] = run.at(x, y)
            return z > tall - 1 ? block(u, 8.8, 7) : courses(u, z)
        }
    }
})()
for (const stone of ['dark', 'red']) {
    const [across, down] = [CORNER.width / 2 - 4 - MARGIN, CORNER.height * 0.68 - MARGIN]
    pictures.push({
        name: `corner-${stone}`,
        ...draw(CORNER.width * SCALE, CORNER.height * SCALE, (x, y) =>
            look(corner, stone === 'dark' ? PALER : STONES.red, x - across, y - down, CORNER.view)
        )
    })
}

const browser = await chromium.launch()
try {
    const page = await browser.newPage()
    const folder = new URL('../src/lib/images/walls/', import.meta.url)
    await mkdir(folder, { recursive: true })
    for (const { name, width, height, pixels } of pictures) {
        const webp = await page.evaluate(
            ({ bytes, width, height }) => {
                const canvas = document.createElement('canvas')
                canvas.width = width
                canvas.height = height
                const data = Uint8ClampedArray.from(atob(bytes), (byte) => byte.charCodeAt(0))
                canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0)
                return canvas.toDataURL('image/webp', 0.9).split(',')[1]
            },
            { bytes: Buffer.from(pixels).toString('base64'), width, height }
        )
        await writeFile(new URL(`${name}.webp`, folder), Buffer.from(webp, 'base64'))
    }
} finally {
    await browser.close()
}
