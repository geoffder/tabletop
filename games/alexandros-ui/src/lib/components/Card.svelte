<script module lang="ts">
    // A running key along the card's foot and head.
    const KEY = Array.from({ length: 5 }, (_, index) => {
        const x = 6 + index * 10
        return `M${x} 6V0H${x + 7}V4H${x + 3.5}V2.5`
    }).join('')
    const CORNERS = 'M10 10H22L10 27ZM52 10H40L52 27ZM10 74H22L10 57ZM52 74H40L52 57Z'
</script>

<script lang="ts">
    import type { Emblem } from '@tabletop/alexandros'
    import { EMBLEM_COLORS, INK, SLIP } from '$lib/board/palette.js'
    import EmblemFigure from './EmblemFigure.svelte'

    // A card face, or its back with no emblem. Fills the box it is put in, 62 by 84.
    let { emblem }: { emblem?: Emblem } = $props()
</script>

<svg viewBox="0 0 62 84" class="card-face" aria-hidden="true">
    {#if emblem}
        <rect x="0.5" y="0.5" width="61" height="83" rx="6" fill={INK}></rect>
        <rect x="3.5" y="3.5" width="55" height="77" rx="3.5" fill={EMBLEM_COLORS[emblem]}></rect>
        <path d="M3.5 13H58.5M3.5 71H58.5" stroke={SLIP} stroke-width="1.4"></path>
        <path d={KEY} class="key" transform="translate(0 5.2)"></path>
        <path d={KEY} class="key" transform="translate(0 72.8)"></path>
        <g transform="translate(31 42)"><EmblemFigure {emblem} size={48} /></g>
    {:else}
        <!-- Edged in slip, so each card of a pile shows under the next. -->
        <rect x="0.5" y="0.5" width="61" height="83" rx="6" fill={SLIP} stroke={INK}></rect>
        <rect x="4" y="4" width="54" height="76" rx="3" fill={INK}></rect>
        <rect x="6.5" y="6.5" width="49" height="71" rx="1.5" class="lined"></rect>
        <path d="M31 15L50 42L31 69L12 42Z" fill="#c96f38"></path>
        <path d="M31 25L34.2 36.8L43 42L34.2 47.2L31 59L27.8 47.2L19 42L27.8 36.8Z" fill={INK}
        ></path>
        <circle cx="31" cy="42" r="3.6" fill="#c96f38"></circle>
        <path d={CORNERS} fill="#c96f38"></path>
    {/if}
</svg>

<style>
    .card-face {
        display: block;
        width: 100%;
        height: 100%;
    }

    .lined {
        fill: none;
        stroke: #c96f38;
        stroke-width: 1.2;
    }

    .key {
        fill: none;
        stroke: #f6ebd0;
        stroke-width: 1.2;
        stroke-opacity: 0.85;
    }
</style>
