<script lang="ts">
    import { type Outcome, UNSTABLE } from '@tabletop/king-is-dead'
    import { CHARGES, FLEUR_PATH, TINCTURES } from '$lib/board/heraldry.js'

    // The banner raised over a region a struggle has decided: a faction's, or the French king's over
    // one nobody holds.
    let { outcome }: { outcome: Outcome } = $props()

    const { field, dark, light, charge } = $derived(TINCTURES[outcome])
    const CLOTH = 'M-29-37H29V26L19.3 41L9.7 26L0 41L-9.7 26L-19.3 41L-29 26Z'
</script>

<path d={CLOTH} transform="translate(5 7)" fill="#2b1c10" fill-opacity="0.35"></path>
<path d={CLOTH} fill={field}></path>
{#if outcome === UNSTABLE}
    <path d={FLEUR_PATH} transform="translate(0 -4) scale(1.5)" fill={charge}></path>
{:else}
    <path d={CHARGES[outcome]} transform="translate(0 -3) scale(1.28)" fill={charge}></path>
{/if}
<path d="M-29-31H29" stroke={light} stroke-width="3" fill="none"></path>
<path d={CLOTH} fill="none" stroke={dark} stroke-width="2.6" stroke-linejoin="round"></path>
<path d="M-36-39H36" stroke="#5f3c1f" stroke-width="5.5" stroke-linecap="round"></path>
<path d="M-35-40H35" stroke="#b98a55" stroke-width="1.6" stroke-linecap="round"></path>
<circle cx="-37" cy="-39" r="4" fill="#d9a93a" stroke="#5f3c1f" stroke-width="1.4"></circle>
<circle cx="37" cy="-39" r="4" fill="#d9a93a" stroke="#5f3c1f" stroke-width="1.4"></circle>
