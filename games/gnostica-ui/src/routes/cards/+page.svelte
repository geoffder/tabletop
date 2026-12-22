<script lang="ts">
    // Every card face side by side, to look the deck over, or the looks still to choose between
    // (?sheet=variants). Not part of the game.
    import { ALL_CARDS, Major, minorCard, Suit } from '@tabletop/gnostica'
    import { page } from '$app/state'
    import { coinSlots, coinSpots } from '$lib/board/coins.js'
    import { MINIMAL_STYLE, type MinimalStyle } from '$lib/board/emblems.js'
    import { SQUARE_SIDE } from '$lib/board/geometry.js'
    import CardDrawing from '$lib/components/CardDrawing.svelte'
    import { COIN_THICKNESS, coinLook } from '$lib/board/coinLook.svelte.js'
    import {
        type BannerFont,
        type BannerGround,
        type BannerRule,
        SQUARE_NUMERALS,
        type SquareNumeral
    } from '$lib/board/squareCut.js'

    const params = $derived(page.url.searchParams)
    const square = $derived(params.get('square') === '1')
    const only = $derived(params.get('cards'))
    const cards = $derived(only ? only.split(',').map(Number) : ALL_CARDS)
    const size = $derived(
        square ? { width: SQUARE_SIDE, height: SQUARE_SIDE } : { width: 140, height: 240 }
    )
    // Any of the style's settings given in the address, as ?colour=wash&crownPlace=break.
    const base: MinimalStyle = $derived.by(() => {
        const style: Record<string, unknown> = { ...MINIMAL_STYLE }
        for (const [key, value] of Object.entries(MINIMAL_STYLE)) {
            const given = params.get(key)
            if (given === null) continue
            style[key] =
                typeof value === 'boolean'
                    ? given !== '0'
                    : typeof value === 'number'
                      ? Number(given)
                      : Array.isArray(value)
                        ? given.split(',')
                        : given
        }
        return style as MinimalStyle
    })
    const pipNames = $derived(params.get('pipNames') !== '0')
    // The tarot art in place of the minimal faces (?faces=tarot), and the coins' trial size and
    // thickness (?coinSize=1.45&coinThickness=0.28).
    const plain = $derived(params.get('faces') !== 'tarot')
    // Where a square tile's major shows its numeral (?numeral=plate), or every way, a row each,
    // on the majors given (?sheet=numerals&cards=0,13).
    const numeral = $derived((params.get('numeral') ?? 'tight') as SquareNumeral)
    // The banner's numeral's size, as a share of the name's (?numeralSize=1).
    const numeralSize = $derived(Number(params.get('numeralSize') ?? 0.8))
    // The drawn banner's lettering, ground and rule (?bannerFont=della&bannerGround=printed
    // &bannerRule=short), or the ways still to choose between, a row each (?sheet=banners).
    type Banner = {
        font: BannerFont
        ground: BannerGround
        rule: BannerRule
        stop?: 'tight' | 'spaced' | 'raised'
    }
    const bannerAsked: Banner = $derived({
        font: (params.get('bannerFont') ?? 'fell') as BannerFont,
        ground: (params.get('bannerGround') ?? 'printed') as BannerGround,
        rule: (params.get('bannerRule') ?? 'none') as BannerRule,
        stop: (['spaced', 'tight'].includes(params.get('bannerStop') ?? '')
            ? params.get('bannerStop')
            : 'raised') as Banner['stop']
    })
    // Each rule between a numeral and the name, in the banner asked for (?sheet=rules).
    const RULES: BannerRule[] = [
        'inked',
        'inked-thin',
        'inked-short',
        'inked-broken',
        'inked-rough',
        'inked-faint',
        'inked-rough-short',
        'none'
    ]
    const BANNERS: { title: string; banner: Banner }[] = [
        {
            title: 'Now: Georgia, flat ground, line',
            banner: { font: 'georgia', ground: 'flat', rule: 'line' }
        },
        {
            title: 'Georgia, printed ground',
            banner: { font: 'georgia', ground: 'printed', rule: 'line' }
        },
        {
            title: 'Della Respira, printed',
            banner: { font: 'della', ground: 'printed', rule: 'line' }
        },
        {
            title: 'Marcellus SC, printed',
            banner: { font: 'marcellus', ground: 'printed', rule: 'line' }
        },
        {
            title: 'IM Fell English SC, printed',
            banner: { font: 'fell', ground: 'printed', rule: 'line' }
        },
        {
            title: 'Della Respira, printed, short rule',
            banner: { font: 'della', ground: 'printed', rule: 'short' }
        },
        {
            title: 'Della Respira, printed, double rule',
            banner: { font: 'della', ground: 'printed', rule: 'double' }
        }
    ]
    $effect(() => {
        coinLook.size = Number(params.get('coinSize') ?? 1)
        coinLook.thickness = Number(params.get('coinThickness') ?? COIN_THICKNESS)
    })

    type Tile = { label: string; cardId: number; look?: Partial<MinimalStyle> }
    type Row = { title: string; tiles: Tile[] }
    const queen = minorCard(Suit.Cups, 13)
    const seven = minorCard(Suit.Swords, 7)
    const king = minorCard(Suit.Rods, 14)
    const emblem = (label: string, cardId: number, name?: string): Tile => ({
        label,
        cardId,
        look: name ? { emblems: [name] } : {}
    })
    const ROWS: Row[] = [
        {
            title: 'Emblems',
            tiles: [
                emblem('Empress', Major.Empress),
                emblem('Emperor', Major.Emperor),
                emblem('Devil', Major.Devil),
                emblem('World', Major.World),
                emblem('Strength', Major.Strength),
                emblem('Strength: faceted', Major.Strength, 'strength-faceted')
            ]
        },
        ...(['mono', 'ring', 'emblem', 'name', 'wash'] as const).map((colour) => ({
            title: `Colour: ${colour}`,
            tiles: [Major.Lovers, Major.Death, seven, queen, minorCard(Suit.Discs, 4), king].map(
                (cardId) => ({ label: colour, cardId, look: { colour } })
            )
        }))
    ]
</script>

{#snippet card(
    cardId: number,
    look: MinimalStyle,
    numeralAt: SquareNumeral = numeral,
    banner: Banner = bannerAsked
)}
    <svg
        data-card={cardId}
        viewBox="{-size.width / 2 - 2} {-size.height / 2 - 2} {size.width + 4} {size.height + 4}"
        width={size.width + 4}
        height={size.height + 4}
    >
        <CardDrawing
            {cardId}
            width={size.width}
            height={size.height}
            {plain}
            {pipNames}
            {look}
            numeral={numeralAt}
            {numeralSize}
            bannerFont={banner.font}
            bannerGround={banner.ground}
            bannerRule={banner.rule}
            bannerStop={banner.stop}
            coins={coinSpots(size, coinSlots(cardId).length)}
        />
    </svg>
{/snippet}

{#if params.get('sheet') === 'rules'}
    <div class="sheet">
        {#each RULES as rule (rule)}
            <h2>Rule: {rule}</h2>
            <div class="deck">
                {#each cards as cardId (cardId)}
                    {@render card(cardId, base, numeral, { ...bannerAsked, rule })}
                {/each}
            </div>
        {/each}
    </div>
{:else if params.get('sheet') === 'banners'}
    <div class="sheet">
        {#each BANNERS as row (row.title)}
            <h2>{row.title}</h2>
            <div class="deck">
                {#each cards as cardId (cardId)}
                    {@render card(cardId, base, numeral, row.banner)}
                {/each}
            </div>
        {/each}
    </div>
{:else if params.get('sheet') === 'numerals'}
    <div class="sheet">
        {#each SQUARE_NUMERALS as way (way)}
            <h2>Numeral: {way}</h2>
            <div class="deck">
                {#each cards as cardId (cardId)}
                    {@render card(cardId, base, way)}
                {/each}
            </div>
        {/each}
    </div>
{:else if params.get('sheet') === 'variants'}
    <div class="sheet">
        {#each ROWS as row (row.title)}
            <h2>{row.title}</h2>
            <div class="deck">
                {#each row.tiles as tile, index (index)}
                    <figure>
                        {@render card(tile.cardId, { ...base, ...tile.look })}
                        <figcaption>{tile.label}</figcaption>
                    </figure>
                {/each}
            </div>
        {/each}
    </div>
{:else}
    <div class="deck sheet">
        {#each cards as cardId (cardId)}
            {@render card(cardId, base)}
        {/each}
    </div>
{/if}

<style>
    .sheet {
        padding: 12px;
        background: #3b3550;
        color: #eee;
        font: 13px sans-serif;
    }
    .deck {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
    }
    h2 {
        margin: 6px 0;
        font-weight: 700;
    }
    figure {
        margin: 0;
        text-align: center;
    }
</style>
