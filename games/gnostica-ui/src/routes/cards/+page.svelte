<script lang="ts">
    // Every card face side by side, to look the deck over. Not part of the game.
    import { ALL_CARDS } from '@tabletop/gnostica'
    import { afterNavigate } from '$app/navigation'
    import { page } from '$app/state'
    import { coinSlots, coinSpots } from '$lib/board/coins.js'
    import { MINIMAL_STYLE, type MinimalStyle } from '$lib/board/emblems.js'
    import { SQUARE_SIDE } from '$lib/board/geometry.js'
    import CardDrawing from '$lib/components/CardDrawing.svelte'
    import { COIN_THICKNESS, coinLook } from '$lib/board/coinLook.svelte.js'
    import {
        INDEX_FEET,
        INDEX_FILLS,
        INDEX_OUTLINES,
        indexLook,
        indexMark
    } from '$lib/board/indexLook.svelte.js'

    const params = $derived(page.url.searchParams)
    const square = $derived(params.get('square') === '1')
    const only = $derived(params.get('cards'))
    // Only the pips, two to ten (?pips=1).
    const pips = $derived(params.get('pips') === '1')
    const cards = $derived(
        (only ? only.split(',').map(Number) : ALL_CARDS).filter(
            (cardId) => !pips || indexMark(cardId) !== undefined
        )
    )
    // The corner numbers (?indices=1), in a look (?fill=white&outline=medium&foot=turned).
    const indices = $derived(params.get('indices') === '1')
    const size = $derived(
        square ? { width: SQUARE_SIDE, height: SQUARE_SIDE } : { width: 140, height: 240 }
    )
    // Any of the style's settings given in the address, as ?colour=wash&negative=1.
    function given<Key extends keyof MinimalStyle>(
        key: Key,
        parse: (text: string) => MinimalStyle[Key]
    ): MinimalStyle[Key] {
        const text = params.get(key)
        return text === null ? MINIMAL_STYLE[key] : parse(text)
    }
    const look: MinimalStyle = $derived({
        colour: given('colour', (text) => (text === 'wash' ? 'wash' : 'mono')),
        wash: given('wash', Number),
        negative: given('negative', (text) => text !== '0'),
        dodge: given('dodge', Number)
    })
    const pipNames = $derived(params.get('pipNames') !== '0')
    // The tarot art in place of the minimal faces (?faces=tarot), and the coins' size and
    // thickness (?coinSize=1.45&coinThickness=0.28).
    const plain = $derived(params.get('faces') !== 'tarot')
    afterNavigate(({ to }) => {
        const given = to?.url.searchParams
        coinLook.size = Number(given?.get('coinSize') ?? 1)
        coinLook.thickness = Number(given?.get('coinThickness') ?? COIN_THICKNESS)
        const pick = <Value extends string>(
            options: readonly { value: Value }[],
            text: string | null | undefined
        ): Value | undefined => options.find((option) => option.value === text)?.value
        indexLook.fill = pick(INDEX_FILLS, given?.get('fill')) ?? 'black'
        indexLook.outline = pick(INDEX_OUTLINES, given?.get('outline')) ?? 'thin'
        indexLook.foot = pick(INDEX_FEET, given?.get('foot')) ?? 'turned'
    })
</script>

<div class="deck">
    {#each cards as cardId (cardId)}
        <svg
            data-card={cardId}
            viewBox="{-size.width / 2 - 2} {-size.height / 2 - 2} {size.width + 4} {size.height +
                4}"
            width={size.width + 4}
            height={size.height + 4}
        >
            <CardDrawing
                {cardId}
                width={size.width}
                height={size.height}
                {plain}
                {pipNames}
                {indices}
                {look}
                coins={coinSpots(size, coinSlots(cardId).length)}
            />
        </svg>
    {/each}
</div>

<style>
    .deck {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        padding: 12px;
        background: #3b3550;
    }
</style>
