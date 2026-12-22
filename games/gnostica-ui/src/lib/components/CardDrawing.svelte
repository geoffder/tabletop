<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import type { Point } from '@tabletop/common'
    import { cardName, isMajor, rankOf } from '@tabletop/gnostica'
    import { CARD_URLS } from '$lib/images/cardUrls.generated.js'
    import bannerGroundUrl from '$lib/images/banner-ground.webp'
    import '$lib/fonts/fonts.css'
    import { coinRadius, coinSlots } from '$lib/board/coins.js'
    import {
        type BannerFont,
        type BannerGround,
        type BannerRule,
        type SquareCut,
        type SquareNumeral,
        cardArt
    } from '$lib/board/squareCut.js'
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
        crop,
        numeral = 'tight',
        numeralSize = 0.8,
        bannerFont = 'fell',
        bannerGround = 'printed',
        bannerRule = 'none',
        bannerStop = 'raised'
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
        // Trial: where a major's numeral, which a square tile's cut of its art leaves out, is
        // drawn on the tile: in the name banner, at its left, ruled off in a column as wide as
        // the longest numeral's share or just wide enough for its own, or before the name; or on
        // the art itself, haloed, in the top right corner and upside down in the bottom left
        // above the banner, as a minimal face numbers its minors, or in the middle of the top.
        numeral?: SquareNumeral
        // Trial: the banner's numeral's size, as a share of its name's.
        numeralSize?: number
        // Trial: the drawn banner's lettering, its ground (flat, or printed as the art's is, from
        // a tile of it), and the rule between a numeral and the name.
        bannerFont?: BannerFont
        bannerGround?: BannerGround
        bannerRule?: BannerRule
        // Trial: the name's full stop close up to it, or a space before it, as the art sets it
        // on most of its names ("DEATH .").
        bannerStop?: 'tight' | 'spaced' | 'raised'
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
    // The drawn banner's lettering: its face, weight, and the ink a lighter face is thickened by,
    // as a share of its size, to the art's heavy hand-drawn capitals.
    const LETTERING: Record<BannerFont, { family: string; weight: number; ink: number }> = {
        georgia: { family: "Georgia, 'Times New Roman', serif", weight: 700, ink: 0 },
        della: { family: "'Gnostica Della Respira', Georgia, serif", weight: 400, ink: 0.045 },
        marcellus: { family: "'Gnostica Marcellus SC', Georgia, serif", weight: 400, ink: 0.055 },
        fell: { family: "'Gnostica IM Fell English SC', Georgia, serif", weight: 400, ink: 0.03 }
    }
    const lettering = $derived(LETTERING[bannerFont])
    // The printed ground's tile, cut from the art's banner at the art's own scale.
    const groundTile = $derived({ width: 112 * (art.width / 400), height: 64 * (art.width / 400) })
    // A major's numeral, on a square tile, as the trial places it.
    const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
    const roman = (value: number) =>
        value === 0 ? '0' : ['', 'X', 'XX'][Math.floor(value / 10)] + (ROMAN[value % 10] ?? '')
    const numeralShown = $derived(numeral !== 'none' && isMajor(cardId) && shape > 0)
    const numeralText = $derived(roman(cardId))
    // The Fool's 0 as the art letters it: an upright oval as tall as the capitals, heavy at its
    // sides, lettered as a capital O narrowed, as an old-style figure would sit low and small.
    const numeralGlyph = $derived(cardId === 0 ? 'O' : numeralText)
    const numeralSqueeze = $derived(cardId === 0 ? 0.8 : 1)
    // At the banner's left, a column ruled off from the name: as wide as its letters' share,
    // or (tight) the numeral as drawn with a small, even margin either side of it.
    let numeralDrawn = $state(0)
    const NUMERAL_MARGIN = 8
    // The room a name keeps clear at either end of the banner, in the art's pixels, clear of the
    // card's dark edge besides: a long name is squeezed to keep it, as the art's never reach its
    // banner's ends.
    const NAME_MARGIN = 15
    // And between a numeral and the name: a word's space, as the art sets them apart.
    const NUMERAL_GAP = 16
    // The card's dark edge takes some of the tight column's left margin from view: it is given
    // back, so the numeral looks as far from the edge as from the rule.
    const edgeLine = $derived(Math.max(1, corner * 0.18))
    const numeralLeft = $derived(numeral === 'tight' ? NUMERAL_MARGIN * px + edgeLine : 0)
    const numeralColumn = $derived(
        !numeralShown
            ? 0
            : numeral === 'banner'
              ? banner.font * numeralSize * 0.72 * numeralText.length + 24 * px
              : numeral === 'tight'
                ? (numeralDrawn || banner.font * numeralSize * 0.72 * numeralText.length) +
                  numeralLeft +
                  NUMERAL_MARGIN * px
                : 0
    )
    // Where the name may run: from the banner's start, or just past a numeral's column (whose
    // own margin sets it off), to its end, and its middle.
    const nameSpan = $derived.by(() => {
        const end = NAME_MARGIN * px + edgeLine / 2
        const start = numeralColumn > 0 ? numeralColumn + NUMERAL_GAP * px : end
        const room = banner.width - start - end
        return { room, middle: banner.x + start + room / 2 }
    })
    // Where the numeral's middle stands in its column.
    const numeralMiddle = $derived(
        numeral === 'tight'
            ? numeralLeft + (numeralColumn - numeralLeft - NUMERAL_MARGIN * px) / 2
            : numeralColumn / 2
    )
    // The numeral's width as drawn, measured once the fonts have loaded.
    function measureNumeral(text: SVGTextElement) {
        const measure = () =>
            (numeralDrawn = text.getComputedTextLength() * textScale * numeralSqueeze)
        measure()
        let live = true
        document.fonts?.ready.then(() => {
            if (live) measure()
        })
        return () => {
            live = false
        }
    }
    // Lettered on the art, haloed in the banner's paper: where its middle stands, and which way
    // up, in each place.
    const numeralMarks = $derived.by(() => {
        const font = 36 * px
        const top = -height / 2 + 10 * px + font / 2
        const inset = width / 2 - 14 * px
        if (numeral === 'top') return { font, marks: [{ x: 0, y: top, turn: 0, anchor: 'middle' }] }
        return {
            font,
            marks: [
                { x: inset, y: top, turn: 0, anchor: 'end' },
                { x: -inset, y: banner.y - (top + height / 2), turn: 180, anchor: 'end' }
            ]
        }
    })
    // The rule between a numeral and the name: a line from the banner's top to its foot, finer,
    // two fine lines, a little short of both, an inked stroke swelling in its middle and fining
    // to its ends (inkedRule), or none, the numeral set apart by its margin alone.
    const ruleLines = $derived.by(() => {
        const x = banner.x + numeralColumn
        const top = banner.y
        const foot = banner.y + banner.height
        const line = (at: number, width: number, gap = 0) => ({
            x: at,
            top: top + gap,
            foot: foot - gap,
            width
        })
        switch (bannerRule) {
            case 'fine':
                return [line(x, banner.line * 0.55)]
            case 'double':
                return [
                    line(x - banner.line * 1.1, banner.line * 0.6),
                    line(x + banner.line * 1.1, banner.line * 0.6)
                ]
            case 'short':
                return [line(x, banner.line, banner.height * 0.1)]
            case 'line':
                return [line(x, banner.line)]
            default:
                return []
        }
    })
    // An inked rule: one stroke or more, each swelling from fine ends to its middle, as a pen
    // draws it; thinner, shorter, broken where the pen lifted, its edges wavering a little
    // differently on each card, or in thinner ink.
    const inkedRule = $derived.by(() => {
        if (!bannerRule.startsWith('inked')) return undefined
        const way = bannerRule
        const x = banner.x + numeralColumn
        const top = banner.y + banner.line * 0.5
        const foot = banner.y + banner.height
        const line = banner.line
        // The same wavering for a card each time it is drawn.
        let seed = (cardId + 1) * 2654435761
        const wobble = () => {
            seed = (seed ^ (seed >>> 15)) * 2246822507
            seed = (seed ^ (seed >>> 13)) * 3266489909
            return (((seed ^ (seed >>> 16)) >>> 0) / 4294967296) * 2 - 1
        }
        const rough = way === 'inked-rough' || way === 'inked-rough-short'
        const swell = (way === 'inked' ? 0.85 : way === 'inked-faint' ? 0.5 : 0.6) * line
        const pieces: [number, number][] =
            way === 'inked-short'
                ? [[0.16, 0.84]]
                : way === 'inked-rough-short'
                  ? [[0.12, 0.8]]
                  : way === 'inked-broken'
                    ? [
                          [0.04, 0.44],
                          [0.56, 0.97]
                      ]
                    : [[0, 1]]
        const lean = rough ? wobble() * line * 0.6 : 0
        return pieces
            .map(([from, to]) => {
                const steps = 8
                const left: string[] = []
                const right: string[] = []
                for (let step = 0; step <= steps; step++) {
                    const t = step / steps
                    const y = top + (foot - top) * (from + (to - from) * t)
                    const middle = x + lean * ((y - top) / (foot - top) - 0.5)
                    const half = Math.max(0.05 * line, swell * Math.sin(Math.PI * t) ** 0.7)
                    const waver = rough ? wobble() * line * 0.18 : 0
                    left.push(`${middle - half + waver} ${y}`)
                    right.unshift(`${middle + half + waver} ${y}`)
                }
                return `M ${left.join(' L ')} L ${right.join(' L ')} Z`
            })
            .join(' ')
    })
    const inkedFaint = $derived(bannerRule === 'inked-faint')
    // The art's full stop: an inked dot a little wider than the letters' stems, raised a little
    // off the line, a space after the name, never quite the same twice: the lettering's own stop,
    // drawn larger, its size, the space added and the lift (as shares of the name's size)
    // varying a little from card to card, the same each time a card is drawn.
    const stop = $derived.by(() => {
        let seed = (cardId + 7) * 2654435761
        const vary = () => {
            seed = (seed ^ (seed >>> 15)) * 2246822507
            seed = (seed ^ (seed >>> 13)) * 3266489909
            return (((seed ^ (seed >>> 16)) >>> 0) / 4294967296) * 2 - 1
        }
        return {
            size: 1.35 + vary() * 0.11,
            gap: -0.02 + vary() * 0.05,
            rise: 0.012 + vary() * 0.012
        }
    })
    // The name's letters, its J drawn as the art draws it, sitting on the line as tall as the
    // capitals: the lettering's J, whose tail drops below the line (off a square tile's foot),
    // drawn smaller and lifted by its tail's depth, the letters after it set back down. As
    // shares of the name's size.
    const J_SIZE = 0.76
    const J_LIFT = 0.17
    // The weight its strokes lose drawn smaller, given back as ink round them: a capital's stem
    // is about a tenth of the lettering's size, and loses a quarter of it.
    const J_INK = 0.024
    // And the room it loses drawn smaller, given back before the letter after it.
    const J_ROOM = 0.06
    // Its Q too, an O with a short tail kicked out from the foot of its bowl, where the
    // lettering's own Q sweeps far under the next letter: the lettering's O, and over it (once
    // the name is laid out, wherever its O has landed) the lettering's comma turned about,
    // smaller and flatter. As shares of the name's size: how far in from the O's right edge the
    // tail starts, how high, its width, how far it is drawn across and up, and its turn
    // (anticlockwise, in degrees).
    const Q_TAIL = { in: 0.38, up: 0.03, width: 0.22, across: 0.9, tall: 0.8, turn: 45 }
    let qTails: { x: number }[] = $state([])
    function measureTails(text: SVGTextElement) {
        qTails = qPlaces.flatMap((index) => {
            if (index >= (text.textContent?.length ?? 0)) return []
            const box = text.getExtentOfChar(index)
            return [{ x: box.x + box.width }]
        })
    }
    function lettered(words: string): {
        text: string
        size?: number
        dx?: number
        dy?: number
        ink?: number
    }[] {
        let lifted = false
        return words
            .replace(/Q/g, 'O')
            .split(/(J)/)
            .filter((part) => part !== '')
            .map((part) => {
                if (part === 'J') {
                    const back = lifted ? J_LIFT : 0
                    lifted = true
                    return { text: part, size: J_SIZE, dy: back - J_LIFT, ink: J_INK }
                }
                const after = lifted
                lifted = false
                return after ? { text: part, dx: J_ROOM, dy: J_LIFT } : { text: part }
            })
    }
    const bannerWords = $derived.by(() => {
        const [named, after] = cardName(cardId).toUpperCase().split(' OF ')
        const before = numeralShown && numeral === 'prefix' ? `${numeralText}. ${named}` : named
        return { before, after }
    })
    // Where each Q's O stands in the laid-out name, by its letter's place in it.
    const qPlaces = $derived.by(() => {
        const { before, after } = bannerWords
        const laid = before + (after !== undefined ? ` of ${after}` : '')
        return [...laid].flatMap((letter, index) => (letter === 'Q' ? [index] : []))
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
    // The space before the "of", set by eye to the letter it follows: the "of" sits low and small,
    // so what counts is the letter's lower half. A T's is only its stem, leaving the most room;
    // an O's and a G's bowls, an N's and D's straight sides, less; an E's or L's foot reaches out
    // to it, and an R's or K's leg further. As shares of the name's size, more space or less.
    const OF_SPACE: Record<string, number> = {
        T: -0.1,
        O: -0.05,
        G: -0.03,
        N: -0.04,
        D: -0.04,
        R: 0.09,
        K: 0.09
    }
    const ofShift = $derived.by(() => {
        const shift = banner.font * 0.085 * 10
        const clear = banner.font * (OF_SPACE[bannerWords.before.slice(-1)] ?? 0) * 10
        return `0 ${shift + clear} 0 ${-shift}`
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
                measureTails(text)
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
    {#if bannerGround === 'printed'}
        <pattern
            id="{uid}-ground"
            patternUnits="userSpaceOnUse"
            x={banner.x}
            y={banner.y}
            width={groundTile.width}
            height={groundTile.height}
        >
            <image
                href={bannerGroundUrl}
                width={groundTile.width}
                height={groundTile.height}
                preserveAspectRatio="none"
            ></image>
        </pattern>
    {/if}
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
    {#if coins && numeralShown && (numeral === 'corners' || numeral === 'top')}
        <g opacity={shape < 1 ? shape : undefined}>
            {#each numeralMarks.marks as mark, index (index)}
                <g transform="translate({mark.x} {mark.y}) rotate({mark.turn}) scale({textScale})">
                    <text
                        text-anchor={mark.anchor}
                        dy={numeralMarks.font * 0.35 * 10}
                        font-size={numeralMarks.font * 10}
                        font-family="Georgia, 'Times New Roman', serif"
                        font-weight="700"
                        letter-spacing={numeralMarks.font * 0.04 * 10}
                        fill="#1c1512"
                        stroke="#f3ecd9"
                        stroke-width={numeralMarks.font * 0.22 * 10}
                        stroke-linejoin="round"
                        paint-order="stroke">{numeralGlyph}</text
                    >
                </g>
            {/each}
        </g>
    {/if}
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
                fill={bannerGround === 'printed' ? `url(#${uid}-ground)` : '#d3cac7'}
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
        {#if numeralColumn > 0}
            <g opacity={shape < 1 ? shape : undefined}>
                {#each ruleLines as rule, index (index)}
                    <line
                        x1={rule.x}
                        x2={rule.x}
                        y1={rule.top}
                        y2={rule.foot}
                        stroke="#1c1512"
                        stroke-width={rule.width}
                    ></line>
                {/each}
                {#if inkedRule}
                    <path
                        d={inkedRule}
                        fill="#1c1512"
                        fill-opacity={inkedFaint ? 0.6 : undefined}
                        stroke-linejoin="round"
                    ></path>
                {/if}
                <g
                    transform="translate({banner.x +
                        numeralMiddle} {banner.middle}) scale({textScale *
                        numeralSqueeze} {textScale})"
                >
                    <text
                        text-anchor="middle"
                        {@attach measureNumeral}
                        dy={banner.font * numeralSize * 0.35 * 10}
                        font-size={banner.font * numeralSize * 10}
                        font-family={lettering.family}
                        font-weight={lettering.weight}
                        stroke={lettering.ink ? '#1c1512' : undefined}
                        stroke-width={banner.font * numeralSize * lettering.ink * 10}
                        stroke-linejoin="round"
                        fill="#1c1512">{numeralGlyph}</text
                    >
                </g>
            </g>
        {/if}
        <g
            transform="translate({nameSpan.middle} {banner.middle +
                banner.font * 0.35}) scale({textScale})"
            opacity={bannerShown < 1 ? bannerShown : undefined}
        >
            <!-- Its baseline set by the group, as the letters' own shifts (a lifted J) would
                 otherwise stand in for a shift on the text. -->
            <text
                text-anchor="middle"
                font-size={banner.font * 10}
                lengthAdjust="spacingAndGlyphs"
                {@attach fitTo(nameSpan.room * 10, `${bannerWords.before} ${bannerWords.after}`)}
                font-family={lettering.family}
                font-weight={lettering.weight}
                stroke={lettering.ink ? '#1c1512' : undefined}
                stroke-width={banner.font * lettering.ink * 10}
                stroke-linejoin="round"
                letter-spacing={banner.font * 0.06 * 10}
                fill="#1c1512"
                >{#each lettered(bannerWords.before) as part, index (index)}<tspan
                        font-size={part.size ? banner.font * part.size * 10 : undefined}
                        stroke={part.ink ? '#1c1512' : undefined}
                        stroke-width={part.ink
                            ? banner.font * (lettering.ink + part.ink) * 10
                            : undefined}
                        stroke-linejoin={part.ink ? 'round' : undefined}
                        dx={part.dx ? banner.font * part.dx * 10 : undefined}
                        dy={part.dy ? banner.font * part.dy * 10 : undefined}>{part.text}</tspan
                    >{/each}{#if bannerWords.after !== undefined}<tspan
                        font-size={banner.font * 0.52 * 10}
                        font-family="Georgia, 'Times New Roman', serif"
                        font-weight="700"
                        font-style="italic"
                        stroke="#1c1512"
                        stroke-width={banner.font * 0.035 * 10}
                        stroke-linejoin="round"
                        rotate="0 -30 -30 0"
                        dx={ofShift}
                        dy={ofSteps}>{' of '}</tspan
                    >{#each lettered(bannerWords.after) as part, index (index)}<tspan
                            font-size={part.size ? banner.font * part.size * 10 : undefined}
                            stroke={part.ink ? '#1c1512' : undefined}
                            stroke-width={part.ink
                                ? banner.font * (lettering.ink + part.ink) * 10
                                : undefined}
                            stroke-linejoin={part.ink ? 'round' : undefined}
                            dx={part.dx ? banner.font * part.dx * 10 : undefined}
                            dy={part.dy ? banner.font * part.dy * 10 : undefined}>{part.text}</tspan
                        >{/each}{/if}{#if bannerStop === 'raised'}{' '}<tspan
                        font-size={banner.font * stop.size * 10}
                        dx={banner.font * stop.gap * 10}
                        dy={-banner.font * stop.rise * 10}>.</tspan
                    >{:else}{bannerStop === 'spaced' ? ' .' : '.'}{/if}</text
            >
            <!-- Each Q's tail, over the O it is lettered as. -->
            {#each qTails as tail, index (index)}
                <g
                    transform="translate({tail.x -
                        banner.font * (Q_TAIL.in - Q_TAIL.width / 2) * 10} {-banner.font *
                        Q_TAIL.up *
                        10}) rotate({-Q_TAIL.turn}) scale({-Q_TAIL.across} {Q_TAIL.tall})"
                >
                    <text
                        text-anchor="middle"
                        font-size={banner.font * 10}
                        font-family={lettering.family}
                        font-weight={lettering.weight}
                        stroke={lettering.ink ? '#1c1512' : undefined}
                        stroke-width={banner.font * lettering.ink * 10}
                        stroke-linejoin="round"
                        fill="#1c1512">,</text
                    >
                </g>
            {/each}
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
    stroke-width={edgeLine}
></rect>
