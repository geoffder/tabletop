<script lang="ts">
    import type { PyramidSize } from '@tabletop/gnostica'
    import {
        drawPyramid,
        pyramidSlots,
        type PyramidColor,
        type PyramidPose
    } from '$lib/board/pyramid.js'
    import type { BoardView } from '$lib/board/view.js'

    let {
        color,
        size,
        pose,
        view,
        shadow = true
    }: {
        color: PyramidColor
        size: PyramidSize
        pose: PyramidPose
        view: BoardView
        shadow?: boolean
    } = $props()

    const drawing = $derived(drawPyramid(view, color, size, pose))
    const slots = $derived(pyramidSlots(drawing, color, false))
</script>

<g class="pyramid">
    {#if shadow}
        <polygon class="shadow" points={drawing.shadow}></polygon>
    {/if}
    {#each slots as slot, index (index)}
        {#if slot.tag === 'polygon'}
            <polygon {...slot.attrs}></polygon>
        {:else if slot.tag === 'path'}
            <path {...slot.attrs}></path>
        {:else}
            <circle {...slot.attrs}></circle>
        {/if}
    {/each}
</g>

<style>
    .shadow {
        fill: rgb(10 5 20 / 0.32);
    }
</style>
