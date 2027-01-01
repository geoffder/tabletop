<script lang="ts">
    import { type Outcome, UNSTABLE } from '@tabletop/king-is-dead'
    import { BANNER, BANNER_CHARGES, FLEUR_PATH, TINCTURES } from '$lib/board/heraldry.js'

    // The banner raised over a region a struggle has decided: a faction's, or the French king's over
    // one nobody holds.
    let { outcome }: { outcome: Outcome } = $props()

    const uid = $props.id()
    const { field, deep, dark, charge } = $derived(TINCTURES[outcome])
</script>

<clipPath id={uid}><path d={BANNER.within}></path></clipPath>
<path d={BANNER.cloth} transform="translate(4 6)" fill="#2b1c10" fill-opacity="0.32"></path>
<path d={BANNER.cloth} fill="#fbf1d8" stroke={dark} stroke-width="2" stroke-linejoin="round"></path>
<g clip-path={`url(#${uid})`}>
    <path d={BANNER.within} fill={field}></path>
    {#if outcome === UNSTABLE}
        <path d={FLEUR_PATH} transform="translate(0 -6) scale(1.22)" fill={charge}></path>
    {:else}
        {@const { d, stroke } = BANNER_CHARGES[outcome]}
        <path {d} fill="none" stroke={charge} stroke-width={stroke}></path>
    {/if}
    <path d={BANNER.folds} fill={deep} fill-opacity="0.34"></path>
</g>
<path d="M-35-38H35" stroke="#4a2a10" stroke-width="6.4" stroke-linecap="round"></path>
<path d="M-35-38.6H35" stroke="#b98a55" stroke-width="3" stroke-linecap="round"></path>
{#each [-37, 37] as x (x)}
    <circle cx={x} cy="-38" r="4.4" fill="#ecb431" stroke="#4a2a10" stroke-width="1.6"></circle>
{/each}
