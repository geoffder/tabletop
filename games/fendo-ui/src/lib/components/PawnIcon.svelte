<script lang="ts">
    import type { PawnColor } from '@tabletop/fendo'
    import { pawnLook } from '$lib/board/looks.js'
    import { PIECE_LOOKS } from '$lib/board/pieceLooks.js'
    import { CELL } from '$lib/board/view.js'
    import { LOOK_SHEET } from '$lib/board/pieceLooks.js'
    import LookImage from './LookImage.svelte'

    // A pawn as the board draws it from the near side, for the cards and the history.
    let { color }: { color: PawnColor } = $props()

    const look = $derived(pawnLook(color, false))
    const unit = CELL / LOOK_SHEET.perSquare
    const box = $derived.by(() => {
        const part = PIECE_LOOKS[look]
        return `${part.x * unit} ${part.y * unit} ${part.width * unit} ${part.height * unit}`
    })
</script>

<svg viewBox={box} class="pawn-icon" aria-hidden="true">
    <LookImage {look} />
</svg>

<style>
    .pawn-icon {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
    }
</style>
