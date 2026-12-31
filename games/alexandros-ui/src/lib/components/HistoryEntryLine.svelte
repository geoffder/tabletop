<script lang="ts">
    import { CalledGameDescription } from '@tabletop/frontend-components'
    import type { HistoryEntry, HistoryStep } from '$lib/history/historyEntries.js'
    import { countedEmblems, plural } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import EmblemChip from './EmblemChip.svelte'

    // A turn in the past tense. `brief` runs it on in one sentence, as the prompt's place shows
    // it; `named` false leaves off whose it was, as a list of one player's own moves does.
    let {
        entry,
        brief = false,
        named = true
    }: { entry: HistoryEntry; brief?: boolean; named?: boolean } = $props()

    const session = getGameSession()
    const chip = $derived(brief ? 22 : 20)

    function nameOf(playerId: string): string {
        return playerId === session.myPlayer?.id ? 'You' : session.getPlayerName(playerId)
    }
</script>

{#snippet cards(list: Extract<HistoryStep, { kind: 'occupy' }>['cards'])}
    {#each countedEmblems(list) as { emblem, count } (emblem)}{#each { length: count }, index (index)}<EmblemChip
                {emblem}
                height={chip}
            />{/each}{/each}
{/snippet}

{#snippet step(told: HistoryStep)}
    {#if told.kind === 'march'}
        marched with <EmblemChip emblem={told.emblem} height={chip} />{told.fromHand
            ? ' from hand'
            : ''}, {told.walls === 0 ? 'no new walls' : plural(told.walls, 'wall')}
    {:else if told.kind === 'draw'}
        drew {#if told.emblem}<EmblemChip emblem={told.emblem} height={chip} />{:else}a card{/if}
    {:else if told.kind === 'take'}
        took <EmblemChip emblem={told.emblem} height={chip} />
    {:else if told.kind === 'occupy'}
        {#if told.ousted}
            took over <b>{nameOf(told.ousted.playerId)}</b>’s province worth <b>{told.value}</b>
        {:else}
            occupied a province worth <b>{told.value}</b>
        {/if}
        {#if told.guards > 1}with {told.guards} guards{/if}
        {#if !brief && told.cards.length > 0}for {@render cards(told.cards)}{/if}
        {#if !brief && told.ousted && told.ousted.given.length > 0}
            <span class="aside"
                >{nameOf(told.ousted.playerId)} kept {@render cards(told.ousted.given)}</span
            >
        {/if}
    {:else if told.kind === 'levy'}
        levied taxes with <EmblemChip
            emblem={told.emblem}
            height={chip}
        />{#each told.incomes.filter((income) => income.amount > 0) as { playerId, amount } (playerId)}<span
                class="paid">{nameOf(playerId)} <b>+{amount}</b></span
            >{/each}
    {:else if told.kind === 'recall'}
        recalled a guard
    {:else}
        ended the turn early
    {/if}
{/snippet}

{#if entry.kind === 'call'}
    <CalledGameDescription action={entry.action} />
{:else if brief}
    <span class="told"
        >{#if named}<b>{nameOf(entry.playerId)}</b
            >{' '}{/if}{#each entry.steps as told, index (index)}{index > 0
                ? ', '
                : ''}{@render step(told)}{/each}</span
    >
{:else}
    <span class="steps">
        {#if named}<b class="name">{nameOf(entry.playerId)}</b>{/if}
        {#each entry.steps as told, index (index)}
            <span class="step">{@render step(told)}</span>
        {/each}
    </span>
{/if}

<style>
    /* Three lines at most, each as tall as its tiles, so a long turn never moves the map; the
       history tells it whole. */
    .told {
        display: -webkit-box;
        overflow: hidden;
        line-height: 24px;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
        line-clamp: 3;
    }

    @container (max-width: 840px) {
        .told {
            line-height: 20px;
            -webkit-line-clamp: 2;
            line-clamp: 2;
        }
    }

    .told :global(.emblem-chip) {
        margin-block: -2px;
    }

    b {
        font-weight: 700;
        font-variant-numeric: lining-nums;
    }

    .steps {
        display: flex;
        flex-direction: column;
        gap: 1px;
    }

    .step::first-letter {
        text-transform: uppercase;
    }

    .paid {
        margin-left: 0.5em;
        white-space: nowrap;
    }

    .aside {
        display: block;
        opacity: 0.8;
    }

    span :global(.emblem-chip + .emblem-chip) {
        margin-left: 2px;
    }
</style>
