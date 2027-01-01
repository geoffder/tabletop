<script lang="ts">
    import { type Outcome, UNSTABLE } from '@tabletop/king-is-dead'
    import { BANNER_CHARGES, FLEUR_PATH, TINCTURES } from '$lib/board/heraldry.js'

    // The banner raised over a region a struggle has decided: a faction's, or the French king's over
    // one nobody holds.
    let { outcome }: { outcome: Outcome } = $props()

    const uid = $props.id()
    const { field, deep, dark, charge } = $derived(TINCTURES[outcome])
    const CLOTH = 'M-28-37H28V41L14 29L0 41L-14 29L-28 41Z'
    const WITHIN = 'M-24.6-37H24.6V33.8L14 24.6L0 36.6L-14 24.6L-24.6 33.8Z'
    // Two folds fall from the pole.
    const FOLDS = 'M-24.6-37H-13V25.4L-14 24.6L-24.6 33.8ZM8-37H24.6V33.8L14 24.6L8 29.7Z'
</script>

<clipPath id={uid}><path d={WITHIN}></path></clipPath>
<path d={CLOTH} transform="translate(4 6)" fill="#2b1c10" fill-opacity="0.32"></path>
<path d={CLOTH} fill="#fbf1d8" stroke={dark} stroke-width="2" stroke-linejoin="round"></path>
<g clip-path={`url(#${uid})`}>
    <path d={WITHIN} fill={field}></path>
    {#if outcome === UNSTABLE}
        <path d={FLEUR_PATH} transform="translate(0 -5) scale(1.45)" fill={charge}></path>
    {:else}
        {@const { d, stroke } = BANNER_CHARGES[outcome]}
        <path {d} fill="none" stroke={charge} stroke-width={stroke}></path>
    {/if}
    <path d={FOLDS} fill={deep} fill-opacity="0.34"></path>
</g>
<path d="M-35-38H35" stroke="#4a2a10" stroke-width="6.4" stroke-linecap="round"></path>
<path d="M-35-38.6H35" stroke="#b98a55" stroke-width="3" stroke-linecap="round"></path>
{#each [-37, 37] as x (x)}
    <circle cx={x} cy="-38" r="4.4" fill="#ecb431" stroke="#4a2a10" stroke-width="1.6"></circle>
{/each}
