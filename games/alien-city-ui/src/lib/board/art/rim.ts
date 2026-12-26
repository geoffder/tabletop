import type { Raster } from './noise.js'

// A piece's light edge, for drawing it on the dark glass of the cards and on the table: its
// outline grown by `RIM` pixels of the sheet and filled pale, laid behind the piece, so a black
// cap or a black dome shows against the dark. An image, as the phone needs, not a live filter.
const RIM = 3
const RIM_COLOR = [228, 234, 246] as const
const RIM_OPACITY = 0.85

export function rimRaster(piece: Raster): Raster {
    const pad = RIM + 1
    const width = piece.width + 2 * pad
    const height = piece.height + 2 * pad
    const rgba = new Uint8ClampedArray(width * height * 4)
    // Each pixel of the disc within the reach, weighed so its edge is smooth.
    const disc: { dx: number; dy: number; weight: number }[] = []
    for (let dy = -pad; dy <= pad; dy++) {
        for (let dx = -pad; dx <= pad; dx++) {
            const weight = Math.min(1, Math.max(0, RIM + 0.5 - Math.hypot(dx, dy)))
            if (weight > 0) disc.push({ dx, dy, weight })
        }
    }
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            let alpha = 0
            for (const { dx, dy, weight } of disc) {
                const px = x - pad + dx
                const py = y - pad + dy
                if (px < 0 || py < 0 || px >= piece.width || py >= piece.height) continue
                const reach = (piece.rgba[(py * piece.width + px) * 4 + 3] / 255) * weight
                if (reach > alpha) alpha = reach
            }
            const at = (y * width + x) * 4
            rgba[at] = RIM_COLOR[0]
            rgba[at + 1] = RIM_COLOR[1]
            rgba[at + 2] = RIM_COLOR[2]
            rgba[at + 3] = Math.round(alpha * RIM_OPACITY * 255)
        }
    }
    return { width, height, rgba, anchorX: piece.anchorX + pad, anchorY: piece.anchorY + pad }
}
