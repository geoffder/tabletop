<script lang="ts">
    import { cardName, MachineState } from '@tabletop/zarcana'
    import { PowerCoin, PromptPanel } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { describeAction } from '$lib/history/describe.js'
    import { powerCoin } from '$lib/board/cardFaces.js'
    import { powerDoes } from '$lib/model/names.js'

    const session = getGameSession()
    const state = $derived(session.gameState)
    const frame = $derived(state.currentFrame())
    const ended = $derived(state.result !== undefined && !session.isViewingHistory)
    const acting = $derived(
        !session.isViewingHistory && !ended && session.actingFaction !== undefined
    )
    const drawCounts = $derived(Array.from({ length: session.drawRoom }, (_, index) => index + 1))
    const nameOf = (factionId: number) => session.factionLabel(factionId)
    // While waiting: the last thing that happened.
    const lastLine = $derived.by(() => {
        for (const action of session.actions.slice(0, state.actionCount).toReversed()) {
            const line = describeAction(action, nameOf)
            if (line) return line
        }
        return undefined
    })
    const winners = $derived(
        state.factions
            .filter((faction) => state.winningPlayerIds.includes(faction.playerId))
            .map((faction) => nameOf(faction.id))
    )
</script>

{#snippet button(label: string, onclick: () => void, quiet = false)}
    <button type="button" class="inline" class:quiet {onclick}>{label}</button>
{/snippet}

<PromptPanel>
    {#if ended}
        <span
            >{winners.join(' and ')}
            {winners.length > 1 ? 'share the win' : 'wins'}:
            {state.factions
                .map((faction) => `${nameOf(faction.id)} ${state.scoreOf(faction.id)}`)
                .join(', ')}</span
        >
    {:else if !acting}
        <span
            >{lastLine ??
                (session.isViewingHistory ? 'The game begins' : 'Bidding for first place')}</span
        >
    {:else if session.canBid}
        {@const [picked] = session.picks}
        <span
            >{state.mandatoryBids
                ? 'Bid again: choose a card for first place'
                : 'Choose a card to bid for first place, or'}
            {#if picked !== undefined}{@render button(`Bid ${cardName(picked)}`, () =>
                    session.bid(false)
                )}{/if}
            {#if !state.mandatoryBids}{@render button(
                    'Hold back',
                    () => session.bid(true),
                    true
                )}{/if}</span
        >
    {:else if session.canPayTribute}
        <span
            >The Emperor demands {session.pickCount} of your cards: choose them
            {#if session.picks.length === session.pickCount}{@render button('Hand them over', () =>
                    session.payTribute()
                )}{/if}</span
        >
    {:else if session.pickMode === 'wild'}
        <span
            >Choose two cards of one suit, or two major arcana, to discard for a wild power
            {#if session.picks.length === 2}{@render button('Discard them', () =>
                    session.discardForWild()
                )}{/if}
            {@render button('Cancel', () => session.cancelMode(), true)}</span
        >
    {:else if session.reorienting}
        {@const count = session.newFacings.length}
        <span
            >Tap your pyramids to point them anew
            {#if count > 0}{@render button(`Turn ${count}`, () => session.sendReorient())}{/if}
            {@render button('Cancel', () => session.cancelMode(), true)}</span
        >
    {:else if session.canStart || session.isChoosingOption}
        <span
            >{session.canStart
                ? 'Stand a small pyramid on any card, or'
                : 'Play a card from your hand, use a card you stand on, or'}
            {#if drawCounts.length > 0}draw {#each drawCounts as count (count)}{@render button(
                        String(count),
                        () => session.draw(count)
                    )}{/each}{/if}
            {#if session.canReorient}{@render button('Reorient', () =>
                    session.startReorient()
                )}{/if}
            {#if session.canWild}{@render button('Discard two for wild', () =>
                    session.startWild()
                )}{/if}
            {#if session.canCallEnd}{@render button('Call the end', () => session.callEnd())}{/if}
            {@render button('Pass', () => session.pass(), true)}
            {#if state.turn && state.turn.extraTurns > 0}<em class="note">(another turn to come)</em
                >{/if}</span
        >
    {:else if frame}
        {@const coin = powerCoin(frame.power)}
        <span class="step">
            <strong class="name">{cardName(frame.cardId)}</strong>
            {#if coin}<svg class="coin" viewBox="-13 -13 26 26" aria-hidden="true"
                    ><PowerCoin kind={coin} /></svg
                >{/if}
            {#if frame.copied !== undefined}as {cardName(frame.copied)}:{/if}
            {powerDoes(frame.power)}{frame.used > 0 ? ', again if you like' : ''}.
            {#if !session.choosing}
                <!-- Nothing to ask while a choice made plays out. -->
            {:else if session.canTurnOver}
                {@render button('Turn over a card', () => session.turnOver())}
            {:else if session.choices.length === 0}
                Nothing can use it here.
            {:else if session.selectedMinion === undefined && session.minionChoices.length > 0}
                Which pyramid uses it?
            {:else if session.listedChoices.length === 0}
                What does it act on?
            {/if}
        </span>
        {#if session.choosing && (session.listedChoices.length > 0 || session.canSkip)}
            <span class="choices">
                {#each session.listedChoices as choice (choice.key)}
                    {@render button(choice.label, () => session.chooseUse(choice))}
                {/each}
                {#if session.canSkip}
                    {@render button(
                        frame.used > 0 ? 'Done' : 'Skip',
                        () => session.skipPower(),
                        true
                    )}
                {/if}
            </span>
        {/if}
    {/if}
</PromptPanel>
