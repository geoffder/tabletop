<script lang="ts">
    import { StickColor } from '@tabletop/minoa'
    import { LOOK_SHEET, PIECE_LOOKS } from '$lib/board/stickLooks.js'
    import { loadLookSheet, lookSheetReady } from '$lib/board/lookSheet.svelte.js'

    // A stick's piece, small, for cards: the board's own look of a wall, or of a gate in the
    // player's colour, lying across, its part of the looks' sheet. `size` is its width.
    let { color, size = 30 }: { color: StickColor; size?: number } = $props()
    const look = $derived(
        PIECE_LOOKS[color === StickColor.Black ? 'wall-black-0' : `gate-${color.toLowerCase()}-0`]
    )
    // Pixels per board unit.
    const scale = $derived(look === undefined ? 0 : size / look.width)
</script>

{#if look !== undefined}
    <span
        class="look-icon"
        style:width="{size}px"
        style:height="{look.height * scale}px"
        aria-hidden="true"
        {@attach loadLookSheet}
    >
        {#if lookSheetReady()}
            <span
                class="look"
                style:background-image="url('{LOOK_SHEET.url}')"
                style:background-size="{LOOK_SHEET.width * scale}px {LOOK_SHEET.height * scale}px"
                style:background-position="{-look.sheetX * scale}px {-look.sheetY * scale}px"
            ></span>
        {/if}
    </span>
{/if}

<style>
    .look-icon {
        position: relative;
        display: inline-block;
        flex-shrink: 0;
    }

    .look {
        position: absolute;
        inset: 0;
        background-repeat: no-repeat;
    }
</style>
