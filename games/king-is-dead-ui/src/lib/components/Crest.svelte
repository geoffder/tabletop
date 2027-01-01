<script lang="ts">
    import { BARE, CHARGES, CREST, type Figure, TINCTURES } from '$lib/board/heraldry.js'

    // A follower's crest about its own middle, for drawing inside an SVG.
    let { figure, shadow = true }: { figure: Figure; shadow?: boolean } = $props()

    const paint = $derived(figure === 'any' ? BARE : TINCTURES[figure])
</script>

{#if shadow}
    <path d={CREST.edge} transform="translate(2 3.4)" fill="#2b1c10" fill-opacity="0.3"></path>
{/if}
<path d={CREST.edge} fill="#fbf1d8" stroke={paint.dark} stroke-width="1.7" stroke-linejoin="round"
></path>
<path d={CREST.field} fill={paint.field}></path>
<path d={CREST.shade} fill={paint.deep}></path>
{#if figure !== 'any'}
    <path d={CHARGES[figure].whole} fill={TINCTURES[figure].charge}></path>
    <path d={CHARGES[figure].shade} fill={TINCTURES[figure].chargeShade}></path>
{/if}
