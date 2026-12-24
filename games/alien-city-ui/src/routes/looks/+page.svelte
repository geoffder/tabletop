<script lang="ts">
    // Draws every look for scripts/render-looks.mjs to save (`window.alienCityLooks`): with
    // `?part=pieces`, `domes`, `domes-flat`, `tiles` or `boards`, only that share of them, so the
    // script can draw them side by side. Each look shows as it is drawn, large on a checkerboard.
    import {
        boardLooks,
        domeLooks,
        pieceLooks,
        tileLooks,
        type Look
    } from '$lib/board/art/catalog.js'
    import type { Raster } from '$lib/board/art/noise.js'
    import { CELL, FLAT_VIEW, TILTED_VIEW, type BoardView } from '$lib/board/view.js'
    import { GUILDS, type Guild } from '@tabletop/alien-city'
    import { domeRaster, GLASS_STYLES, type GlassColor } from '$lib/board/art/glass.js'
    import { habitatRaster, HABITAT_STYLES } from '$lib/board/art/habitat.js'
    import { tileRaster } from '$lib/board/art/city.js'
    import { drawPyramid, paintPyramid } from '$lib/board/art/pyramid.js'
    import { PyramidSize } from '$lib/board/geometry.js'

    const PARTS: Record<string, () => Generator<Look>> = {
        pieces: pieceLooks,
        domes: () => domeLooks(TILTED_VIEW),
        'domes-flat': () => domeLooks(FLAT_VIEW),
        tiles: tileLooks,
        boards: boardLooks
    }
    Reflect.set(window, 'alienCityParts', Object.keys(PARTS))

    const params = new URL(window.location.href).searchParams
    const part = params.get('part')
    const only = params.get('only')
    const zoom = Number(params.get('zoom') ?? 1)
    const compare = params.has('compare')

    let status = $state('drawing')
    let shown: { name: string; url: string; width: number; height: number }[] = $state([])

    function canvasOf(raster: Raster): HTMLCanvasElement {
        const canvas = document.createElement('canvas')
        canvas.width = raster.width
        canvas.height = raster.height
        const context = canvas.getContext('2d')
        if (context === null) throw Error('No canvas')
        context.putImageData(
            new ImageData(Uint8ClampedArray.from(raster.rgba), raster.width, raster.height),
            0,
            0
        )
        return canvas
    }

    function base64(bytes: Uint8ClampedArray): string {
        let text = ''
        for (let i = 0; i < bytes.length; i += 0x8000) {
            text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
        }
        return btoa(text)
    }

    const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 0))

    async function drawAll() {
        const looks: Look[] = []
        const parts = Object.entries(PARTS).filter(([key]) => part === null || part === key)
        for (const [, share] of parts) {
            for (const look of share()) {
                if (only !== null && !look.name.includes(only)) continue
                looks.push(look)
                shown = [
                    ...shown,
                    {
                        name: look.name,
                        url: canvasOf(look.raster).toDataURL(),
                        width: look.raster.width,
                        height: look.raster.height
                    }
                ]
                await nextFrame()
            }
        }
        const isBoard = part === 'boards'
        Reflect.set(window, 'alienCityLooks', {
            looks: looks.map(({ name, raster }) =>
                isBoard
                    ? { name, dataUrl: canvasOf(raster).toDataURL('image/webp', 0.88) }
                    : {
                          name,
                          width: raster.width,
                          height: raster.height,
                          anchorX: raster.anchorX,
                          anchorY: raster.anchorY,
                          rgba: base64(raster.rgba)
                      }
            )
        })
        status = 'ready'
    }

    // A tile of each guild with its dome and a tower standing on it, in each glass style, as the
    // board composes them, for choosing between the styles.
    const COMPARE_PIXELS = 4
    function composed(view: BoardView, guild: Guild, style: string): string {
        const tile = tileRaster(view, guild, COMPARE_PIXELS)
        const canvas = canvasOf(tile)
        const context = canvas.getContext('2d')
        if (context === null) throw Error('No canvas')
        const lotAt = (column: number, row: number) => ({
            x: (column + 0.5) * CELL * COMPARE_PIXELS,
            y: (2 - row - 0.5) * CELL * view.tilt * COMPARE_PIXELS
        })
        const color: GlassColor = guild
        for (const [column, row] of [
            [0, 1],
            [1, 0]
        ]) {
            const dome =
                style in HABITAT_STYLES
                    ? habitatRaster(view, color, guild, COMPARE_PIXELS, HABITAT_STYLES[style])
                    : domeRaster(view, color, guild, COMPARE_PIXELS, GLASS_STYLES[style])
            const at = lotAt(column, row)
            context.drawImage(canvasOf(dome), at.x - dome.anchorX, at.y - dome.anchorY)
        }
        if (guild !== 'black') {
            const at = lotAt(1, 1)
            context.save()
            context.translate(at.x, at.y)
            context.scale(COMPARE_PIXELS, COMPARE_PIXELS)
            paintPyramid(context, drawPyramid(view, guild, PyramidSize.Large, 0), guild)
            context.restore()
        }
        return canvas.toDataURL()
    }

    async function drawCompare() {
        const styles = { ...GLASS_STYLES, ...HABITAT_STYLES }
        const wanted = (params.get('styles') ?? 'bead,jewel,bubble').split(',')
        const views = params.has('tilted') ? [TILTED_VIEW] : [TILTED_VIEW, FLAT_VIEW]
        for (const style of Object.keys(styles).filter((key) => wanted.includes(key))) {
            for (const view of views) {
                for (const guild of GUILDS) {
                    const url = composed(view, guild, style)
                    shown = [
                        ...shown,
                        {
                            name: `${styles[style].label} ${guild}${view.flat ? ' flat' : ''}`,
                            url,
                            width: 2 * CELL * COMPARE_PIXELS,
                            height: 2 * CELL * view.tilt * COMPARE_PIXELS
                        }
                    ]
                    await nextFrame()
                }
            }
        }
        status = 'ready'
    }

    void (compare ? drawCompare() : drawAll())
</script>

<main data-status={status}>
    <p>{status}: {shown.length} looks</p>
    <div class="looks">
        {#each shown as look (look.name)}
            <figure>
                <img
                    src={look.url}
                    alt={look.name}
                    width={look.width * zoom}
                    height={look.height * zoom}
                />
                <figcaption>{look.name}</figcaption>
            </figure>
        {/each}
    </div>
</main>

<style>
    main {
        padding: 12px;
        background: #2b2f38;
        color: #eee;
        font: 12px sans-serif;
    }

    .looks {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-items: flex-end;
    }

    figure {
        margin: 0;
    }

    img {
        display: block;
        background: repeating-conic-gradient(#8a8f99 0 25%, #a7acb6 0 50%) 0 0 / 16px 16px;
        image-rendering: auto;
    }
</style>
