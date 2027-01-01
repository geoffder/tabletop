<script lang="ts">
    import type { Figure } from '$lib/board/heraldry.js'
    import { trial } from '$lib/trial/pieces.svelte.js'
    import Crest from './Crest.svelte'
    import Cube from './Cube.svelte'

    let { figure, shadow = true }: { figure: Figure; shadow?: boolean } = $props()
</script>

{#if trial.pieces === 'cubes'}<Cube {figure} {shadow} />{:else}<Crest {figure} {shadow} />{/if}
