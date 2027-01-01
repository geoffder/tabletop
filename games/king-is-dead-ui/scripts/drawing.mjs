// What the map, the cover and the cards are drawn with alike, and how a page of it becomes an image.

export const INK = '#4a3423'

let value = 7
export function random() {
    value = (value * 1664525 + 1013904223) % 4294967296
    return value / 4294967296
}
export const between = (low, high) => low + (high - low) * random()

// A hill of a pen stroke and the shade on its lee side.
function hill(x, y, size) {
    const [w, h] = [size, size * between(0.55, 0.72)]
    return `<path d="M${x - w / 2} ${y}q${w * 0.18} ${-h * 1.05} ${w * 0.46} ${-h}q${w * 0.34} ${h * 0.1} ${w * 0.54} ${h}" fill="#dcc797"/>
        <path d="M${x - w * 0.02} ${y - h * 0.98}q${w * 0.1} ${h * 0.5} ${w * 0.02} ${h * 0.84}M${x + w * 0.14} ${y - h * 0.84}q${w * 0.1} ${h * 0.4} ${w * 0.06} ${h * 0.66}M${x + w * 0.28} ${y - h * 0.58}q${w * 0.06} ${h * 0.22} ${w * 0.05} ${h * 0.4}" opacity=".55"/>`
}

export function hills(x, y, size, count) {
    return Array.from({ length: count }, (_, index) =>
        hill(x + index * size * 0.66, y + (index % 2) * size * 0.16, size * between(0.82, 1.1))
    ).join('')
}

function tree(x, y, size) {
    return `<path d="M${x} ${y}v${-size * 0.5}"/>
        <path d="M${x} ${y - size * 1.25}c${size * 0.5} ${size * 0.1} ${size * 0.52} ${size * 0.72} 0 ${size * 0.84}c${-size * 0.52} ${-size * 0.12} ${-size * 0.5} ${-size * 0.74} 0 ${-size * 0.84}z" fill="#b3b98a"/>`
}

export function wood(x, y, size, places) {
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

export function castle(x, y, size) {
    const s = size / 40
    return `${tower(x, y, 11 * s, 22 * s, true)}${tower(x + 29 * s, y, 11 * s, 22 * s, true)}
        <path d="M${x + 11 * s} ${y}v${-13 * s}h${3.6 * s}v${3 * s}h${3.6 * s}v${-3 * s}h${3.6 * s}v${3 * s}h${3.6 * s}v${-3 * s}h${3.6 * s}v${13 * s}z" fill="#f3e7c8"/>
        ${tower(x + 14 * s, y - 10 * s, 12 * s, 20 * s, false)}
        <path d="M${x + 17 * s} ${y}v${-5 * s}a${3 * s} ${3 * s} 0 0 1 ${6 * s} 0v${5 * s}" fill="${INK}" fill-opacity=".7"/>`
}

// A crown about 300 wide, its middle at 0,0.
export const CROWN = `<g stroke="#4a2a10" stroke-width="5" stroke-linejoin="round">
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

export async function paint(browser, { html, width, height, density, quality }) {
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
