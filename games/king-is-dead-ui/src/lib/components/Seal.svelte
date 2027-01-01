<script lang="ts">
    import type { Outcome } from '@tabletop/king-is-dead'
    import { TINCTURES } from '$lib/board/heraldry.js'
    import Numeral from './Numeral.svelte'

    // A region's place in the order of the struggles, in the wax of whoever would win it now: grey
    // while it is level. A lock shows its place cannot be traded.
    let {
        place,
        leader,
        fixed = false,
        contested = false
    }: { place: number; leader: Outcome; fixed?: boolean; contested?: boolean } = $props()

    const { field, dark, light, charge } = $derived(TINCTURES[leader])
    const WAX =
        'M0-21.5C6-22.5 9-19 14-16.5C20-13 21-8 21.5-1C22.5 6 19 10.5 15.5 15C11 20.5 6 20.5-1 21.5C-8 22-11.5 18-16 14.5C-21 9.5-20.5 5-21.5-1.5C-22-8.5-18-11.5-14.5-16C-10-21.5-6-20.5 0-21.5Z'
</script>

{#if contested}
    <circle r="26.5" fill="#2b1c10"></circle>
    <circle r="25" fill="none" stroke="#f0cf78" stroke-width="3.2"></circle>
{:else}
    <path d={WAX} transform="translate(1.4 2.6)" fill="#2b1c10" fill-opacity="0.45"></path>
{/if}
<path d={WAX} fill={field} stroke={dark} stroke-width="1.6"></path>
<circle r="15" fill="none" stroke={dark} stroke-width="1.6" stroke-opacity="0.75"></circle>
<path d="M-12.6-9.6A16 16 0 0 1 6-14.6" fill="none" stroke={light} stroke-width="2"></path>
<Numeral value={place} scale={0.96} fill={charge} />
{#if fixed}
    <g transform="translate(18 -17)">
        <circle r="11.5" fill="#f7efdc" stroke="#2b1c10" stroke-width="1.8"></circle>
        <path
            d="M-3.4-1.4v-2.2a3.4 3.4 0 0 1 6.8 0v2.2"
            fill="none"
            stroke="#2b1c10"
            stroke-width="1.9"
        ></path>
        <rect x="-5" y="-1.6" width="10" height="7.6" rx="1.3" fill="#2b1c10"></rect>
    </g>
{/if}
