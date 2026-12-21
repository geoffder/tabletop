<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import type { Point } from '@tabletop/common'
    import { cardName, isMajor, rankOf } from '@tabletop/gnostica'
    import { CARD_URLS } from '$lib/images/cardUrls.generated.js'
    import { coinRadius, coinSlots } from '$lib/board/coins.js'
    import { type SquareCut, cardArt } from '$lib/board/squareCut.js'
    import { squareness } from '$lib/board/geometry.js'
    import type { MinimalStyle } from '$lib/board/emblems.js'
    import { minimalLook } from '$lib/board/minimalLook.svelte.js'
    import MinimalFace from './MinimalFace.svelte'
    import PowerCoin, { type CoinTable } from './PowerCoin.svelte'
    import { coinLook } from '$lib/board/coinLook.svelte.js'

    // A card's face inside an SVG, centred on 0,0 and upright: the tarot art with the powers'
    // coins in its upper left corner, as the stickers go, or a minimal face (MinimalFace). A
    // square tile shows the middle of the art. On the board the coins stand at `coins`, where the
    // pyramids keep off them (board/coins.ts).
    let {
        cardId,
        width,
        height,
        plain = false,
        look = minimalLook,
        pipNames = true,
        coins,
        table,
        drawCoins = true,
        crop
    }: {
        cardId: number
        width: number
        height: number
        plain?: boolean
        // How a minimal face is drawn: as in play unless given.
        look?: MinimalStyle
        // Whether a pip card, whose art has no name banner, gets one drawn; on a minimal face,
        // whether any minor card, pip or royal, is named.
        pipNames?: boolean
        coins?: readonly Point[]
        // How the card lies on the table, so a coin's edge shows towards the viewer.
        table?: CoinTable
        // Whether its coins are drawn with it, or by the board over the marks on the table.
        drawCoins?: boolean
        // A square tile's cut of its art in place of the settled one (board/squareFocus.ts), as
        // the dev harness's /crop page sets it.
        crop?: SquareCut
    } = $props()

    const uid = $props.id()
    const slots = $derived(coinSlots(cardId))
    const radius = $derived(Math.min(width, height) * 0.11)
    const corner = $derived(Math.min(width, height) * 0.06)
    // 0 on a tarot card, 1 on a square tile, between on a card changing shape as it flies.
    const shape = $derived(squareness(width, height))
    // The art drawn at its own 7:12, covering the card. A square tile cuts a square from inside
    // its black frame around the card's own focus (board/squareCut.ts).
    const art = $derived(cardArt(cardId, width, height, crop))
    // On the board the name is in a band along the foot of the card, which its pyramids keep
    // clear of (board/coins.ts). The tarot art prints one on the majors, royalty and aces, which
    // the board draws in its place on a square tile, whose crop leaves it out; the board draws
    // one like it on the other pips if asked.
    const rank = $derived(rankOf(cardId) ?? 0)
    const printedBanner = $derived(isMajor(cardId) || rank === 1 || rank > 10)
    const drawnBanner = $derived(printedBanner ? shape > 0 : pipNames)
    // Changing shape, a drawn banner in place of the art's own comes in as the art's goes.
    const bannerShown = $derived(printedBanner ? shape : 1)
    // The drawn banner is the art's own, measured on its scans in the art's pixels (400 across):
    // a pale band inside the black frame, whose lines run 12.5 in from the art's sides and foot,
    // under a line 61.5 up from the foot, lettered in bold capitals some 29 tall, centred 36 up
    // from the foot, with a small "of". A square
    // tile, cropped inside the frame, has it across its whole foot under the line alone.
    // On a card changing shape, the banner moves between the two, the tarot one with its art.
    const px = $derived(width / 400)
    const banner = $derived.by(() => {
        const artPx = art.width / 400
        const tarot = {
            x: art.x + 12.5 * artPx,
            y: art.y + art.height - 61.5 * artPx,
            width: art.width - 25 * artPx,
            height: 49 * artPx,
            middle: art.y + art.height - 36 * artPx,
            font: 41 * artPx
        }
        const square = {
            x: -width / 2,
            y: height / 2 - 50 * px,
            width,
            height: 50 * px + corner,
            middle: height / 2 - 24 * px,
            font: 41 * px
        }
        const mix = (key: keyof typeof tarot) => tarot[key] + (square[key] - tarot[key]) * shape
        return {
            x: mix('x'),
            y: mix('y'),
            width: mix('width'),
            height: mix('height'),
            middle: mix('middle'),
            font: mix('font'),
            line: 3 * px
        }
    })
    const bannerWords = $derived.by(() => {
        const [before, after] = cardName(cardId).toUpperCase().split(' OF ')
        return { before, after }
    })
    // The small "of" climbs as the art's does: its italic letters tipped back past upright, the
    // o dropped below the line, its f's tail reaching down towards the banner's foot as the
    // royalty's does, and the f set higher; then the name steps back up to the line.
    const ofSteps = $derived.by(() => {
        const drop = banner.font * 0.08 * 10
        const climb = banner.font * 0.1 * 10
        return `0 ${drop} ${-climb} ${climb - drop}`
    })
    // Tipped back about their feet, the o and f lean towards the word before: they are moved on
    // by a twelfth of the name's height, and the name after back, to sit midway between.
    const ofShift = $derived.by(() => {
        const shift = banner.font * 0.085 * 10
        return `0 ${shift} 0 ${-shift}`
    })
    // The banner's name keeps its own width, sized to the banner's height, and is squeezed only
    // when it would run past `room`: measured as drawn, and again once the fonts have loaded.
    // `name` is only there to measure afresh when the card changes.
    function fitTo(room: number, name: string): Attachment<SVGTextElement> {
        void name
        return (text) => {
            const fit = () => {
                text.removeAttribute('textLength')
                if (text.getComputedTextLength() > room) {
                    text.setAttribute('textLength', String(room))
                }
            }
            fit()
            let live = true
            document.fonts?.ready.then(() => {
                if (live) fit()
            })
            return () => {
                live = false
            }
        }
    }
    // Text a few pixels tall drifts on phones; set it large and scaled down.
    const textScale = 0.1
    // SVGImageElement takes `decoding` as HTML images do, though Svelte's types leave it out.
    const ASYNC_DECODING: Record<string, string> = { decoding: 'async' }
</script>

<defs>
    <clipPath id="{uid}-clip">
        <rect x={-width / 2} y={-height / 2} {width} {height} rx={corner}></rect>
    </clipPath>
</defs>
<rect x={-width / 2} y={-height / 2} {width} {height} rx={corner} fill="#e9dfc4"></rect>
{#if plain}
    <MinimalFace {cardId} {width} {height} {corner} {coins} {look} {table} {drawCoins} />
{:else}
    <!-- Decoded off the frame: a card's art first drawn, as a card is drawn into the hand, would
         otherwise hold up the frame it first paints in (a 3x phone stalled 0.4 s on a draw). -->
    <image
        {...ASYNC_DECODING}
        href={CARD_URLS[cardId]}
        x={art.x}
        y={art.y}
        width={art.width}
        height={art.height}
        preserveAspectRatio="xMidYMid slice"
        clip-path="url(#{uid}-clip)"
    ></image>
    {#if drawCoins}
        {#each slots as kind, index (index)}
            {@const at = coins?.[index] ?? {
                x: -width / 2 + radius * 1.35 + index * radius * 2.05,
                y: -height / 2 + radius * 1.35
            }}
            <PowerCoin
                {kind}
                x={at.x}
                y={at.y}
                r={coins ? coinRadius() : radius}
                thickness={coins ? coinLook.thickness : 0}
                {table}
            />
        {/each}
    {/if}
    {#if coins && drawnBanner}
        <!-- Framed inside the tarot art's frame; on a square tile, cut inside it, under a line
             alone. -->
        <g clip-path="url(#{uid}-clip)" opacity={bannerShown < 1 ? bannerShown : undefined}>
            <rect
                x={banner.x}
                y={banner.y}
                width={banner.width}
                height={banner.height}
                fill="#d3cac7"
                stroke={shape < 1 ? '#1c1512' : 'none'}
                stroke-opacity={shape > 0 ? 1 - shape : undefined}
                stroke-width={banner.line}
            ></rect>
            {#if shape > 0}
                <line
                    x1={banner.x}
                    x2={banner.x + banner.width}
                    y1={banner.y}
                    y2={banner.y}
                    stroke="#1c1512"
                    stroke-opacity={shape < 1 ? shape : undefined}
                    stroke-width={banner.line}
                ></line>
            {/if}
        </g>
        <g
            transform="translate(0 {banner.middle}) scale({textScale})"
            opacity={bannerShown < 1 ? bannerShown : undefined}
        >
            <text
                text-anchor="middle"
                dy={banner.font * 0.35 * 10}
                font-size={banner.font * 10}
                lengthAdjust="spacingAndGlyphs"
                {@attach fitTo(
                    (banner.width - 16 * px) * 10,
                    `${bannerWords.before} ${bannerWords.after}`
                )}
                font-family="Georgia, 'Times New Roman', serif"
                font-weight="700"
                letter-spacing={banner.font * 0.06 * 10}
                fill="#1c1512"
                >{bannerWords.before}{#if bannerWords.after !== undefined}<tspan
                        font-size={banner.font * 0.52 * 10}
                        font-style="italic"
                        stroke="#1c1512"
                        stroke-width={banner.font * 0.035 * 10}
                        stroke-linejoin="round"
                        rotate="0 -30 -30 0"
                        dx={ofShift}
                        dy={ofSteps}>{' of '}</tspan
                    >{bannerWords.after}{/if}.</text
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
