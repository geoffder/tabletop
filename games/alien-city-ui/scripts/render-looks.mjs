// Saves what the /looks page draws (board/art/*) as the images the board shows: tracing the glass
// domes as a game opens would take seconds. The pieces go on one sprite sheet and the tiles on
// another, written with board/pieceLooks.ts and board/tileLooks.ts, which place each look on its
// sheet; the frame's pictures are files of their own, imported by name from board/lookUrls.ts.
// Rerun after changing any look, with the harness running:
//   pnpm run render-looks   (PORT defaults to 5291)
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { encodeWebp, lookTable, packLooks } from './pack-sheet.mjs'

const LIB = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lib')
const OUT = join(LIB, 'images', 'looks')
// Pixels to a lot on each sheet: board/art/light.ts's PIECE_PIXELS and TILE_PIXELS times CELL.
const PIECE_SCALE = 160
const TILE_SCALE = 120

const browser = await chromium.launch()
// Each share of the looks drawn on a page of its own, in a context of its own so each gets its
// own process and they draw side by side.
const drawn = async (part) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    await page.goto(`http://localhost:${process.env.PORT ?? 5291}/looks?part=${part}`, {
        waitUntil: 'networkidle'
    })
    await page.waitForFunction(() => Reflect.has(window, 'alienCityLooks'), undefined, {
        timeout: 1_800_000
    })
    const { looks } = await page.evaluate(() => Reflect.get(window, 'alienCityLooks'))
    return { page, looks }
}
const [pieces, domes, flatDomes, tiles, boards] = await Promise.all(
    ['pieces', 'domes', 'domes-flat', 'tiles', 'boards'].map(drawn)
)

const unpacked = (looks) =>
    looks.map(({ name, width, height, anchorX, anchorY, rgba }) => ({
        name,
        image: {
            width,
            height,
            anchorX,
            anchorY,
            rgba: new Uint8ClampedArray(Buffer.from(rgba, 'base64'))
        }
    }))
// Every sheet is encoded before any file is written: a written file can make the dev server
// reload the page the encoding runs in.
const pieceSheet = packLooks(unpacked([...pieces.looks, ...domes.looks, ...flatDomes.looks]))
const pieceBytes = await encodeWebp(pieces.page, pieceSheet)
const tileSheet = packLooks(unpacked(tiles.looks))
const tileBytes = await encodeWebp(tiles.page, tileSheet, 0.92)

mkdirSync(OUT, { recursive: true })
for (const old of readdirSync(OUT)) rmSync(join(OUT, old))
writeFileSync(join(OUT, 'pieces.webp'), pieceBytes)
writeFileSync(join(OUT, 'tiles.webp'), tileBytes)
writeFileSync(
    join(LIB, 'board', 'pieceLooks.ts'),
    lookTable(pieceSheet, { perSquare: PIECE_SCALE, sheetImport: '../images/looks/pieces.webp' })
)
writeFileSync(
    join(LIB, 'board', 'tileLooks.ts'),
    lookTable(tileSheet, {
        perSquare: TILE_SCALE,
        sheetImport: '../images/looks/tiles.webp',
        names: { sheet: 'TILE_SHEET', looks: 'TILE_LOOKS' }
    })
)
console.log(
    `pieces ${pieceSheet.width}x${pieceSheet.height}, ${Math.round(pieceBytes.length / 1024)} KB`
)
console.log(
    `tiles ${tileSheet.width}x${tileSheet.height}, ${Math.round(tileBytes.length / 1024)} KB`
)

for (const { name, dataUrl } of boards.looks) {
    const bytes = Buffer.from(dataUrl.split(',')[1], 'base64')
    writeFileSync(join(OUT, `${name}.webp`), bytes)
    console.log(name, `${Math.round(bytes.length / 1024)} KB`)
}
await browser.close()

// Each file imported on its own: Vite and the published bundle's Rolldown both turn such an
// import into the file's URL, where a glob is Vite's alone and fails in the bundle.
const variable = (name) => name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase())
const names = boards.looks.map(({ name }) => name).toSorted()
writeFileSync(
    join(LIB, 'board', 'lookUrls.ts'),
    [
        "// Written by scripts/render-looks.mjs: the frame's pictures, by name.",
        ...names.map((name) => `import ${variable(name)} from '../images/looks/${name}.webp'`),
        '',
        'export const LOOK_URLS: Record<string, string> = {',
        ...names.map(
            (name, index) =>
                `    '${name}': ${variable(name)}${index < names.length - 1 ? ',' : ''}`
        ),
        '}',
        ''
    ].join('\n')
)
