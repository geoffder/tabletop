<script lang="ts">
    import type { Faction } from '@tabletop/king-is-dead'
    import { CHARGES, SHIELD_PATH, TINCTURES } from '$lib/board/heraldry.js'

    // A follower's shield about its own middle, for drawing inside an SVG.
    let { faction, shadow = true }: { faction: Faction; shadow?: boolean } = $props()

    const { field, dark, light, charge } = $derived(TINCTURES[faction])
</script>

{#if shadow}
    <path d={SHIELD_PATH} transform="translate(2 3.4)" fill="#2b1c10" fill-opacity="0.42"></path>
{/if}
<path d={SHIELD_PATH} fill={field}></path>
<path d={CHARGES[faction]} fill={charge}></path>
<path d="M-15.6-18.6H15.6" stroke={light} stroke-width="1.8" fill="none"></path>
<path d={SHIELD_PATH} fill="none" stroke={dark} stroke-width="2.2" stroke-linejoin="round"></path>
