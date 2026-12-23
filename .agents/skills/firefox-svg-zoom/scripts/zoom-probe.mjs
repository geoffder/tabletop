// Shoots zoom-probe.html in Firefox and Chromium beside each other, for comparing where each
// transform lands under CSS zoom. Run inside the devcontainer from any title's UI package, so
// Playwright resolves:
//   node /workspace/.agents/skills/firefox-svg-zoom/scripts/zoom-probe.mjs [page.html] [out-dir]
import { pathToFileURL } from 'node:url'
import { resolve, dirname } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(resolve(process.cwd(), 'package.json'))
const { firefox, chromium } = require('@playwright/test')
const here = dirname(new URL(import.meta.url).pathname)
const page = resolve(process.argv[2] || resolve(here, 'zoom-probe.html'))
const out = resolve(process.argv[3] || process.cwd())

for (const [name, type] of [
    ['firefox', firefox],
    ['chromium', chromium]
]) {
    const browser = await type.launch()
    const tab = await browser.newPage({ viewport: { width: 500, height: 260 } })
    await tab.goto(pathToFileURL(page).href)
    const file = resolve(out, `zoom-probe-${name}.png`)
    await tab.screenshot({ path: file })
    console.log(name, browser.version(), file)
    await browser.close()
}
