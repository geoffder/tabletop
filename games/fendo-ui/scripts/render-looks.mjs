// Ray traces the wooden edition (scripts/looks/*) into the images the board shows: drawing them as
// a game opens would take minutes. The pawns, sticks and their shadows go on one sprite sheet,
// written with board/pieceLooks.ts, which places each look on it; each board size in each view is
// a file of its own, imported by name from board/boardImages.ts with where it lies. Rerun after
// changing any look:
//   pnpm run render-looks
// or, to redraw only the boards and leave the pieces, `ONLY=boards pnpm run render-looks`, and the
// other way round with ONLY=pieces.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'
import { chromium } from '@playwright/test'
import { encodeWebp, lookTable, packLooks } from './pack-sheet.mjs'
import { boardBox } from './looks/board.mjs'
import { DIMENSIONS } from './looks/dimensions.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const LIB = join(HERE, '..', 'src', 'lib')
const LOOKS = join(LIB, 'images', 'looks')
const BOARDS = join(LIB, 'images', 'boards')
// Pixels to a square: the pieces 2.5 times the largest the board is fitted at (board/zoom.ts),
// the boards a little coarser, as their wood is soft.
const PIECE_SCALE = 240
const BOARD_SCALE = 200
const VIEWS = { tilted: DIMENSIONS.tilt, flat: 1 }
const SIZES = [7, 9, 11]
const BANDS = 12

const only = process.env.ONLY
const pieceJobs = Object.entries(VIEWS).flatMap(([view, tilt]) => {
    const base = { tilt, scale: PIECE_SCALE }
    const suffix = view === 'flat' ? '-flat' : ''
    return [
        { name: `pawn-white${suffix}`, kind: 'piece', piece: 'pawn', paint: 'white', ...base },
        { name: `pawn-orange${suffix}`, kind: 'piece', piece: 'pawn', paint: 'orange', ...base },
        { name: `pawn-shadow${suffix}`, kind: 'shadow', piece: 'pawn', ...base },
        ...[0, 1].flatMap((quarter) => {
            const way = quarter === 0 ? 'across' : 'along'
            return [
                {
                    name: `stick-${way}${suffix}`,
                    kind: 'piece',
                    piece: 'stick',
                    paint: 'black',
                    quarter,
                    ...base
                },
                {
                    name: `stick-shadow-${way}${suffix}`,
                    kind: 'shadow',
                    piece: 'stick',
                    quarter,
                    ...base
                }
            ]
        })
    ]
})
const boardJobs = SIZES.flatMap((size) =>
    Object.entries(VIEWS).map(([view, tilt]) => {
        const box = boardBox(size, tilt)
        return {
            name: `board-${size}${view === 'flat' ? '-flat' : ''}`,
            size,
            tilt,
            box,
            height: Math.ceil(box.height * BOARD_SCALE)
        }
    })
)

const tasks = [
    ...(only === 'boards' ? [] : pieceJobs.map((job) => ({ ...job, job }))),
    ...(only === 'pieces'
        ? []
        : boardJobs.flatMap((job) =>
              Array.from({ length: BANDS }, (_, band) => {
                  const rows = Math.ceil(job.height / BANDS)
                  const from = Math.min(job.height, band * rows)
                  return {
                      kind: 'board',
                      size: job.size,
                      tilt: job.tilt,
                      scale: BOARD_SCALE,
                      rows: [from, Math.min(job.height, from + rows)],
                      job
                  }
              })
          ))
]
const results = new Map()
let next = 0
await Promise.all(
    Array.from({ length: Math.max(1, availableParallelism() - 1) }, async () => {
        const worker = new Worker(join(HERE, 'looks', 'worker.mjs'))
        while (next < tasks.length) {
            const { job, ...task } = tasks[next++]
            const result = await new Promise((resolve, reject) => {
                worker.once('message', resolve)
                worker.once('error', reject)
                worker.postMessage(task)
            })
            const parts = results.get(job) ?? []
            parts.push(result)
            results.set(job, parts)
        }
        await worker.terminate()
    })
)

const browser = await chromium.launch()
const page = await browser.newPage()

if (only !== 'boards') {
    const sheet = packLooks(
        pieceJobs.map((job) => ({ name: job.name, image: results.get(job)[0] }))
    )
    const bytes = await encodeWebp(page, sheet)
    mkdirSync(LOOKS, { recursive: true })
    for (const old of readdirSync(LOOKS)) rmSync(join(LOOKS, old))
    writeFileSync(join(LOOKS, 'sheet.webp'), bytes)
    writeFileSync(
        join(LIB, 'board', 'pieceLooks.ts'),
        lookTable(sheet, { perSquare: PIECE_SCALE, sheetImport: '../images/looks/sheet.webp' })
    )
    console.log(`sheet ${sheet.width}x${sheet.height}, ${Math.round(bytes.length / 1024)} KB`)
}

if (only !== 'pieces') {
    mkdirSync(BOARDS, { recursive: true })
    for (const old of readdirSync(BOARDS)) rmSync(join(BOARDS, old))
    for (const job of boardJobs) {
        const bands = results.get(job).toSorted((a, b) => a.rowStart - b.rowStart)
        const { width } = bands[0]
        const rgba = new Uint8ClampedArray(width * job.height * 4)
        for (const band of bands) rgba.set(band.rgba, band.rowStart * width * 4)
        const bytes = await encodeWebp(page, { width, height: job.height, rgba }, 0.86)
        writeFileSync(join(BOARDS, `${job.name}.webp`), bytes)
        console.log(job.name, `${width}x${job.height}`, `${Math.round(bytes.length / 1024)} KB`)
    }
    // Each file imported on its own: Vite and the published bundle's Rolldown both turn such an
    // import into the file's URL, where a glob is Vite's alone and fails in the bundle.
    const id = (name) => name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase())
    const num = (value) => value.toFixed(4).replace(/(\.\d+?)0+$/, '$1')
    writeFileSync(
        join(LIB, 'board', 'boardImages.ts'),
        [
            '// Generated by scripts/render-looks.mjs: the ray-traced board for each size and view,',
            "// imported by name, with the image's top-left corner and size in squares from the screen",
            "// point of the board's centre on its tiles' tops.",
            ...boardJobs.map(
                ({ name }) => `import ${id(name)} from '../images/boards/${name}.webp'`
            ),
            '',
            'export type BoardImage = { url: string; x: number; y: number; width: number; height: number }',
            '',
            'export const BOARD_IMAGES: Record<string, BoardImage> = {',
            ...boardJobs.map(
                ({ name, box }, index) =>
                    `    '${name}': { url: ${id(name)}, x: ${num(box.x)}, y: ${num(box.y)}, width: ${num(box.width)}, height: ${num(box.height)} }${index < boardJobs.length - 1 ? ',' : ''}`
            ),
            '}',
            ''
        ].join('\n')
    )
}
await browser.close()
