// Pre-renders the sticks' looks onto one WebP sheet in ../src/lib/images/looks, a look for each
// colour and way a stick can lie plus a shadow for each way, and writes board/stickLooks.ts, which
// gives each look's size, anchor and place on the sheet. Sticks are ray traced pixel by pixel
// (scripts/looks/stickLight.mjs), as Volo's pebbles are: drawn live as flat faces they looked
// like cut card. Rerun after changing a stick's shape, finish or light:
//   pnpm run render-looks [wood|stone|walls]
// It encodes WebP in headless Chromium.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'
import { chromium } from '@playwright/test'

// Pixels per board unit: 2.6 times the largest the board is drawn at (MAX_ZOOM 2.6).
const LOOK_SCALE = 6.76
const TILT = 0.75

// Painted wooden sticks and coloured wedges; stones of every colour; or walls, gates and the
// posts' hubs, for the walls-and-water design.
const DESIGN = process.argv[2] ?? 'wood'
if (!['wood', 'stone', 'walls', 'hewn'].includes(DESIGN)) throw new Error(`no design ${DESIGN}`)
const FINISH = { stone: 'stone', hewn: 'hewn' }[DESIGN] ?? 'wood'

const HERE = dirname(fileURLToPath(import.meta.url))
const LIB = join(HERE, '..', 'src', 'lib')
const OUT = join(LIB, 'images', 'looks')

const COLOURED = ['red', 'blue', 'yellow', 'green']
// A stick lies along one of three ways on the plane, 60° apart from x towards y (towards the
// viewer); a wedge faces out of one of the board's six sides, the first at 30°.
const angleOf = (shape, turn) => turn * 60 + (shape === 'wedge' || shape === 'gateSpout' ? 30 : 0)
const piece = (shape, color, turn, name = `${shape}-${color}-${turn}`) => ({
    name,
    color,
    options: { tilt: TILT, scale: LOOK_SCALE, shape, angle: angleOf(shape, turn), finish: FINISH }
})
const shadow = (shape, turn, name = `${shape}-shadow-${turn}`) => ({
    name,
    color: 'shadow',
    options: { tilt: TILT, scale: LOOK_SCALE, shape, angle: angleOf(shape, turn) }
})
const THREE = [0, 1, 2]
const SIX = [0, 1, 2, 3, 4, 5]
const WALLS = [
    ...THREE.map((turn) => piece('wall', 'black', turn)),
    ...COLOURED.flatMap((color) => THREE.map((turn) => piece('gate', color, turn))),
    piece('hub', 'hub', 0),
    ...THREE.map((turn) => shadow('wall', turn)),
    ...THREE.map((turn) => shadow('gate', turn)),
    shadow('hub', 0)
]
// The walls in dressed stone: basalt walls and hubs, as the printed board's black lines and
// spots, and gates of coloured stone.
const HEWN = [
    ...THREE.map((turn) => piece('wall', 'basalt', turn, `wall-black-${turn}`)),
    // Each design of gate, to choose among.
    ...['gate', 'gateWeir', 'gateCulvert'].flatMap((shape) => [
        ...COLOURED.flatMap((color) => THREE.map((turn) => piece(shape, color, turn))),
        ...THREE.map((turn) => shadow(shape, turn))
    ]),
    ...COLOURED.flatMap((color) => SIX.map((turn) => piece('gateSpout', color, turn))),
    ...SIX.map((turn) => shadow('gateSpout', turn)),
    piece('hub', 'basalt', 0, 'hub-hub-0'),
    ...THREE.map((turn) => shadow('wall', turn)),
    shadow('hub', 0)
]
const jobs =
    DESIGN === 'hewn'
        ? HEWN
        : DESIGN === 'walls'
          ? WALLS
          : DESIGN === 'wood'
            ? [
                  ...THREE.map((turn) => piece('stick', 'black', turn)),
                  ...COLOURED.flatMap((color) => SIX.map((turn) => piece('wedge', color, turn))),
                  ...THREE.map((turn) => shadow('stick', turn)),
                  ...SIX.map((turn) => shadow('wedge', turn))
              ]
            : [
                  ...['black', ...COLOURED].flatMap((color) =>
                      THREE.map((turn) => piece('stone', color, turn))
                  ),
                  ...THREE.map((turn) => shadow('stone', turn))
              ]

const looks = []
let next = 0
await Promise.all(
    Array.from({ length: Math.max(1, availableParallelism() - 1) }, async () => {
        const worker = new Worker(join(HERE, 'looks', 'lookWorker.mjs'))
        while (next < jobs.length) {
            const job = jobs[next++]
            const image = await new Promise((resolve, reject) => {
                worker.once('message', resolve)
                worker.once('error', reject)
                worker.postMessage(job)
            })
            looks.push({ name: job.name, image })
        }
        await worker.terminate()
    })
)
looks.sort(
    (a, b) => jobs.findIndex((j) => j.name === a.name) - jobs.findIndex((j) => j.name === b.name)
)

// Every look goes on one sheet, so the page fetches them all at once: hosted, each image is a
// fetch of its own across the network, and one yet to arrive draws nothing. Each look is cropped
// to its pixels and kept PAD pixels clear of its neighbours, so none bleeds into another as the
// sheet is scaled.
const PAD = 6
const SHEET_WIDTH = 2048

function crop({ width, height, rgba, anchorX, anchorY }) {
    let left = width
    let right = -1
    let top = height
    let bottom = -1
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (rgba[(y * width + x) * 4 + 3] === 0) continue
            left = Math.min(left, x)
            right = Math.max(right, x)
            top = Math.min(top, y)
            bottom = Math.max(bottom, y)
        }
    }
    return {
        left,
        top,
        width: right - left + 1,
        height: bottom - top + 1,
        anchorX: anchorX - left,
        anchorY: anchorY - top
    }
}

// Shelves of looks, tallest first, each row as tall as its tallest look.
const placed = looks.map((look) => ({ ...look, box: crop(look.image) }))
let cursorX = 0
let cursorY = 0
let rowHeight = 0
for (const look of placed.toSorted((a, b) => b.box.height - a.box.height)) {
    const cellWidth = look.box.width + PAD * 2
    const cellHeight = look.box.height + PAD * 2
    if (cursorX + cellWidth > SHEET_WIDTH) {
        cursorX = 0
        cursorY += rowHeight
        rowHeight = 0
    }
    look.sheetX = cursorX + PAD
    look.sheetY = cursorY + PAD
    cursorX += cellWidth
    rowHeight = Math.max(rowHeight, cellHeight)
}
const sheetWidth = Math.max(...placed.map((look) => look.sheetX + look.box.width + PAD))
const sheetHeight = cursorY + rowHeight
const sheet = new Uint8ClampedArray(sheetWidth * sheetHeight * 4)
for (const { image, box, sheetX, sheetY } of placed) {
    for (let y = 0; y < box.height; y++) {
        const from = ((box.top + y) * image.width + box.left) * 4
        sheet.set(
            image.rgba.subarray(from, from + box.width * 4),
            ((sheetY + y) * sheetWidth + sheetX) * 4
        )
    }
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage()
const dataUrl = await page.evaluate(
    ({ width, height, base64 }) => {
        const pixels = Uint8ClampedArray.from(atob(base64), (char) => char.charCodeAt(0))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')
        context.putImageData(new ImageData(pixels, width, height), 0, 0)
        return canvas.toDataURL('image/webp', 0.9)
    },
    { width: sheetWidth, height: sheetHeight, base64: Buffer.from(sheet.buffer).toString('base64') }
)
writeFileSync(join(OUT, 'sheet.webp'), Buffer.from(dataUrl.split(',')[1], 'base64'))
await browser.close()

const units = (px) => Number((px / LOOK_SCALE).toFixed(3))
const lines = [
    '// Generated by scripts/render-looks.mjs: the pre-rendered stick looks, all on one sheet so the',
    "// page fetches them at once. Sizes and anchors are in board units, from the stick's middle on",
    '// the board.',
    "import sheetUrl from '$lib/images/looks/sheet.webp'",
    '',
    `export const LOOK_SHEET = { url: sheetUrl, width: ${units(sheetWidth)}, height: ${units(sheetHeight)} }`,
    '',
    `export const LOOK_DESIGN: 'wood' | 'stone' | 'walls' = '${DESIGN === 'hewn' ? 'walls' : DESIGN}'`,
    '',
    'export type PieceLook = {',
    "    // The look's top-left corner from the stick's middle on the board, and its size.",
    '    x: number',
    '    y: number',
    '    width: number',
    '    height: number',
    '    // Its top-left corner on the sheet.',
    '    sheetX: number',
    '    sheetY: number',
    '}',
    '',
    'export const PIECE_LOOKS: Record<string, PieceLook> = {',
    ...placed.map(
        ({ name, box, sheetX, sheetY }) =>
            `    '${name}': { x: ${-units(box.anchorX)}, y: ${-units(box.anchorY)}, width: ${units(box.width)}, height: ${units(box.height)}, sheetX: ${units(sheetX)}, sheetY: ${units(sheetY)} },`
    ),
    '}',
    ''
]
writeFileSync(join(LIB, 'board', 'stickLooks.ts'), lines.join('\n'))
console.log(placed.length, 'looks on a', sheetWidth, 'x', sheetHeight, 'sheet')
