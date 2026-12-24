<script lang="ts">
    import { PyramidSize, sizeName } from '@tabletop/card-territory'
    import { asPyramidColor, GameEnd, PromptPanel, PyramidGlyph } from '@tabletop/card-territory-ui'
    import { attackTotal, cardName, MachineState, STOCK } from '@tabletop/zark-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const session = getGameSession()
    const state = $derived(session.gameState)
    const [picked] = $derived(session.picks)
    // The viewer's own colour, for the pyramids a choice adds.
    const ownColor = $derived(
        session.myFaction ? asPyramidColor(session.myFaction.color) : undefined
    )
    // The cards an attack spends draw one for each point over the pyramid's size.
    const overpowering = $derived(
        session.victim === undefined ? 0 : attackTotal(session.picks) - STOCK.sizeOf(session.victim)
    )
    const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`
</script>

{#snippet noUndo()}
    <em class="note">(can't be undone)</em>
{/snippet}

{#snippet button(label: string, onclick: () => void, quiet = false, disabled = false)}
    <button type="button" class="inline" class:quiet {disabled} {onclick}>{label}</button>
{/snippet}

<!-- A pyramid of the viewer's own colour, as a button: one an action adds. -->
{#snippet pyramidButton(size: PyramidSize, label: string, onclick: () => void, prefix = '')}
    <button type="button" class="inline pyramid" aria-label={label} title={label} {onclick}
        >{prefix}{#if ownColor}<span class="glyph"><PyramidGlyph color={ownColor} {size} /></span
            >{:else}{sizeName(size)}{/if}</button
    >
{/snippet}

<PromptPanel>
    {#if session.ended}
        <GameEnd>
            {#snippet detail()}By holding all three cards of a power block{/snippet}
        </GameEnd>
    {:else if !session.acting}
        <span
            >{session.lastLine ??
                (state.machineState === MachineState.Bidding
                    ? 'Bidding for turn order'
                    : 'The game begins')}</span
        >
    {:else if session.canBid}
        <!-- Choosing the card is the bid. -->
        <span>Blind bid a number card for turn order</span>
    {:else if session.canPlaceStarter}
        <span>Lay your starting card</span>
    {:else if session.canDrawCard}
        <span>{@render button('Draw', () => session.drawCard())} a card to begin your turn</span>
    {:else if session.canDiscard}
        <span
            >{@render button(
                'Discard',
                () => session.discard(),
                false,
                session.picks.length !== session.excess
            )}
            {plural(session.excess, 'card')} down to six.</span
        >
    {:else if session.victim !== undefined}
        <span
            >{@render button('Demolish', () => session.attack())}
            {#if session.convertSizes.length > 0}or convert to your
                {#each session.convertSizes as size (size)}{@render pyramidButton(
                        size,
                        `Convert to your ${sizeName(size)}`,
                        () => session.attack(size)
                    )}{/each}{/if}
            {#if overpowering > 0}+{plural(overpowering, 'card')} for overpowering {@render noUndo()}{/if}</span
        >
    {:else if session.pickedFor === 'build'}
        <span
            >Build <strong class="name">{cardName(picked ?? 0)}</strong>
            {session.canHatch ? 'anywhere to hatch a small' : 'beside a card you occupy'}</span
        >
    {:else if session.pickedFor === 'fly'}
        <span
            >{session.selectedSpace === undefined
                ? 'Fly a card you occupy, attack a small, or add face cards for strength'
                : 'Fly it beside another card'}</span
        >
    {:else if session.pickedFor === 'attack'}
        <span>Attack a pyramid (strength {attackTotal(session.picks)}), or add face cards</span>
    {:else if session.selectedPiece !== undefined}
        {@const grow = session.canGrowSelected}
        {@const spawn = session.canSpawnSelected}
        <span
            >Move{#if grow && spawn},{:else if grow || spawn}&nbsp;or{/if}
            {#if grow}{@render button('Grow', () => session.grow())}{/if}{#if grow && spawn}, or{/if}
            {#if spawn}{@render pyramidButton(
                    PyramidSize.Small,
                    'Spawn a small',
                    () => session.spawn(),
                    'Spawn a '
                )}{/if}</span
        >
    {:else}
        <span
            >{session.canHatch
                ? 'Build anywhere to hatch a small, or'
                : 'Play a card, use a pyramid, or'}
            {@render button('Draw 3', () => session.drawMore())}</span
        >
    {/if}
</PromptPanel>

<style>
    .inline.pyramid {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        vertical-align: middle;
    }

    .glyph {
        display: block;
    }

    .note {
        opacity: 0.75;
    }
</style>
