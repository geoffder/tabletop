// Renders the catalog cover, src/lib/images/alexandros-cover.webp, from the title's own table:
// `node scripts/render-cover.mjs [url]` with the dev harness running.
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const url = process.argv[2] ?? 'http://localhost:5310'
const WIDTH = 520
const HEIGHT = 680
const read = (path) => readFile(new URL(`../src/lib/${path}`, import.meta.url))
const data = async (path, type) => `data:${type};base64,${(await read(path)).toString('base64')}`

const browser = await chromium.launch()
try {
    const page = await browser.newPage({
        viewport: { width: 1500, height: 1250 },
        deviceScaleFactor: 2
    })
    await page.goto(url, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Scenarios' }).click()
    await page.getByText('Finished game', { exact: true }).click()
    await page.waitForTimeout(1500)
    const map = await page.locator('svg.board').screenshot({ type: 'png' })

    await page.setViewportSize({ width: WIDTH, height: HEIGHT })
    await page.setContent(`
        <style>
            @font-face { font-family: Inscribed; src: url(${await data('fonts/JuliusSansOne.woff2', 'font/woff2')}); }
            @font-face { font-family: Text; src: url(${await data('fonts/AlegreyaSans-700.woff2', 'font/woff2')}); }
            * { margin: 0; box-sizing: border-box; }
            body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; background: url(${await data('images/clay.webp', 'image/webp')}); }
            .key { height: 26px; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='52' height='26'%3E%3Cpath d='M0 2H52M0 24H52M4 19V7H44V19H16V12H32' fill='none' stroke='%231d1512' stroke-width='4'/%3E%3C/svg%3E"); }
            .title { height: 122px; padding-top: 20px; background: #1e1613; color: #f6ebd0; text-align: center; }
            h1 { font: 400 67px/1 Inscribed; letter-spacing: 0.03em; }
            p { margin-top: 6px; font: 21px/1 Text; color: #e39a63; }
            .map { position: relative; height: 454px; overflow: hidden; background: #1e1613; }
            .map img { position: absolute; width: 1010px; left: -418px; top: -22px; }
            .foot { height: 52px; }
        </style>
        <div class="key"></div>
        <div class="title"><h1>Alexandros</h1><p>Wall by wall, an empire</p></div>
        <div class="key"></div>
        <div class="map"><img src="data:image/png;base64,${map.toString('base64')}"></div>
        <div class="key"></div><div class="key"></div>`)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(300)
    const shot = await page.screenshot({ type: 'png' })
    const webp = await page.evaluate(
        async ({ png, width, height }) => {
            const image = new Image()
            image.src = `data:image/png;base64,${png}`
            await image.decode()
            const canvas = document.createElement('canvas')
            canvas.width = width
            canvas.height = height
            const context = canvas.getContext('2d')
            context.imageSmoothingQuality = 'high'
            context.drawImage(image, 0, 0, width, height)
            return canvas.toDataURL('image/webp', 0.86).split(',')[1]
        },
        { png: shot.toString('base64'), width: WIDTH, height: HEIGHT }
    )
    await writeFile(
        new URL('../src/lib/images/alexandros-cover.webp', import.meta.url),
        Buffer.from(webp, 'base64')
    )
} finally {
    await browser.close()
}
