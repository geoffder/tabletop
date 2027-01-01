<script lang="ts">
    import { CUBE_PAINTS, type Figure } from '$lib/board/heraldry.js'
    import { FACTIONS } from '@tabletop/king-is-dead'

    // The light on every cube on the table, kept once for all of them.
    const figures: Figure[] = [...FACTIONS, 'any']
</script>

<svg width="0" height="0" aria-hidden="true">
    <defs>
        <radialGradient id="kd-cube-shadow">
            <stop offset="0.45" stop-color="#2b1c10" stop-opacity="0.5"></stop>
            <stop offset="1" stop-color="#2b1c10" stop-opacity="0"></stop>
        </radialGradient>
        {#each figures as figure (figure)}
            {@const { top, left, right } = CUBE_PAINTS[figure]}
            {#each [{ face: 'top', stops: top, x2: 1 }, { face: 'left', stops: left, x2: 0 }, { face: 'right', stops: right, x2: 0 }] as { face, stops, x2 } (face)}
                <linearGradient id={`kd-cube-${figure}-${face}`} x1="0" y1="0" {x2} y2="1">
                    <stop stop-color={stops[0]}></stop>
                    <stop offset="1" stop-color={stops[1]}></stop>
                </linearGradient>
            {/each}
        {/each}
    </defs>
</svg>

<style>
    svg {
        position: absolute;
    }
</style>
