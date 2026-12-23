// Captures part of a game UI as a desktop Firefox draws it on the GPU. It opens a headed
// Playwright Firefox on the X display, then grabs the window from the screen with ImageMagick's
// import. Playwright's own screenshot draws the page again in software, so it hides GPU-only
// faults. For each variant (extra CSS) it saves a crop of --target and prints a sharpness score:
// the variance of the Laplacian, where higher means sharper.
//
// Run on the host, from a game UI package directory, so that @playwright/test resolves:
//   DISPLAY=:0 node <skill>/probe.mjs --url http://<container ip>:<port>/ --target '.fan' \
//     [--scenario 'Middle game'] [--variants variants.json] [--setup setup.mjs] --out <dir>
// variants.json maps a name to CSS, e.g. { "smooth": ".face image { image-rendering: smooth }" }.
// "as-is", the page unchanged, always runs first. setup.mjs default-exports
// async (page) => {...}, which runs after each load and before the CSS goes in (to hover a
// card, open a panel, and so on).
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const { values: args } = parseArgs({
    options: {
        url: { type: 'string' },
        target: { type: 'string' },
        scenario: { type: 'string' },
        variants: { type: 'string' },
        setup: { type: 'string' },
        out: { type: 'string' },
        width: { type: 'string', default: '1400' },
        height: { type: 'string', default: '900' }
    }
})
if (!args.url || !args.target || !args.out) {
    console.error('Needs --url, --target and --out; see the head of this file.')
    process.exit(1)
}
mkdirSync(args.out, { recursive: true })

const playwright = await import(
    pathToFileURL(createRequire(join(process.cwd(), 'x.js')).resolve('@playwright/test')).href
)
const { firefox } = playwright.firefox ? playwright : playwright.default
const variants = {
    'as-is': '',
    ...(args.variants ? JSON.parse(readFileSync(args.variants, 'utf8')) : {})
}
const setup = args.setup ? (await import(pathToFileURL(resolve(args.setup)).href)).default : null

// A title no other window has, to find this one by. An empty or common title would match the
// user's own windows.
const title = `firefox-gpu-probe-${process.pid}`

const browser = await firefox.launch({ headless: false })
const page = await browser.newPage({
    viewport: { width: Number(args.width), height: Number(args.height) }
})

async function load() {
    await page.goto(args.url, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1000)
    if (args.scenario) {
        await page.locator('button:has-text("Scenarios")').first().click()
        await page.waitForTimeout(400)
        await page.locator(`text=${args.scenario}`).first().click()
        await page.waitForTimeout(2000)
    }
    await page.evaluate((t) => (document.title = t), title)
    await page.mouse.move(2, 2)
    if (setup) await setup(page)
}

await load()
await page.bringToFront()
const windowId = execFileSync('xdotool', ['search', '--sync', '--onlyvisible', '--name', title])
    .toString()
    .trim()
    .split('\n')
    .pop()

const scores = []
for (const [name, css] of Object.entries(variants)) {
    if (name !== 'as-is') await load()
    if (css) await page.addStyleTag({ content: css })
    await page.waitForTimeout(900)
    // The target and everything drawn from it, which a tilted or lifted child can carry
    // past the target's own box.
    const area = await page.evaluate((selector) => {
        const el = document.querySelector(selector)
        const rects = [el, ...el.querySelectorAll('*')]
            .map((n) => n.getBoundingClientRect())
            .filter((r) => r.width > 0 && r.height > 0)
        const left = Math.max(0, Math.min(...rects.map((r) => r.left)))
        const top = Math.max(0, Math.min(...rects.map((r) => r.top)))
        const right = Math.min(innerWidth, Math.max(...rects.map((r) => r.right)))
        const bottom = Math.min(innerHeight, Math.max(...rects.map((r) => r.bottom)))
        return { left, top, right, bottom, innerWidth, innerHeight, ratio: devicePixelRatio }
    }, args.target)
    const whole = join(args.out, `${name}-window.png`)
    const shot = join(args.out, `${name}.png`)
    execFileSync('import', ['-window', windowId, whole])
    const score = execFileSync('python3', [
        '-I',
        '-c',
        `import sys, json, numpy as np
from PIL import Image
a = json.loads(sys.argv[3])
im = Image.open(sys.argv[1])
# The viewport sits at the window's foot, centred: the browser's toolbars are above it.
r = a['ratio']
x0 = (im.width - a['innerWidth'] * r) / 2
y0 = im.height - a['innerHeight'] * r
box = [round(v) for v in (x0 + a['left'] * r, y0 + a['top'] * r, x0 + a['right'] * r, y0 + a['bottom'] * r)]
im = im.crop(box)
im.save(sys.argv[2])
a = np.asarray(im.convert('L'), dtype=float)
lap = 4 * a[1:-1, 1:-1] - a[:-2, 1:-1] - a[2:, 1:-1] - a[1:-1, :-2] - a[1:-1, 2:]
print(round(lap.var(), 1))`,
        whole,
        shot,
        JSON.stringify(area)
    ])
        .toString()
        .trim()
    scores.push([name, score, shot])
}
await browser.close()
for (const [name, score, shot] of scores) console.log(`${score.padStart(9)}  ${name}  ${shot}`)
