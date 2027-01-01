<script lang="ts">
    import type { Faction } from '@tabletop/king-is-dead'
    import { CHARGES, CREST, TINCTURES } from '$lib/board/heraldry.js'

    // A follower's crest about its own middle, for drawing inside an SVG.
    let { faction, shadow = true }: { faction: Faction; shadow?: boolean } = $props()

    const { field, deep, dark, charge, chargeShade } = $derived(TINCTURES[faction])
</script>

{#if shadow}
    <path d={CREST.edge} transform="translate(2 3.4)" fill="#2b1c10" fill-opacity="0.3"></path>
{/if}
<path d={CREST.edge} fill="#fbf1d8" stroke={dark} stroke-width="1.7" stroke-linejoin="round"></path>
<path d={CREST.field} fill={field}></path>
<path d={CREST.shade} fill={deep}></path>
<path d={CHARGES[faction].whole} fill={charge}></path>
<path d={CHARGES[faction].shade} fill={chargeShade}></path>
