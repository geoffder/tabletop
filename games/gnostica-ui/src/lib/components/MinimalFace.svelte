<script lang="ts">
    import type { Point } from '@tabletop/common'
    import {
        cardName,
        isMajor,
        isRoyalty,
        majorOf,
        rankOf,
        suitOf,
        suitPower
    } from '@tabletop/gnostica'
    import { coinSlots, COIN_RADIUS } from '$lib/board/coins.js'
    import {
        type Emblem,
        type EmblemPart,
        emblemFor,
        MAJOR_LINES,
        MINIMAL_TINTS,
        MINIMAL_STYLE,
        type MinimalStyle,
        powerLines,
        RING,
        ringCrown,
        SUIT_EMBLEMS,
        SUIT_LINES
    } from '$lib/board/emblems.js'
    import { ICONS, LINE, LINE_SCALE } from '$lib/board/icons.js'
    import PowerCoin from './PowerCoin.svelte'

    // A card's minimal face, after the print-and-play deck's: a bold emblem in the middle, the
    // suits' in a ring that royalty marks; the card's number over it; its name in the band along
    // its foot, which pyramids keep clear of on the board, its power in a line or two above (a pip
    // without its name has its power there instead). The powers' coins stand where the tarot
    // faces have them. Centred on 0,0 inside an SVG.
    let {
        cardId,
        width,
        height,
        corner,
        coins,
        pipNames = true,
        look = MINIMAL_STYLE
    }: {
        cardId: number
        width: number
        height: number
        corner: number
        coins?: readonly Point[]
        pipNames?: boolean
        look?: MinimalStyle
    } = $props()

    const colors = {
        card: '#f6f2e7',
        ink: '#1c1a17',
        line: '#4a4238'
    }

    const slots = $derived(coinSlots(cardId))
    const radius = $derived(Math.min(width, height) * 0.11)
    const square = $derived(Math.abs(width - height) < 1)

    const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
    const ROMAN_TENS = ['', 'X', 'XX']
    const RANK_MARKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'P', 'Kn', 'Q', 'K']
    function roman(value: number): string {
        if (value === 0) return '0'
        return ROMAN_TENS[Math.floor(value / 10)] + (value % 10 ? ROMAN[value % 10] : '')
    }
    const mark = $derived(
        isMajor(cardId) ? roman(cardId) : (RANK_MARKS[(rankOf(cardId) ?? 1) - 1] ?? '')
    )
    const suit = $derived(suitOf(cardId))
    const major = $derived(majorOf(cardId))
    const royal = $derived(isRoyalty(cardId))
    const power = $derived(suit !== undefined ? suitPower(suit) : undefined)
    const unnamed = $derived(power !== undefined && !royal && !pipNames)
    const name = $derived(
        unnamed && power
            ? SUIT_LINES[power].replaceAll('*', '')
            : cardName(cardId).replace(/^The /, '')
    )
    const tint = $derived(MINIMAL_TINTS[power ?? 'major'])
    // A colour `share` of the way from the card's to `color`.
    function mixed(color: string, share: number): string {
        const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16)
        return (
            '#' +
            [1, 3, 5]
                .map((at) =>
                    Math.round(channel(colors.card, at) * (1 - share) + channel(color, at) * share)
                        .toString(16)
                        .padStart(2, '0')
                )
                .join('')
        )
    }
    const paper = $derived(look.colour === 'wash' ? mixed(tint, 0.13) : colors.card)
    const emblemInk = $derived(look.colour === 'emblem' ? tint : colors.ink)
    const ringInk = $derived(look.colour === 'emblem' || look.colour === 'ring' ? tint : colors.ink)
    const textInk = $derived(look.colour === 'emblem' || look.colour === 'name' ? tint : colors.ink)
    // A suit drawn as its coin is: the coin's drawing in its ink lines, uncoloured, drawn heavier
    // as it is drawn larger.
    const coinEmblem = (kind: keyof typeof ICONS): Emblem => {
        // The rod's stick is narrow: drawn heavy, its lines would fill it. It is widened and
        // drawn finer, to keep its grain and its cut end.
        const rod = kind === 'rod'
        return ICONS[kind].map((part): EmblemPart => {
            const width = part.width ?? LINE
            const weight = rod ? (width < LINE ? 1.1 : 1.4) : width < LINE ? 1.5 : 2.3
            const widened = rod ? ' translate(12 12) scale(1.45 1) translate(-12 -12)' : ''
            return {
                d: part.d,
                transform: `translate(50 50) scale(${rod ? 2.72 : 2.7}) translate(-12 -12) ${part.transform ?? ''}${widened}`,
                parts: { fill: part.fill, stroke: part.stroke, width: width * LINE_SCALE * weight }
            }
        })
    }
    const emblem: Emblem = $derived(
        power !== undefined
            ? look.suits === 'coin'
                ? coinEmblem(power)
                : SUIT_EMBLEMS[power]
            : emblemFor(major ?? 0, look.emblems)
    )
    const lines = $derived(
        unnamed ? [] : powerLines(power ? SUIT_LINES[power] : MAJOR_LINES[major ?? 0])
    )
    const filled = $derived(royal && look.royal === 'filled')

    const framed = $derived(
        look.frame === 'line' || look.frame === 'double' || look.frame === 'corners'
    )
    // Where each part goes, upright or on a square tile, in the card's units.
    const layout = $derived(
        square
            ? {
                  number: {
                      y: -height / 2 + (look.number === 'large' ? 19 : 15),
                      font: look.number === 'large' ? 19 : 10
                  },
                  emblem: { y: -8, size: width * 0.44 },
                  name: { y: height / 2 - (framed ? 17 : 13), font: framed ? 13.5 : 15 },
                  line: { font: 7.2, gap: 8.6 }
              }
            : {
                  number: {
                      y: -height / 2 + (look.number === 'large' ? 24 : 17),
                      font: look.number === 'large' ? 26 : 11
                  },
                  emblem: { y: 4, size: width * 0.7 },
                  name: { y: height / 2 - (framed ? 19 : 13.5), font: framed ? 15.5 : 17 },
                  line: { font: 8, gap: 9.6 }
              }
    )
    // The name as large as fits across the card, at about this width per letter of the font.
    const nameFont = $derived(Math.min(layout.name.font, (width * 0.86) / (name.length * 0.56)))
    const lineFont = $derived.by(() => {
        const longest = Math.max(
            ...lines.map((runs) => runs.reduce((sum, run) => sum + run.text.length, 0))
        )
        return Math.min(layout.line.font, (width * 0.88) / (longest * 0.5))
    })
    // The power's lines stand on the name, the last a little over it.
    const lineTop = $derived(layout.name.y - nameFont * 0.95 - (lines.length - 1) * lineFont * 1.2)
    // The number large in the top right corner, clear of the coins down the left; or on a badge
    // at the foot of a suit's ring, where the top then has none.
    const badged = $derived(look.number === 'ring' && suit !== undefined)
    const cornerFont = $derived(Math.min(square ? 18 : 22, 36 / (mark.length * 0.62)))
    const badge = $derived({
        y: layout.emblem.y + (RING.radius * layout.emblem.size) / 100,
        r: (11 * layout.emblem.size) / 98
    })
    const inset = $derived(Math.min(width, height) * 0.045)

    function paint(part: EmblemPart, inverted: boolean, drawn: string) {
        const ink = inverted ? paper : drawn
        const card = inverted ? drawn : paper
        if (part.parts) {
            // A coin's drawing: its ink and lines kept, its colours and paper left the card's.
            const tone = (value: string | undefined) =>
                value === undefined || value === 'none' ? 'none' : value === 'ink' ? ink : card
            return {
                fill: tone(part.parts.fill),
                stroke: tone(part.parts.stroke),
                'stroke-width': part.parts.width
            }
        }
        const color = part.cut ? card : ink
        return part.stroke
            ? { fill: 'none', stroke: color, 'stroke-width': part.stroke }
            : { fill: color, stroke: 'none' }
    }

    // Text a few pixels tall drifts on phones; set it large and scaled down.
    const TEXT_SCALE = 0.1
    const FONT = "'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', sans-serif"
</script>

<rect x={-width / 2} y={-height / 2} {width} {height} rx={corner} fill={paper}></rect>
{#if look.frame === 'line' || look.frame === 'double'}
    <rect
        x={-width / 2 + inset}
        y={-height / 2 + inset}
        width={width - inset * 2}
        height={height - inset * 2}
        rx={corner * 0.7}
        fill="none"
        stroke={tint}
        stroke-width={look.frame === 'double' ? 3.2 : 1.8}
    ></rect>
    {#if look.frame === 'double'}
        <rect
            x={-width / 2 + inset + 4.2}
            y={-height / 2 + inset + 4.2}
            width={width - inset * 2 - 8.4}
            height={height - inset * 2 - 8.4}
            rx={corner * 0.5}
            fill="none"
            stroke={tint}
            stroke-width="0.9"
        ></rect>
    {/if}
{:else if look.frame === 'edge'}
    <!-- A border of the colour round the card's edge. -->
    <rect
        x={-width / 2 + 2.6}
        y={-height / 2 + 2.6}
        width={width - 5.2}
        height={height - 5.2}
        rx={corner - 1.3}
        fill="none"
        stroke={tint}
        stroke-width="5.2"
    ></rect>
{:else if look.frame === 'corners'}
    <!-- A bracket of the colour in each corner. -->
    {@const arm = Math.min(width, height) * 0.13}
    {@const x = width / 2 - inset}
    {@const y = height / 2 - inset}
    <path
        d="M{-x} {-y + arm} V{-y} H{-x + arm} M{x - arm} {-y} H{x} V{-y + arm} M{x} {y -
            arm} V{y} H{x - arm} M{-x + arm} {y} H{-x} V{y - arm}"
        fill="none"
        stroke={tint}
        stroke-width="2.6"
        stroke-linecap="square"
    ></path>
{/if}

<g transform="translate(0 {layout.emblem.y}) scale({layout.emblem.size / 100}) translate(-50 -50)">
    {#if suit !== undefined}
        {#if filled}
            <circle cx="50" cy="50" r={RING.radius + RING.width / 2} fill={ringInk}></circle>
        {:else}
            <circle
                cx="50"
                cy="50"
                r={RING.radius}
                fill="none"
                stroke={ringInk}
                stroke-width={RING.width}
            ></circle>
            {#if royal && look.royal === 'double'}
                <circle
                    cx="50"
                    cy="50"
                    r={RING.radius + RING.width + 1.5}
                    fill="none"
                    stroke={ringInk}
                    stroke-width="2.4"
                ></circle>
            {/if}
        {/if}
    {/if}
    {#each emblem as part, index (index)}
        <path
            d={part.d}
            transform={part.transform}
            stroke-linecap="round"
            stroke-linejoin="round"
            {...paint(part, filled, filled ? ringInk : emblemInk)}
        ></path>
    {/each}
    {#if royal && look.royal === 'crowned' && look.innerRing}
        <circle
            cx="50"
            cy="50"
            r={RING.radius - RING.width / 2 - 4}
            fill="none"
            stroke={ringInk}
            stroke-width="2.2"
        ></circle>
    {/if}
    {#if royal && look.royal === 'crowned'}
        {#each ringCrown(look.crown, look.crownPlace) as part, index (index)}
            <path
                d={part.d}
                transform={part.transform}
                stroke-linejoin="round"
                {...paint(part, false, ringInk)}
            ></path>
        {/each}
    {/if}
</g>

{#if badged}
    <circle cx="0" cy={badge.y} r={badge.r + 3.2} fill={paper}></circle>
    <circle cx="0" cy={badge.y} r={badge.r} fill={ringInk}></circle>
    <g transform="translate(0 {badge.y}) scale({TEXT_SCALE})">
        <text
            text-anchor="middle"
            dy={badge.r * (mark.length > 1 ? 0.95 : 1.15) * 0.36 * 10}
            font-size={badge.r * (mark.length > 1 ? 0.95 : 1.15) * 10}
            font-family={FONT}
            font-weight="700"
            fill={paper}>{mark}</text
        >
    </g>
{:else if look.number === 'corner'}
    <g
        transform="translate({width / 2 - (square ? 16 : 18)} {-height / 2 +
            (square ? 18 : 21)}) scale({TEXT_SCALE})"
    >
        <text
            text-anchor="middle"
            dy={cornerFont * 0.36 * 10}
            font-size={cornerFont * 10}
            font-family={FONT}
            font-weight="700"
            fill={textInk}>{mark}</text
        >
    </g>
{:else}
    <g transform="translate(0 {layout.number.y}) scale({TEXT_SCALE})">
        <text
            text-anchor="middle"
            dy={layout.number.font * 0.36 * 10}
            font-size={layout.number.font * 10}
            font-family={FONT}
            font-weight="700"
            fill={textInk}>{mark}</text
        >
    </g>
{/if}

{#each lines as runs, index (index)}
    <g transform="translate(0 {lineTop + index * lineFont * 1.2}) scale({TEXT_SCALE})">
        <text
            text-anchor="middle"
            dy={lineFont * 0.36 * 10}
            font-size={lineFont * 10}
            font-family={FONT}
            fill={colors.line}
            >{#each runs as run, at (at)}<tspan
                    font-weight={run.bold ? 700 : 400}
                    fill={run.bold ? colors.ink : colors.line}>{run.text}</tspan
                >{/each}</text
        >
    </g>
{/each}

<g transform="translate(0 {layout.name.y}) scale({TEXT_SCALE})">
    <text
        text-anchor="middle"
        dy={nameFont * 0.36 * 10}
        font-size={nameFont * 10}
        font-family={FONT}
        font-weight="700"
        letter-spacing={-nameFont * 0.02 * 10}
        fill={textInk}>{name}</text
    >
</g>

{#each slots as kind, index (index)}
    {@const at = coins?.[index] ?? {
        x: -width / 2 + radius * 1.35,
        y: -height / 2 + radius * 1.35 + index * radius * 2.05
    }}
    <PowerCoin {kind} x={at.x} y={at.y} r={coins ? COIN_RADIUS : radius} />
{/each}
