<script module lang="ts">
    // A running key along the card's foot and head.
    const KEY = Array.from({ length: 5 }, (_, index) => {
        const x = 6 + index * 10
        return `M${x} 6V0H${x + 7}V4H${x + 3.5}V2.5`
    }).join('')
</script>

<script lang="ts">
    import type { Emblem } from '@tabletop/alexandros'
    import { EMBLEM_COLORS, INK, SLIP } from '$lib/board/palette.js'
    import EmblemFigure from './EmblemFigure.svelte'

    // A card face, or its back with no emblem. Fills the box it is put in, 62 by 84.
    let { emblem }: { emblem?: Emblem } = $props()
</script>

<svg viewBox="0 0 62 84" class="card-face" aria-hidden="true">
    <rect x="0.5" y="0.5" width="61" height="83" rx="6" fill={INK}></rect>
    {#if emblem}
        <rect x="3.5" y="3.5" width="55" height="77" rx="3.5" fill={EMBLEM_COLORS[emblem]}></rect>
        <path d="M3.5 13H58.5M3.5 71H58.5" stroke={SLIP} stroke-width="1.4"></path>
        <path d={KEY} class="key" transform="translate(0 5.2)"></path>
        <path d={KEY} class="key" transform="translate(0 72.8)"></path>
        <g transform="translate(31 42)"><EmblemFigure {emblem} size={48} /></g>
    {:else}
        <rect x="3.5" y="3.5" width="55" height="77" rx="3.5" fill="#b8622f"></rect>
        <path d="M31 14L52 42L31 70L10 42Z" fill={INK}></path>
        <path d="M31 24L34.2 36.4L45 42L34.2 47.6L31 60L27.8 47.6L17 42L27.8 36.4Z" fill="#dd9259"
        ></path>
        <circle cx="31" cy="42" r="4.4" fill={INK}></circle>
        <path
            d="M7 7H18M7 7V18M55 7H44M55 7V18M7 77H18M7 77V66M55 77H44M55 77V66"
            stroke={INK}
            stroke-width="2.2"
        ></path>
    {/if}
</svg>

<style>
    .card-face {
        display: block;
        width: 100%;
        height: 100%;
    }

    .key {
        fill: none;
        stroke: #f6ebd0;
        stroke-width: 1.2;
        stroke-opacity: 0.85;
    }
</style>
