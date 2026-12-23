<script lang="ts">
    import { sizeName } from '@tabletop/card-territory'
    import { PromptPanel } from '@tabletop/card-territory-ui'
    import { cardName, MachineState } from '@tabletop/zark-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { describeAction } from '$lib/history/describe.js'

    const session = getGameSession()
    const state = $derived(session.gameState)
    const ended = $derived(state.result !== undefined && !session.isViewingHistory)
    const acting = $derived(
        !session.isViewingHistory && !ended && session.actingFaction !== undefined
    )
    const nameOf = (factionId: number) => session.factionLabel(factionId)
    // While waiting: the last thing that happened.
    const lastLine = $derived.by(() => {
        for (const action of session.actions.slice(0, state.actionCount).toReversed()) {
            const line = describeAction(action, nameOf)
            if (line) return line
        }
        return undefined
    })
    const [picked] = $derived(session.picks)
</script>

{#snippet button(label: string, onclick: () => void, quiet = false)}
    <button type="button" class="inline" class:quiet {onclick}>{label}</button>
{/snippet}

<PromptPanel>
    {#if ended}
        <span
            >{state.win ? nameOf(state.win.factionId) : 'Someone'} holds a power block and wins</span
        >
    {:else if !acting}
        <span
            >{lastLine ??
                (state.machineState === MachineState.Bidding
                    ? 'Choosing cards for first place'
                    : 'The game begins')}</span
        >
    {:else if session.canBid}
        <span
            >Choose a number card face down for first place
            {#if picked !== undefined}{@render button(`Choose ${cardName(picked)}`, () =>
                    session.bid()
                )}{/if}</span
        >
    {:else if session.canPlaceStarter}
        <span>Lay your starting card beside any card</span>
    {:else if session.canDrawCard}
        <span
            >Your turn begins with a card from the draw pile: {@render button('Draw a card', () =>
                session.drawCard()
            )}</span
        >
    {:else if session.canDiscard}
        <span
            >Discard down to six: choose {session.excess} card{session.excess > 1 ? 's' : ''}
            {#if session.picks.length === session.excess}{@render button('Discard', () =>
                    session.discard()
                )}{/if}</span
        >
    {:else if session.victim !== undefined}
        <span
            >Spend them on that pyramid: {@render button('Demolish it', () => session.attack())}
            {#each session.convertSizes as size (size)}{@render button(
                    `Convert to your ${sizeName(size)}`,
                    () => session.attack(size)
                )}{/each}</span
        >
    {:else if session.pickedFor === 'build'}
        <span
            >Tap a marked space to build <strong class="name">{cardName(picked ?? 0)}</strong></span
        >
    {:else if session.pickedFor === 'fly'}
        <span
            >{session.selectedSpace === undefined
                ? 'Tap a card you occupy to fly it, or pick face cards to attack'
                : 'Tap where to fly it'}</span
        >
    {:else if session.pickedFor === 'attack'}
        <span>Tap a pyramid in reach to attack, or pick more cards</span>
    {:else if session.selectedPiece !== undefined}
        <span
            >Tap a card beside it to move there, or
            {#if session.canGrowSelected}{@render button('Grow', () => session.grow())}{/if}
            {#if session.canSpawnSelected}{@render button('Spawn a small here', () =>
                    session.spawn()
                )}{/if}</span
        >
    {:else}
        <span
            >{session.canHatch
                ? 'You have no pyramids: pick a number card to hatch a new card, or'
                : 'Pick a card from your hand to build, fly or attack, tap a pyramid of yours, or'}
            {@render button('Draw three more', () => session.drawMore())}</span
        >
    {/if}
</PromptPanel>
