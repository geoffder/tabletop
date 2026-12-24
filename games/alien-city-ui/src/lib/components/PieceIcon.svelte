<script lang="ts">
    import { StructureKind, type Guild, type Side } from '@tabletop/alien-city'
    import { LOOK_SHEET, PIECE_LOOKS } from '$lib/board/pieceLooks.js'
    import { capLook, domeLook, towerLook } from '$lib/board/looks.js'
    import { CELL, TILTED_VIEW } from '$lib/board/view.js'
    import { decodeImage } from '$lib/board/decodedImages.svelte.js'
    import LookImage from './LookImage.svelte'

    // A structure as the board shows it tilted, from the same looks: a tower, with its cap if
    // `capped`; a cap; or a dome, its glass on the panels' ceramic. `height` is a tower's, in
    // pixels; a cap or a dome alone is drawn smaller, as it stands lower, and the width follows.
    let {
        kind,
        color,
        capped,
        height = 24
    }: {
        kind: StructureKind | 'cap'
        color: Guild | Side
        capped?: Side
        height?: number
    } = $props()

    void decodeImage(LOOK_SHEET.url)

    const SHARE = { [StructureKind.Tower]: 1, [StructureKind.Dome]: 0.72, cap: 0.8 }
    const shown = $derived(Math.round(height * SHARE[kind]))

    const looks = $derived.by(() => {
        if (kind === 'cap') return [capLook(color as Side, TILTED_VIEW)]
        if (kind === StructureKind.Dome) return [domeLook(color as Guild, 'panel', TILTED_VIEW)]
        const tower = towerLook(color as Guild, TILTED_VIEW)
        return capped === undefined ? [tower] : [tower, capLook(capped, TILTED_VIEW)]
    })

    // The looks' bounds together, in board units about the piece's anchor.
    const box = $derived.by(() => {
        const unit = CELL / LOOK_SHEET.perSquare
        const parts = looks.map((name) => PIECE_LOOKS[name]).filter((part) => part !== undefined)
        const left = Math.min(...parts.map((part) => part.x))
        const top = Math.min(...parts.map((part) => part.y))
        const right = Math.max(...parts.map((part) => part.x + part.width))
        const bottom = Math.max(...parts.map((part) => part.y + part.height))
        return {
            x: left * unit,
            y: top * unit,
            width: (right - left) * unit,
            height: (bottom - top) * unit
        }
    })
</script>

<svg
    class="piece-icon"
    viewBox="{box.x} {box.y} {box.width} {box.height}"
    width={(box.width / box.height) * shown}
    height={shown}
    aria-hidden="true"
>
    {#each looks as look (look)}
        <LookImage {look} />
    {/each}
</svg>

<style>
    .piece-icon {
        display: inline-block;
        flex-shrink: 0;
        vertical-align: -0.25em;
        overflow: visible;
    }
</style>
