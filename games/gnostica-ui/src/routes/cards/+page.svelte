<script lang="ts">
    // Every card face side by side, to look the deck over, or the looks still to choose between
    // (?sheet=variants). Not part of the game.
    import { ALL_CARDS, Major, minorCard, Suit } from '@tabletop/gnostica'
    import { page } from '$app/state'
    import { coinSlots, coinSpots } from '$lib/board/coins.js'
    import { MINIMAL_STYLE, type MinimalStyle } from '$lib/board/emblems.js'
    import { SQUARE_SIDE } from '$lib/board/geometry.js'
    import CardDrawing from '$lib/components/CardDrawing.svelte'

    const params = $derived(page.url.searchParams)
    const square = $derived(params.get('square') === '1')
    const only = $derived(params.get('cards'))
    const cards = $derived(only ? only.split(',').map(Number) : ALL_CARDS)
    const size = $derived(
        square ? { width: SQUARE_SIDE, height: SQUARE_SIDE } : { width: 140, height: 240 }
    )
    // Any of the style's settings given in the address, as ?frame=band&innerRing=0.
    const base: MinimalStyle = $derived.by(() => {
        const style: Record<string, unknown> = { ...MINIMAL_STYLE }
        for (const [key, value] of Object.entries(MINIMAL_STYLE)) {
            const given = params.get(key)
            if (given === null) continue
            style[key] =
                typeof value === 'boolean'
                    ? given !== '0'
                    : Array.isArray(value)
                      ? given.split(',')
                      : given
        }
        return style as MinimalStyle
    })
    const pipNames = $derived(params.get('pipNames') !== '0')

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
        })),
        {
            title: 'Frames',
            tiles: (['line', 'double', 'edge', 'corners'] as const).flatMap((frame) => [
                { label: frame, cardId: Major.Lovers, look: { frame } },
                { label: frame, cardId: seven, look: { frame } },
                { label: frame, cardId: king, look: { frame } }
            ])
        },
        ...(['small', 'large', 'corner', 'ring'] as const).map((number) => ({
            title: `Number: ${number}`,
            tiles: [
                Major.Fool,
                Major.Moon,
                minorCard(Suit.Cups, 1),
                seven,
                minorCard(Suit.Discs, 10),
                queen,
                king
            ].map((cardId) => ({ label: number, cardId, look: { number } }))
        }))
    ]
</script>

{#snippet card(cardId: number, look: MinimalStyle)}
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
            plain
            {pipNames}
            {look}
            coins={coinSpots(size, coinSlots(cardId).length)}
        />
    </svg>
{/snippet}

{#if params.get('sheet') === 'variants'}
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
