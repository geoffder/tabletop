<script lang="ts">
    import type { FaceProps } from '@tabletop/card-territory-ui'
    import { ACE, JACK, rankOf, suitOf } from '@tabletop/zark-city'
    import { COURT_SIZE, COURT_URLS } from '$lib/images/courtUrls.js'
    import { PIP_LAYOUTS, PIP_PATHS, rankLabel, SUIT_COLOURS } from '$lib/model/suits.js'

    // A Zark City card's face upright and centred on 0,0, as the shared card drawing asks for it
    // (cardRules.face): its index in two corners, and pips, an ace's one large pip or a court
    // figure between; or, minimal, a large number and suit, on a pale card or a dark one.
    let { cardId, width, height, plain: minimal, dark }: FaceProps = $props()

    const uid = $props.id()
    const unit = $derived(Math.min(width, height))
    const corner = $derived(unit * 0.07)
    const suit = $derived(suitOf(cardId))
    const rank = $derived(rankOf(cardId))
    // A dark minimal face draws its number and suit lighter, to read on it.
    const night = $derived(minimal && dark)
    const colour = $derived(
        night ? `color-mix(in srgb, ${SUIT_COLOURS[suit]}, #ffffff 35%)` : SUIT_COLOURS[suit]
    )
    const pip = $derived(PIP_PATHS[suit])
    const label = $derived(rankLabel(rank))
    // The index's lettering and pip, and how far in from the corner it stands.
    const indexSize = $derived(unit * 0.17)
    const indexPip = $derived(unit * 0.11)
    const inset = $derived(unit * 0.1)
    // Pips between the indices: their size, and the room they spread over.
    const pipSize = $derived(unit * (height > width ? 0.2 : 0.17))
    const field = $derived({ width: width * (height > width ? 1 : 0.8), height: height * 0.92 })
    const figure = $derived({
        x: -width / 2 + width * 0.2,
        y: -height / 2 + height * 0.06,
        width: width * 0.6,
        height: height * 0.88
    })
    // The court figure covering its frame, centred and clipped to it, sized here rather than by
    // "slice", which browsers disagree on (docs/phone-rendering.md).
    const courtArt = $derived.by(() => {
        const scale = Math.max(figure.width / COURT_SIZE.width, figure.height / COURT_SIZE.height)
        const drawn = { width: COURT_SIZE.width * scale, height: COURT_SIZE.height * scale }
        return {
            x: figure.x + (figure.width - drawn.width) / 2,
            y: figure.y + (figure.height - drawn.height) / 2,
            ...drawn
        }
    })
    // Where the minimal corner number's baseline falls for its middle to sit at `y`: what
    // dominant-baseline="middle" would shift it by, measured in Chromium and WebKit, given in user
    // units as WebKit mis-scales that baseline under the board's zoom (docs/phone-rendering.md).
    const MIDDLE_SHIFT = 0.264
</script>

<defs>
    <clipPath id="card-{uid}">
        <rect x={-width / 2} y={-height / 2} {width} {height} rx={corner}></rect>
    </clipPath>
    <clipPath id="figure-{uid}">
        <rect x={figure.x} y={figure.y} width={figure.width} height={figure.height}></rect>
    </clipPath>
</defs>
<g clip-path="url(#card-{uid})">
    <rect x={-width / 2} y={-height / 2} {width} {height} fill={night ? '#1d2029' : '#fffdf7'}
    ></rect>
    {#if minimal}
        <!-- As the shared minimal faces: the suit large in the middle, the number in two corners,
             clear of a pyramid standing in the middle. -->
        <rect x={-width / 2} y={-height / 2} {width} {height} fill={colour} opacity="0.1"></rect>
        <path d={pip} fill={colour} transform="scale({unit * 0.42})"></path>
        {#each [0, 180] as turn (turn)}
            <text
                transform="rotate({turn}) translate({-width / 2 + unit * 0.07} {-height / 2 +
                    unit * 0.07})"
                y={unit * 0.11 + unit * 0.24 * MIDDLE_SHIFT}
                text-anchor="start"
                font-family="Helvetica, Arial, 'Liberation Sans', sans-serif"
                font-weight="bold"
                font-size={unit * 0.24}
                fill={colour}>{label}</text
            >
        {/each}
    {:else if rank === ACE}
        <path d={pip} fill={colour} transform="scale({unit * 0.5})"></path>
    {:else if rank >= JACK}
        <image
            href={COURT_URLS[suit][rank]}
            x={courtArt.x}
            y={courtArt.y}
            width={courtArt.width}
            height={courtArt.height}
            preserveAspectRatio="none"
            clip-path="url(#figure-{uid})"
        ></image>
        <rect
            x={figure.x}
            y={figure.y}
            width={figure.width}
            height={figure.height}
            fill="none"
            stroke={colour}
            stroke-width={unit * 0.012}
        ></rect>
    {:else}
        {#each PIP_LAYOUTS[rank] ?? [] as [x, y], index (index)}
            <path
                d={pip}
                fill={colour}
                transform="translate({x * field.width} {y * field.height}) rotate({y > 0.01
                    ? 180
                    : 0}) scale({pipSize})"
            ></path>
        {/each}
    {/if}
    {#if !minimal}
        {#each [0, 180] as turn (turn)}
            <g transform="rotate({turn}) translate({-width / 2 + inset} {-height / 2 + inset})">
                <text
                    x="0"
                    y={indexSize * 0.42}
                    text-anchor="middle"
                    font-family="Georgia, serif"
                    font-weight="bold"
                    font-size={indexSize}
                    fill={colour}>{label}</text
                >
                <path
                    d={pip}
                    fill={colour}
                    transform="translate(0 {indexSize * 0.95}) scale({indexPip})"
                ></path>
            </g>
        {/each}
    {/if}
</g>
<rect
    x={-width / 2}
    y={-height / 2}
    {width}
    {height}
    rx={corner}
    fill="none"
    stroke={night ? 'rgb(239 230 208 / 0.55)' : 'rgb(0 0 0 / 0.45)'}
    stroke-width={unit * 0.012}
></rect>
