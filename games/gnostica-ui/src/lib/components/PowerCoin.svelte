<script lang="ts">
    import {
        type CoinFace,
        faceTint,
        ICONS,
        INK,
        LINE,
        LINE_SCALE,
        type Paint,
        PAPER,
        ROD_TRACED_COIN,
        ROD_TRACED_FINE_COIN
    } from '$lib/board/icons.js'
    import { PowerKind } from '@tabletop/gnostica'
    import { minimalLook } from '$lib/board/minimalLook.svelte.js'

    // A power as a coin, like the sticker sheet's: its drawing in black outline, the suits
    // pencilled in their colours, reaching nearly to the coin's ring, inside an SVG. A blank coin
    // has no power.
    let {
        kind,
        x = 0,
        y = 0,
        r = 12,
        tinted = true
    }: {
        kind?: CoinFace
        x?: number
        y?: number
        r?: number
        tinted?: boolean
    } = $props()

    // Trial: the rod traced from the sticker sheet, where the harness shows it.
    const drawing = $derived(
        kind === PowerKind.Rod && minimalLook.rod === 'traced'
            ? ROD_TRACED_COIN
            : kind === PowerKind.Rod && minimalLook.rod === 'traced-fine'
              ? ROD_TRACED_FINE_COIN
              : kind
                ? ICONS[kind]
                : undefined
    )
    const tint = $derived((tinted && kind ? faceTint(kind) : undefined) ?? INK)

    function paint(value: Paint | undefined): string {
        if (value === undefined || value === 'none') return 'none'
        if (value === 'tint') return tint
        if (value === 'ink') return INK
        if (value === 'paper') return PAPER
        return value
    }
</script>

<g transform="translate({x} {y})">
    <circle r={r * 1.02} cx={r * 0.08} cy={r * 0.1} fill="rgb(40 25 10 / 0.35)"></circle>
    <circle {r} fill={PAPER} stroke={INK} stroke-width={r * 0.09}></circle>
    {#if drawing}
        <g
            transform="scale({r / 12}) translate(-12 -12)"
            stroke-linecap="round"
            stroke-linejoin="round"
        >
            {#each drawing as part, index (index)}
                <path
                    d={part.d}
                    fill={paint(part.fill)}
                    stroke={paint(part.stroke)}
                    stroke-width={(part.width ?? LINE) * LINE_SCALE}
                    transform={part.transform}
                ></path>
            {/each}
        </g>
    {/if}
</g>
