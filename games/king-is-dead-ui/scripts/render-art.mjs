// Paints the map's ground, src/lib/images/ground.webp: the sea, the land and what is drawn on them,
// under everything the board moves or colours. Also a tile of the same vellum for the panels round
// it, src/lib/images/vellum.webp, and the catalog's cover. Run with `pnpm run render-art` after changing it
// or the map. The board draws coasts, borders and names itself, so they stay sharp when zoomed.
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const WIDTH = 920
const HEIGHT = 1000
// Pixels for each unit of the board.
const DENSITY = 1.75

const INK = '#4a3423'
const source = await readFile(new URL('../src/lib/board/mapPaths.ts', import.meta.url), 'utf8')
const pathNamed = (name) => source.match(new RegExp(`${name} =\\s*'([^']+)'`))[1]
const LAND = pathNamed('LAND_PATH')
const FRANCE = pathNamed('FRANCE_PATH')

let value = 7
function random() {
    value = (value * 1664525 + 1013904223) % 4294967296
    return value / 4294967296
}
const between = (low, high) => low + (high - low) * random()

// A hill of a pen stroke and the shade on its lee side.
function hill(x, y, size) {
    const [w, h] = [size, size * between(0.55, 0.72)]
    return `<path d="M${x - w / 2} ${y}q${w * 0.18} ${-h * 1.05} ${w * 0.46} ${-h}q${w * 0.34} ${h * 0.1} ${w * 0.54} ${h}" fill="#dcc797"/>
        <path d="M${x - w * 0.02} ${y - h * 0.98}q${w * 0.1} ${h * 0.5} ${w * 0.02} ${h * 0.84}M${x + w * 0.14} ${y - h * 0.84}q${w * 0.1} ${h * 0.4} ${w * 0.06} ${h * 0.66}M${x + w * 0.28} ${y - h * 0.58}q${w * 0.06} ${h * 0.22} ${w * 0.05} ${h * 0.4}" opacity=".55"/>`
}

function hills(x, y, size, count) {
    return Array.from({ length: count }, (_, index) =>
        hill(x + index * size * 0.66, y + (index % 2) * size * 0.16, size * between(0.82, 1.1))
    ).join('')
}

function tree(x, y, size) {
    return `<path d="M${x} ${y}v${-size * 0.5}"/>
        <path d="M${x} ${y - size * 1.25}c${size * 0.5} ${size * 0.1} ${size * 0.52} ${size * 0.72} 0 ${size * 0.84}c${-size * 0.52} ${-size * 0.12} ${-size * 0.5} ${-size * 0.74} 0 ${-size * 0.84}z" fill="#b3b98a"/>`
}

function wood(x, y, size, places) {
    return places.map(([dx, dy]) => tree(x + dx * size, y + dy * size, size)).join('')
}

function tower(x, y, w, h, roof) {
    const t = w / 5
    const battlements = `M${x} ${y}v${-h}h${t}v${t}h${t}v${-t}h${t}v${t}h${t}v${-t}h${t}v${h}z`
    const top = roof
        ? `<path d="M${x - 1.5} ${y - h}L${x + w / 2} ${y - h - w * 1.15}L${x + w + 1.5} ${y - h}z" fill="#b9634a"/>`
        : ''
    return `<path d="${battlements}" fill="#f3e7c8"/>${top}<path d="M${x + w / 2} ${y - h * 0.62}v${h * 0.2}"/>`
}

function castle(x, y, size) {
    const s = size / 40
    return `${tower(x, y, 11 * s, 22 * s, true)}${tower(x + 29 * s, y, 11 * s, 22 * s, true)}
        <path d="M${x + 11 * s} ${y}v${-13 * s}h${3.6 * s}v${3 * s}h${3.6 * s}v${-3 * s}h${3.6 * s}v${3 * s}h${3.6 * s}v${-3 * s}h${3.6 * s}v${13 * s}z" fill="#f3e7c8"/>
        ${tower(x + 14 * s, y - 10 * s, 12 * s, 20 * s, false)}
        <path d="M${x + 17 * s} ${y}v${-5 * s}a${3 * s} ${3 * s} 0 0 1 ${6 * s} 0v${5 * s}" fill="${INK}" fill-opacity=".7"/>`
}

// A cog under sail, its bow to the right, or to the left when turned.
function ship(x, y, size, sail, turned = false) {
    const s = size / 60
    return `<g transform="translate(${x} ${y}) scale(${turned ? -s : s} ${s})">
        <path d="M-27 0c4 14 12 18 28 18s24-5 29-20l-10 3c-10 4-26 4-37 0z" fill="#a9734a"/>
        <path d="M-22 7c12 5 30 5 44 0M-18 13c10 3 26 3 36 0" opacity=".6"/>
        <path d="M0 2v-50"/>
        <path d="M-17-42c11-5 24-5 35 0c3 11 3 20-1 30c-11-4-23-4-33 0c-4-10-4-19-1-30z" fill="#f3e7c8"/>
        ${sail}
        <path d="M0-48l13-4l-3 4l3 4z" fill="#b9634a"/>
    </g>`
}

function serpent(x, y, size) {
    const s = size / 100
    return `<g transform="translate(${x} ${y}) scale(${s})" fill="#a9b98d">
        <path d="M-46 6c-2-14-8-22-16-24c7-1 13 1 17 6c1-5 5-9 10-10c-4 8-3 18 1 28z"/>
        <path d="M-26 8c0-26 30-26 30 0h-9c0-13-12-13-12 0z"/>
        <path d="M10 8c0-34 34-34 34 0h-10c0-18-14-18-14 0z"/>
        <path d="M50 8c-2-22 2-40 20-42c10-1 18 6 18 13c-5-2-9-1-13 1c4 2 8 2 12 1c-3 7-11 9-17 6c-7 3-9 11-8 21z"/>
        <path d="M70-34c-1-7 2-11 6-13c-1 5 0 9 3 13" />
        <circle cx="76" cy="-24" r="1.8" fill="${INK}"/>
        <path d="M-20-6q3-6 9-6M17-10q4-8 11-7" fill="none" opacity=".6"/>
    </g>`
}

function windRose(x, y, r) {
    const point = (angle, length, width, fill) => {
        const at = (a, d) => `${x + Math.sin(a) * d} ${y - Math.cos(a) * d}`
        return `<path d="M${x} ${y}L${at(angle - width, length * 0.3)}L${at(angle, length)}z" fill="${fill}"/>
            <path d="M${x} ${y}L${at(angle + width, length * 0.3)}L${at(angle, length)}z" fill="#f3e7c8"/>`
    }
    const quarter = Math.PI / 2
    return `<circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="none" opacity=".7"/>
        <circle cx="${x}" cy="${y}" r="${r * 0.64}" fill="none" opacity=".4"/>
        ${[0, 1, 2, 3].map((n) => point((n + 0.5) * quarter, r * 0.72, 0.42, '#6d8f86')).join('')}
        ${[0, 1, 2, 3].map((n) => point(n * quarter, r, 0.46, '#b9634a')).join('')}`
}

// Rows of waves across the sea, broken where the pen was lifted.
function waves() {
    let d = ''
    for (let row = 0; row * 21 < HEIGHT + 20; row++) {
        let x = between(-30, 0)
        while (x < WIDTH) {
            const crests = Math.round(between(2, 6))
            const y = row * 21 + between(-3, 3)
            d += `M${x.toFixed(1)} ${y.toFixed(1)}`
            for (let crest = 0; crest < crests; crest++) d += 'q6 -6 12 0t12 0'
            x += crests * 24 + between(16, 74)
        }
    }
    return d
}

const fleur =
    'M0-11c3.4 4 4.4 7 3 11c4-5 9-4 9 0c0 3-4 4-6 2c-.6 3-3 4-4.6 4l1.4 5h-5.6l1.4-5c-1.6 0-4-1-4.6-4c-2 2-6 1-6-2c0-4 5-5 9 0c-1.4-4-.4-7 3-11z'

// The cartouche the supply lies on: a sheet curling at both ends.
const SHEET = 'M640 30H900V252H640z'

const FURNITURE = `
<path d="M634 44H906V262H634z" fill="#2c463f" opacity=".5" filter="url(#soft6)"/>
<path d="${SHEET}" fill="#f0e2c0"/>
<rect x="640" y="30" width="260" height="222" filter="url(#bloom)" opacity=".36"/>
<path d="${SHEET}" fill="none" stroke="#b98e4c" stroke-width="16" filter="url(#soft6)" opacity=".5"/>
<g stroke="${INK}" stroke-width="1.6" filter="url(#pen)">
    <path d="M640 30V252M900 30V252"/>
    ${[22, 244].map((y) => `<rect x="630" y="${y}" width="280" height="17" rx="8.5" fill="#dcc591"/><path d="M638 ${y + 5.5}H902" stroke="#fbf3dc" stroke-width="3" opacity=".8"/><circle cx="630" cy="${y + 8.5}" r="6" fill="#b9634a"/><circle cx="910" cy="${y + 8.5}" r="6" fill="#b9634a"/>`).join('')}
</g>

<!-- The roll the order of the struggles is kept on, down the map's edge. -->
<path d="M4 8H124V996H4z" fill="#2c463f" opacity=".5" filter="url(#soft6)"/>
<path d="M6 8H118V992H6z" fill="#f0e2c0"/>
<rect x="6" y="8" width="112" height="984" filter="url(#bloom)" opacity=".36"/>
<path d="M6 8V992M118 8V992" stroke="#b98e4c" stroke-width="12" filter="url(#soft6)" opacity=".5"/>
<g stroke="${INK}" stroke-width="1.6" filter="url(#pen)">
    <path d="M6 8V992M118 8V992"/>
    ${[3, 983].map((y) => `<rect x="3" y="${y}" width="118" height="14" rx="7" fill="#dcc591"/><path d="M10 ${y + 4.5}H114" stroke="#fbf3dc" stroke-width="2.6" opacity=".8"/>`).join('')}
</g>`

// `furnished` lays out the supply and the order of the struggles on it.
const groundPage = (
    furnished
) => `<!doctype html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg"
    width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
<defs>
    <filter id="cloud" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".007 .009" numOctaves="4" seed="4"/>
        <feColorMatrix values="0 0 0 0 .16  0 0 0 0 .27  0 0 0 0 .24  1.5 0 0 0 -.52"/>
    </filter>
    <filter id="bloom" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".011" numOctaves="4" seed="11"/>
        <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .37  0 0 0 0 .16  1.3 0 0 0 -.52"/>
    </filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="2"/>
        <feColorMatrix values="0 0 0 0 .25  0 0 0 0 .17  0 0 0 0 .1  0 0 0 .9 -.42"/>
    </filter>
    <filter id="pen" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="9"/>
        <feDisplacementMap in="SourceGraphic" scale="3" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="soft6"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="soft14"><feGaussianBlur stdDeviation="14"/></filter>
    <clipPath id="land"><path d="${LAND}"/></clipPath>
    <clipPath id="france"><path d="${FRANCE}"/></clipPath>
    <pattern id="lilies" width="46" height="46" patternUnits="userSpaceOnUse" patternTransform="rotate(-14)">
        <path d="${fleur}" transform="translate(12 13) scale(.72)" fill="#d9b45c"/>
        <path d="${fleur}" transform="translate(35 36) scale(.72)" fill="#d9b45c"/>
    </pattern>
    <linearGradient id="roll"><stop stop-color="#b79a63"/><stop offset=".5" stop-color="#f4e8c9"/><stop offset="1" stop-color="#a98a54"/></linearGradient>
</defs>

<rect width="100%" height="100%" fill="#8fb1a3"/>
<rect width="100%" height="100%" filter="url(#cloud)" opacity=".55"/>
<g fill="none" stroke-linecap="round" filter="url(#pen)">
    <path d="${waves()}" stroke="#56796e" stroke-width="1.5" opacity=".55"/>
</g>
<!-- Shallows, and the lines a pen draws round a coast. -->
<path d="${LAND}${FRANCE}" fill="none" stroke="#c9d8c0" stroke-width="46" stroke-linejoin="round" filter="url(#soft14)" opacity=".75"/>
<g fill="none" stroke="#4d7066" stroke-linejoin="round">
    <path d="${LAND}${FRANCE}" stroke-width="23"/>
    <path d="${LAND}${FRANCE}" stroke="#a5c1b1" stroke-width="20.6"/>
    <path d="${LAND}${FRANCE}" stroke-width="12"/>
    <path d="${LAND}${FRANCE}" stroke="#b4ccba" stroke-width="9.4"/>
</g>

<path d="${LAND}" fill="#f0e2c0"/>
<g clip-path="url(#land)">
    <rect width="100%" height="100%" filter="url(#bloom)" opacity=".42"/>
    <path d="${LAND}" fill="none" stroke="#b98e4c" stroke-width="26" filter="url(#soft6)" opacity=".6"/>
    <path d="${LAND}" fill="none" stroke="#a87a3c" stroke-width="8" opacity=".35"/>
</g>

<path d="${FRANCE}" fill="#3f3d42"/>
<g clip-path="url(#france)">
    <rect width="100%" height="100%" fill="url(#lilies)" opacity=".3"/>
    <path d="${FRANCE}" fill="none" stroke="#17161a" stroke-width="22" filter="url(#soft6)" opacity=".7"/>
</g>

<g stroke="${INK}" stroke-width="1.5" fill="none" stroke-linejoin="round" stroke-linecap="round" filter="url(#pen)">
    <g opacity=".8">
        ${hills(232, 66, 30, 3)}${hills(238, 130, 26, 2)}${hills(232, 196, 22, 2)}${castle(506, 150, 34)}
        ${wood(470, 196, 15, [
            [0, 0],
            [0.9, 0.2],
            [1.8, -0.1]
        ])}
        ${hills(286, 420, 26, 2)}${castle(576, 330, 34)}${wood(300, 300, 15, [
            [0, 0],
            [0.9, 0.25]
        ])}${hills(556, 372, 24, 3)}
        ${hills(360, 486, 20, 2)}${wood(378, 610, 14, [
            [0, 0],
            [0.9, 0.1]
        ])}
        ${castle(690, 508, 32)}${wood(552, 606, 14, [
            [0, 0],
            [0.9, 0.2],
            [1.8, 0]
        ])}${hills(676, 604, 22, 3)}
        ${hills(204, 802, 24, 3)}${castle(272, 820, 30)}${hills(268, 716, 20, 1)}
        ${wood(590, 704, 14, [
            [0, 0],
            [0.9, 0.2],
            [0.4, 0.9]
        ])}
        ${castle(806, 738, 34)}${castle(772, 852, 32)}${wood(650, 870, 14, [
            [0, 0],
            [0.9, 0.1],
            [1.8, 0.1]
        ])}
        ${castle(600, 896, 28)}${hills(250, 966, 20, 2)}
    </g>
    <g opacity=".92">
        ${windRose(206, 512, 52)}
        ${ship(820, 372, 92, '<path d="M-19-27c12-4 26-4 38 0M-4-45c-2 11-2 21 0 32M7-45c2 11 2 21 0 32" stroke="#b9634a" stroke-width="3.4"/>')}
        ${serpent(838, 520, 92)}
        ${ship(168, 902, 52, `<path d="${fleur}" transform="translate(0 -27) scale(.9)" fill="${INK}"/>`, false)}
        ${serpent(176, 352, 70)}
    </g>
</g>

${furnished ? FURNITURE : ''}
<rect width="100%" height="100%" filter="url(#grain)" opacity=".5"/>
</svg>`

const TILE = 240
const vellum = `<!doctype html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}">
<defs>
    <filter id="bloom" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="${3 / TILE}" numOctaves="3" seed="5" stitchTiles="stitch"/>
        <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .37  0 0 0 0 .16  1.3 0 0 0 -.52"/>
    </filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="2" stitchTiles="stitch"/>
        <feColorMatrix values="0 0 0 0 .25  0 0 0 0 .17  0 0 0 0 .1  0 0 0 .9 -.42"/>
    </filter>
</defs>
<rect width="100%" height="100%" fill="#f0e2c0"/>
<rect width="100%" height="100%" filter="url(#bloom)" opacity=".3"/>
<rect width="100%" height="100%" filter="url(#grain)" opacity=".45"/>
</svg>`

const COVER = { width: 520, height: 680 }
const REGION_COLORS = {
    Moray: '#3c69aa',
    Strathclyde: '#4b494e',
    Lancaster: '#b8403a',
    Northumbria: '#dda62f',
    Gwynedd: '#b8403a',
    Warwick: '#3c69aa',
    Devon: '#3c69aa'
}
const gothic = await readFile(
    new URL('../src/lib/fonts/GrenzeGotisch-600.woff2', import.meta.url),
    'base64'
)
const regionPath = (region) => source.match(new RegExp(`\\[Region\\.${region}\\]:\\s*'([^']+)'`))[1]

// A crown lying where it fell.
const CROWN = `<g stroke="#4a2a10" stroke-width="5" stroke-linejoin="round">
    <ellipse cx="6" cy="76" rx="150" ry="22" fill="#1a0c06" fill-opacity=".45" stroke="none"/>
    <path d="M-118 44C-118 20 118 20 118 44V66C118 92-118 92-118 66Z" fill="#8a5c0c"/>
    <path d="M-118 52L-142-52L-82 2L-58-88L-14-4L0-110L14-4L58-88L82 2L142-52L118 52C100 78-100 78-118 52Z" fill="#e3ab2c"/>
    <path d="M-118 52L-142-52L-82 2L-58-88L-40-30C-52 8-52 40-44 68C-84 66-110 62-118 52Z" fill="#f6d274" stroke="none" opacity=".75"/>
    <path d="M-118 52L-142-52L-82 2L-58-88L-14-4L0-110L14-4L58-88L82 2L142-52L118 52" fill="none"/>
    <path d="M-120 42C-100 68 100 68 120 42L117 66C98 90-98 90-117 66Z" fill="#b9791a"/>
    ${[
        [-142, -56],
        [-58, -92],
        [0, -114],
        [58, -92],
        [142, -56]
    ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="#b5302a"/>`)
        .join('')}
    ${[
        [-74, 63, '#2d5da3'],
        [0, 70, '#b5302a'],
        [74, 63, '#2d5da3']
    ]
        .map(
            ([x, y, fill]) =>
                `<path d="M${x - 15} ${y}L${x} ${y - 11}L${x + 15} ${y}L${x} ${y + 11}Z" fill="${fill}" stroke-width="4"/>`
        )
        .join('')}
</g>`

const coverPage = (
    ground
) => `<!doctype html><body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg"
    width="${COVER.width}" height="${COVER.height}" viewBox="0 0 ${COVER.width} ${COVER.height}">
<style>@font-face { font-family: Gothic; src: url(data:font/woff2;base64,${gothic}); }
    text { font-family: Gothic; text-anchor: middle; }</style>
<defs>
    <pattern id="diaper" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M20 0L40 20L20 40L0 20z" fill="none" stroke="#f0cf78" stroke-opacity=".28" stroke-width="1.4"/>
        <path d="M20 16l4 4-4 4-4-4z" fill="#f0cf78" fill-opacity=".4"/>
    </pattern>
</defs>
<svg x="14" y="176" width="492" height="490" viewBox="150 214 738 735">
    <image href="${ground}" width="${WIDTH}" height="${HEIGHT}"/>
    ${Object.entries(REGION_COLORS)
        .map(
            ([region, fill]) => `<path d="${regionPath(region)}" fill="${fill}" fill-opacity=".8"/>`
        )
        .join('')}
    <path d="${pathNamed('BORDERS_PATH')}" fill="none" stroke="#33231a" stroke-width="5" stroke-linejoin="round"/>
    <path d="${LAND}" fill="none" stroke="#33231a" stroke-width="5" stroke-linejoin="round"/>
    <g transform="translate(570 738) rotate(-21) scale(1.22)">${CROWN}</g>
</svg>
<path d="M0 0H520V680H0ZM14 176V666H506V176Z" fill="#341519" fill-rule="evenodd"/>
<path d="M0 0H520V680H0ZM14 176V666H506V176Z" fill="url(#diaper)" fill-rule="evenodd"/>
<rect x="14" y="176" width="492" height="490" fill="none" stroke="#f0cf78" stroke-width="4"/>
<rect x="5" y="5" width="510" height="670" fill="none" stroke="#f0cf78" stroke-width="2"/>
<g font-size="112">
    <g fill="#16080a" stroke="#16080a" stroke-width="10" stroke-linejoin="round">
        <text x="260" y="82">The King</text><text x="260" y="162">Is Dead</text>
    </g>
    <g fill="#f7ecd2"><text x="260" y="82">The King</text><text x="260" y="162">Is Dead</text></g>
</g>
</svg>`

async function paint(browser, { html, width, height, density, quality }) {
    const context = await browser.newContext({
        viewport: { width, height },
        deviceScaleFactor: density
    })
    const tab = await context.newPage()
    await tab.setContent(html)
    await tab.evaluate(() => document.fonts.ready)
    await tab.waitForTimeout(200)
    const shot = await tab.screenshot({ type: 'png' })
    const url = await tab.evaluate(
        async ({ base64, quality }) => {
            const image = new Image()
            image.src = `data:image/png;base64,${base64}`
            await image.decode()
            const canvas = document.createElement('canvas')
            canvas.width = image.width
            canvas.height = image.height
            canvas.getContext('2d').drawImage(image, 0, 0)
            return canvas.toDataURL('image/webp', quality)
        },
        { base64: shot.toString('base64'), quality }
    )
    await context.close()
    return url
}

function save(name, url) {
    const file = new URL(`../src/lib/images/${name}.webp`, import.meta.url)
    return writeFile(file, Buffer.from(url.split(',')[1], 'base64'))
}

const browser = await chromium.launch()
try {
    const map = { width: WIDTH, height: HEIGHT, density: DENSITY, quality: 0.82 }
    await save('ground', await paint(browser, { ...map, html: groundPage(true) }))
    await save(
        'vellum',
        await paint(browser, { html: vellum, width: TILE, height: TILE, density: 1, quality: 0.8 })
    )
    const bare = await paint(browser, { ...map, html: groundPage(false), quality: 1 })
    await save(
        'king-is-dead-cover',
        await paint(browser, { ...COVER, html: coverPage(bare), density: 1, quality: 0.86 })
    )
} finally {
    await browser.close()
}
