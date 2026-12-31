// Draws the table's three grounds (pale slip, fired clay, black glaze) as seamless tiles in
// src/lib/images. Run with `pnpm run render-textures` after changing them.
import { writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const SIZE = 320

const GROUNDS = {
    slip: {
        base: [236, 222, 192],
        cloud: 9,
        grain: 5,
        specks: 130,
        speck: [150, 104, 62],
        cracks: 16
    },
    clay: {
        base: [190, 102, 56],
        cloud: 11,
        grain: 7,
        specks: 150,
        speck: [120, 54, 26],
        cracks: 0
    },
    glaze: { base: [30, 22, 19], cloud: 5, grain: 2.4, specks: 24, speck: [92, 58, 40], cracks: 0 }
}

function draw({ size, ground, seed }) {
    let value = seed
    const random = () => {
        value = (value * 1664525 + 1013904223) % 4294967296
        return value / 4294967296
    }
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const context = canvas.getContext('2d')
    // Waves that repeat across the tile, so its edges meet.
    const waves = Array.from({ length: 26 }, () => ({
        across: Math.round((random() - 0.5) * 9),
        down: Math.round((random() - 0.5) * 9),
        phase: random() * Math.PI * 2,
        weight: random()
    }))
    const total = waves.reduce((sum, wave) => sum + wave.weight, 0)
    const image = context.createImageData(size, size)
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const cloud = waves.reduce(
                (sum, { across, down, phase, weight }) =>
                    sum + weight * Math.sin(((across * x + down * y) / size) * Math.PI * 2 + phase),
                0
            )
            const shade = (cloud / total) * ground.cloud * 3.4 + (random() - 0.5) * 2 * ground.grain
            const at = (y * size + x) * 4
            ground.base.forEach((channel, index) => (image.data[at + index] = channel + shade))
            image.data[at + 3] = 255
        }
    }
    context.putImageData(image, 0, 0)
    // Each mark is drawn on every tile round the edge it may cross.
    const everywhere = (paint) => {
        for (const dx of [-size, 0, size]) {
            for (const dy of [-size, 0, size]) {
                context.save()
                context.translate(dx, dy)
                paint()
                context.restore()
            }
        }
    }
    for (let index = 0; index < ground.specks; index++) {
        const [x, y, r, alpha] = [
            random() * size,
            random() * size,
            0.4 + random() ** 3 * 1.7,
            0.1 + random() * 0.3
        ]
        everywhere(() => {
            context.fillStyle = `rgb(${ground.speck.join(' ')} / ${alpha})`
            context.beginPath()
            context.arc(x, y, r, 0, Math.PI * 2)
            context.fill()
        })
    }
    for (let index = 0; index < ground.cracks; index++) {
        const points = [[random() * size, random() * size]]
        let heading = random() * Math.PI * 2
        for (let step = 0; step < 7; step++) {
            heading += (random() - 0.5) * 1.3
            const [x, y] = points.at(-1)
            points.push([x + Math.cos(heading) * 13, y + Math.sin(heading) * 13])
        }
        everywhere(() => {
            context.strokeStyle = 'rgb(140 104 66 / 0.17)'
            context.lineWidth = 0.8
            context.beginPath()
            points.forEach(([x, y]) => context.lineTo(x, y))
            context.stroke()
        })
    }
    return canvas.toDataURL('image/webp', 0.82)
}

const browser = await chromium.launch()
try {
    const page = await browser.newPage()
    for (const [index, [name, ground]] of Object.entries(GROUNDS).entries()) {
        const url = await page.evaluate(draw, { size: SIZE, ground, seed: 41 + index * 7 })
        const file = new URL(`../src/lib/images/${name}.webp`, import.meta.url)
        await writeFile(file, Buffer.from(url.split(',')[1], 'base64'))
    }
} finally {
    await browser.close()
}
