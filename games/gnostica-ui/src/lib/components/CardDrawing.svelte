<script lang="ts">
    import type { Point } from '@tabletop/common'
    import { cardName, isMajor, rankOf, suitOf, Suit } from '@tabletop/gnostica'
    import { CARD_URLS } from '$lib/images/cardUrls.generated.js'
    import { POWER_TINTS } from '$lib/board/icons.js'
    import { COIN_RADIUS, coinSlots, NAME_BAND } from '$lib/board/coins.js'
    import PowerCoin from './PowerCoin.svelte'

    // A card's face inside an SVG, centred on 0,0 and upright: the tarot art with the powers'
    // coins in its upper left corner, as the stickers go, or a plain face of the coins alone. A
    // square tile shows the middle of the art. On the board the coins stand at `coins`, where the
    // pyramids keep off them (board/coins.ts).
    let {
        cardId,
        width,
        height,
        plain = false,
        coins,
        coinRadius = COIN_RADIUS
    }: {
        cardId: number
        width: number
        height: number
        plain?: boolean
        coins?: readonly Point[]
        coinRadius?: number
    } = $props()

    const uid = $props.id()
    const slots = $derived(coinSlots(cardId))
    const radius = $derived(Math.min(width, height) * 0.11)
    const corner = $derived(Math.min(width, height) * 0.06)
    const square = $derived(Math.abs(width - height) < 1)
    // The art drawn at its own 7:12, covering the tile; a square tile crops its middle.
    const art = $derived.by(() => {
        if (!square) return { x: -width / 2, y: -height / 2, width, height }
        const artHeight = (width * 12) / 7
        return { x: -width / 2, y: -artHeight * 0.44, width, height: artHeight }
    })
    const suit = $derived(suitOf(cardId))
    const tint = $derived(
        suit === Suit.Cups
            ? POWER_TINTS.cup
            : suit === Suit.Rods
              ? POWER_TINTS.rod
              : suit === Suit.Discs
                ? POWER_TINTS.disc
                : suit === Suit.Swords
                  ? POWER_TINTS.sword
                  : '#9a7a2a'
    )
    const ROMAN = [
        '0',
        'I',
        'II',
        'III',
        'IV',
        'V',
        'VI',
        'VII',
        'VIII',
        'IX',
        'X',
        'XI',
        'XII',
        'XIII',
        'XIV',
        'XV',
        'XVI',
        'XVII',
        'XVIII',
        'XIX',
        'XX',
        'XXI'
    ]
    const RANK_MARKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'P', 'Kn', 'Q', 'K']
    const mark = $derived(isMajor(cardId) ? ROMAN[cardId] : RANK_MARKS[(rankOf(cardId) ?? 1) - 1])
    const name = $derived(cardName(cardId).replace(/^The /, ''))
    const fontSize = $derived(Math.min(width, height) * 0.12)
    // On the board the name is in a band along the foot of the card, which its pyramids keep
    // clear of (board/coins.ts). The tarot art has one on the majors, royalty and aces; the board
    // draws one on the other pips, and on square tiles, which crop the art's.
    const rank = $derived(rankOf(cardId) ?? 0)
    const artBanner = $derived(!square && (isMajor(cardId) || rank === 1 || rank > 10))
    const bandFont = NAME_BAND * 0.5
    const bannerName = $derived(cardName(cardId).toUpperCase().replace(' OF ', ' of '))
    const bandName = $derived(isMajor(cardId) ? `${mark} · ${name}` : name)
    // Squeezed when it would not fit across the card.
    function fitted(text: string): number | undefined {
        const room = width * 0.88
        return text.length * bandFont * 0.6 > room ? room * 10 : undefined
    }
    // Text a few pixels tall drifts on phones; set it large and scaled down.
    const textScale = 0.1
</script>

<defs>
    <clipPath id="{uid}-clip">
        <rect x={-width / 2} y={-height / 2} {width} {height} rx={corner}></rect>
    </clipPath>
</defs>
<rect
    x={-width / 2}
    y={-height / 2}
    {width}
    {height}
    rx={corner}
    fill={plain ? 'var(--gn-parchment)' : '#e9dfc4'}
></rect>
{#if plain}
    <rect
        x={-width / 2 + corner * 0.7}
        y={-height / 2 + corner * 0.7}
        width={width - corner * 1.4}
        height={height - corner * 1.4}
        rx={corner * 0.6}
        fill="none"
        stroke={tint}
        stroke-width={corner * 0.35}
    ></rect>
    {#if coins}
        {#each slots as kind, index (index)}
            {@const at = coins[index]}
            {#if at}
                <PowerCoin {kind} x={at.x} y={at.y} r={coinRadius} />
            {/if}
        {/each}
        <!-- Inside the face's border, which runs through the band. -->
        <g
            transform="translate(0 {height / 2 -
                (NAME_BAND + corner * 1.05) / 2}) scale({textScale})"
        >
            <text
                text-anchor="middle"
                dy={bandFont * 0.9 * 0.36 * 10}
                font-size={bandFont * 0.9 * 10}
                textLength={fitted(bandName)}
                lengthAdjust="spacingAndGlyphs"
                font-family="Georgia, 'Times New Roman', serif"
                font-weight="700"
                fill={tint}>{bandName}</text
            >
        </g>
    {:else}
        {@const across = width > height * 0.9}
        {@const step = across
            ? Math.min(width * 0.28, radius * 2.5)
            : Math.min(height * 0.2, radius * 2.6)}
        {#each slots as kind, index (index)}
            {@const offset = (index - (slots.length - 1) / 2) * step}
            <PowerCoin
                {kind}
                x={across ? offset : 0}
                y={across ? -height * 0.06 : offset - height * 0.04}
                r={radius * (square ? 1.25 : 1.45)}
            />
        {/each}
        <g transform="translate(0 {-height / 2 + fontSize * 1.35}) scale({textScale})">
            <text
                text-anchor="middle"
                dy={fontSize * 0.35 * 10}
                font-size={fontSize * 10}
                font-family="Georgia, 'Times New Roman', serif"
                font-weight="700"
                fill={tint}>{mark}</text
            >
        </g>
        <g transform="translate(0 {height / 2 - fontSize * 1.05}) scale({textScale})">
            <text
                text-anchor="middle"
                dy={fontSize * 0.3 * 10}
                font-size={fontSize * 0.78 * 10}
                font-family="Georgia, 'Times New Roman', serif"
                fill="var(--gn-parchment-ink)">{name}</text
            >
        </g>
    {/if}
{:else}
    <image
        href={CARD_URLS[cardId]}
        x={art.x}
        y={art.y}
        width={art.width}
        height={art.height}
        preserveAspectRatio="xMidYMid slice"
        clip-path="url(#{uid}-clip)"
    ></image>
    {#each slots as kind, index (index)}
        {@const at = coins?.[index] ?? {
            x: -width / 2 + radius * 1.35 + index * radius * 2.05,
            y: -height / 2 + radius * 1.35
        }}
        <PowerCoin {kind} x={at.x} y={at.y} r={coins ? coinRadius : radius} />
    {/each}
    {#if coins && !artBanner}
        <g clip-path="url(#{uid}-clip)">
            <rect
                x={-width / 2}
                y={height / 2 - NAME_BAND}
                {width}
                height={NAME_BAND}
                fill="#efe4c4"
                stroke="rgb(40 25 10 / 0.7)"
                stroke-width="1"
            ></rect>
        </g>
        <g transform="translate(0 {height / 2 - NAME_BAND / 2}) scale({textScale})">
            <text
                text-anchor="middle"
                dy={bandFont * 0.36 * 10}
                font-size={bandFont * 10}
                textLength={fitted(bannerName)}
                lengthAdjust="spacingAndGlyphs"
                font-family="Georgia, 'Times New Roman', serif"
                fill="#2a1d10">{bannerName}</text
            >
        </g>
    {/if}
{/if}
<rect
    x={-width / 2}
    y={-height / 2}
    {width}
    {height}
    rx={corner}
    fill="none"
    stroke="rgb(30 20 10 / 0.55)"
    stroke-width={Math.max(1, corner * 0.18)}
></rect>
