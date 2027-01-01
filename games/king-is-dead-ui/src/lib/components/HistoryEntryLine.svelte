<script lang="ts">
    import { CalledGameDescription } from '@tabletop/frontend-components'
    import { FACTIONS, type Place, SUPPLY, UNSTABLE } from '@tabletop/king-is-dead'
    import type { HistoryEntry, PlayTold } from '$lib/history/historyEntries.js'
    import { CARD_NAMES, FACTION_PEOPLES, REGION_NAMES } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Followers from './Followers.svelte'

    // What happened, in the past tense. `brief` runs it on in one line, beside a picture of the card
    // played; `named` false leaves off whose it was, as a list of one player's own moves does.
    let {
        entry,
        brief = false,
        named = true
    }: { entry: HistoryEntry; brief?: boolean; named?: boolean } = $props()

    const session = getGameSession()

    function nameOf(playerId: string): string {
        return playerId === session.myPlayer?.id ? 'You' : session.getPlayerName(playerId)
    }

    function youFirst(a: string, b: string): number {
        return Number(b === 'You') - Number(a === 'You')
    }

    function placeName(place: Place): string {
        return place === SUPPLY ? 'the supply' : REGION_NAMES[place]
    }

    function listed(names: readonly string[]): string {
        const last = names.at(-1) ?? ''
        return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${last}` : last
    }
</script>

{#snippet passages(play: PlayTold)}
    {#each play.passages as { factions, from, to }, index (index)}
        {#if index > 0}{', '}{/if}<Followers {factions} />{' '}{#if from !== SUPPLY}{placeName(
                from
            )}{' '}{/if}<span class="to">→</span>{' '}{placeName(to)}{/each}
{/snippet}

{#snippet played(play: PlayTold)}
    played <b>{CARD_NAMES[play.card]}</b>{#if play.copied}{' '}to copy {nameOf(
            play.copied.playerId
        ) === 'You'
            ? 'your'
            : `${nameOf(play.copied.playerId)}’s`}
        {CARD_NAMES[play.copied.card]}{/if}
{/snippet}

{#snippet did(play: PlayTold)}
    {#if play.negotiation}
        {@const { one, other, fixed } = play.negotiation}
        swapped {REGION_NAMES[one]} and {REGION_NAMES[other]}, fixing {REGION_NAMES[fixed]}
    {:else if play.passages.length > 0}
        {@render passages(play)}
    {:else}
        to no effect
    {/if}
{/snippet}

{#if entry.kind === 'call'}
    <CalledGameDescription action={entry.action} />
{:else if entry.kind === 'passes'}
    <span
        >{#if named}<b>{listed(entry.playerIds.map(nameOf).toSorted(youFirst))}</b
            >{' '}{/if}passed</span
    >
{:else if entry.kind === 'struggle'}
    <span>
        <b>{REGION_NAMES[entry.region]}</b>
        {entry.outcome === UNSTABLE
            ? 'fell into unrest'
            : `went to the ${FACTION_PEOPLES[entry.outcome]}`}{#if FACTIONS.some((faction) => entry.counts[faction] > 0)}{' '}<span
                class="counts"
                >{#each FACTIONS.filter((faction) => entry.counts[faction] > 0) as faction (faction)}<span
                        ><Followers factions={[faction]} />&#8202;{entry.counts[faction]}</span
                    >{/each}</span
            >{/if}
    </span>
{:else if brief}
    <span
        >{#if named}<b>{nameOf(entry.playerId)}</b>{entry.play
                ? ': '
                : ' '}{/if}{#if entry.play}{#if entry.play.copied}{CARD_NAMES[
                    entry.play.copied.card
                ]},{' '}{/if}{@render did(entry.play)}{/if}{#if entry.summon}{entry.play
                ? ', took '
                : 'took '}<Followers factions={[entry.summon.faction]} /> from {REGION_NAMES[
                entry.summon.region
            ]}{/if}</span
    >
{:else}
    <span class="steps">
        {#if entry.play}
            <span>
                {#if named}<b>{nameOf(entry.playerId)}</b>{/if}
                {@render played(entry.play)}
            </span>
            <span class="detail">{@render did(entry.play)}</span>
        {/if}
        {#if entry.summon}
            <span class="detail">
                {entry.play ? 'Summoned' : 'summoned'}
                <Followers factions={[entry.summon.faction]} /> from {REGION_NAMES[
                    entry.summon.region
                ]}
            </span>
        {/if}
    </span>
{/if}

<style>
    b {
        font-weight: 700;
    }

    .steps {
        display: flex;
        flex-direction: column;
    }

    .to {
        opacity: 0.75;
    }

    .counts {
        display: inline-flex;
        gap: 7px;
        white-space: nowrap;
        font-variant-numeric: lining-nums;
    }
</style>
