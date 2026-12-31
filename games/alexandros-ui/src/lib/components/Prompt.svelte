<script lang="ts">
    import { type CardId, DARK_WALLS, type Emblem, emblemAt, emblemOf } from '@tabletop/alexandros'
    import { historyEntries } from '$lib/history/historyEntries.js'
    import { plural } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import AlexanderIcon from './AlexanderIcon.svelte'
    import Coin from './Coin.svelte'
    import EmblemChip from './EmblemChip.svelte'
    import GameEndPanel from './GameEndPanel.svelte'
    import GuardIcon from './GuardIcon.svelte'
    import HistoryEntryLine from './HistoryEntryLine.svelte'

    // What to do now and the buttons that do it; the last turn while you wait or look back; the
    // result once the game is over.
    const session = getGameSession()

    const ended = $derived(session.gameState.result !== undefined && !session.isViewingHistory)
    const lastEntry = $derived(historyEntries(session.actions).at(-1))
    const plan = $derived(session.marchPlan)
    const chosen = $derived(session.chosenProvince)
    const me = $derived(session.myPlayer?.id)
    const ownGuards = $derived(chosen?.mine ? (chosen.garrison?.guards ?? []) : [])
    const wallsAfter = $derived(
        plan ? Math.max(0, DARK_WALLS - session.gameState.walls.length - plan.built.length) : 0
    )
    const turnsUpCard = $derived(
        plan !== undefined &&
            session.gameState.isFaceUp(plan.cardId) &&
            session.gameState.drawableCount() > 0
    )
    const waitingFor = $derived(session.gameState.activePlayerIds[0])

    function named(playerId: string): string {
        return playerId === me ? 'You' : session.getPlayerName(playerId)
    }

    function chips(cards: readonly CardId[], kept: boolean, given: readonly CardId[]) {
        return cards.filter((card) => given.includes(card) === kept)
    }
</script>

{#snippet emblems(list: readonly Emblem[])}
    <span class="chips"
        >{#each list as emblem, index (index)}<EmblemChip {emblem} height={26} />{/each}</span
    >
{/snippet}

{#snippet pips()}
    <span class="pips" role="img" aria-label={plural(session.gameState.actionsLeft, 'action left')}>
        {#each { length: 2 }, index (index)}
            <i class:spent={index >= session.gameState.actionsLeft}></i>
        {/each}
    </span>
{/snippet}

<div class="prompt" class:ended>
    {#if ended}
        <GameEndPanel />
    {:else if session.isViewingHistory || !session.acting}
        {#if lastEntry}
            <span class="line"><HistoryEntryLine entry={lastEntry} brief /></span>
        {:else}
            <span class="line">
                {session.isViewingHistory || waitingFor === undefined
                    ? 'Alexander stands at the edge of the empire'
                    : `${session.getPlayerName(waitingFor)} chooses the first march`}
            </span>
        {/if}
    {:else if session.canMarch}
        {#if plan}
            <span class="line">
                {#if plan.built.length === 0}
                    No new walls
                {:else}
                    <b>{plural(plan.built.length, 'wall')}</b>, {wallsAfter} left
                {/if}
                {#if plan.red}
                    <em>This is the last turn</em>
                {/if}
            </span>
            <span class="acts">
                {#if plan.hasOtherWays}
                    <button type="button" class="act quiet" onclick={() => session.goAnotherWay()}
                        >Other way</button
                    >
                {/if}
                <button
                    type="button"
                    class="act"
                    disabled={!session.marchFits || !session.choicesShown}
                    onclick={() => session.march()}
                    >March{#if turnsUpCard}<small>turns up a card</small>{/if}</button
                >
            </span>
        {:else if session.chosenCard !== undefined}
            <span class="line">
                {#if session.cardIsWild}
                    No <EmblemChip emblem={emblemOf(session.chosenCard)} height={24} /> is free, so choose
                    any corner shown
                {:else}
                    Choose where <AlexanderIcon /> Alexander stops
                {/if}
            </span>
        {:else}
            <span class="line"
                >Choose a card, face up or from your hand, for <AlexanderIcon /> Alexander’s march</span
            >
        {/if}
    {:else if session.levying}
        <span class="line incomes">
            {#each session.incomes as { playerId, amount } (playerId)}
                <span class="income" class:mine={playerId === me}
                    ><GuardIcon {playerId} size={22} /><span class="who">{named(playerId)}</span>
                    <b>+{amount}</b></span
                >
            {/each}
        </span>
        <button type="button" class="act" onclick={() => session.levyTaxes()}>Levy taxes</button>
    {:else if chosen?.mine}
        <span class="line">
            {#if ownGuards.length > 1}
                Two guards here, so it pays nothing. Recall
            {:else}
                Yours, worth <Coin value={chosen.province.value} size={26} />. Recall
            {/if}
        </span>
        <span class="acts">
            {#each ownGuards as guard (guard.id)}
                {@const emblem = emblemAt(guard.spaceId)}
                <button
                    type="button"
                    class="act quiet icon"
                    aria-label={`Recall the guard on the ${emblem}`}
                    onclick={() => session.recall(guard.id)}
                    ><GuardIcon playerId={me} {emblem} size={30} /></button
                >
            {/each}
        </span>
    {:else if chosen?.plan}
        {@const { plan: occupation, given, garrison } = chosen}
        <span class="line">
            <Coin value={occupation.guards.length === 1 ? chosen.province.value : 0} size={26} />
            <span class="wide">a levy</span>
            {#if occupation.cards.length > 0}
                for
                {#if garrison && occupation.owed > 0}
                    <span class="chips">
                        {#each chips(occupation.cards, false, given) as card (card)}
                            <button
                                type="button"
                                aria-label={`Give the ${emblemOf(card)} instead`}
                                onclick={() => session.swapGiven(card)}
                                ><EmblemChip emblem={emblemOf(card)} height={26} /></button
                            >
                        {/each}
                    </span>
                    <span class="kept">
                        <span class="narrow"
                            ><GuardIcon playerId={garrison.playerId} size={22} /></span
                        ><span class="who">{session.getPlayerName(garrison.playerId)}</span> keeps
                        <span class="chips">
                            {#each chips(occupation.cards, true, given) as card (card)}
                                <button
                                    type="button"
                                    aria-label={`Keep the ${emblemOf(card)} from them`}
                                    onclick={() => session.swapGiven(card)}
                                    ><EmblemChip emblem={emblemOf(card)} height={26} /></button
                                >
                            {/each}
                        </span>
                    </span>
                {:else}
                    {@render emblems(occupation.cards.map(emblemOf))}
                {/if}
            {/if}
        </span>
        <span class="acts">
            {#if chosen.canAddGuard}
                <button type="button" class="act quiet" onclick={() => session.addGuard()}
                    >+ Guard</button
                >
            {/if}
            <button type="button" class="act" onclick={() => session.occupy()}
                >{garrison ? 'Take over' : 'Occupy'}</button
            >
        </span>
    {:else if chosen?.lacking}
        <span class="line">
            Worth <Coin value={chosen.province.value} size={26} />, but you need
            {#if chosen.lacking.guards > 0}a guard to post{:else}{@render emblems(
                    chosen.lacking.cards
                )}{/if}
        </span>
    {:else}
        <span class="line">
            {@render pips()}
            Take a card or choose a province
        </span>
        <span class="acts">
            {#if session.canLevy && me}
                <button type="button" class="act" onclick={() => session.weighTaxes()}
                    >Levy <b>+{session.incomeOf(me)}</b></button
                >
            {/if}
            <button type="button" class="act quiet" onclick={() => session.endTurn()}
                >End turn</button
            >
        </span>
    {/if}
</div>

<style>
    .prompt {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 6px 14px;
        min-height: var(--sx-prompt-height);
        font-size: 20px;
        font-weight: 500;
        line-height: 1.25;
        text-align: center;
    }

    .line {
        text-wrap: balance;
    }

    b {
        font-weight: 700;
        font-variant-numeric: lining-nums;
    }

    em {
        color: #7a1410;
        font-style: normal;
        font-weight: 700;
    }

    small {
        display: block;
        font-size: 15px;
    }

    .chips {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 3px;
        vertical-align: middle;
    }

    .chips:has(+ .kept) {
        margin-right: 6px;
    }

    .narrow {
        display: none;
    }

    .kept {
        white-space: nowrap;
    }

    .acts {
        display: inline-flex;
        gap: 8px;
    }

    .act {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-height: 40px;
        padding: 4px 18px;
        border-radius: 6px;
        background: var(--sx-ink);
        box-shadow: inset 0 0 0 2px var(--sx-mark);
        color: #d8fbff;
        font-weight: 700;
        white-space: nowrap;
    }

    .act small {
        font-size: 13px;
        font-weight: 500;
        opacity: 0.85;
    }

    .act.quiet {
        padding-inline: 14px;
        background: none;
        box-shadow: inset 0 0 0 2px rgb(29 21 18 / 0.6);
        color: var(--sx-ink);
    }

    .act.icon {
        padding: 3px 8px;
    }

    .act:disabled {
        opacity: 0.5;
    }

    .act:focus-visible,
    .chips button:focus-visible {
        outline: 3px solid var(--sx-ink);
        outline-offset: 2px;
    }

    @media (hover: hover) {
        .act:not(:disabled):hover {
            background: #3b2a21;
        }

        .act.quiet:not(:disabled):hover {
            background: rgb(29 21 18 / 0.12);
        }
    }

    .pips {
        display: inline-flex;
        gap: 4px;
        margin-right: 6px;
        vertical-align: 1px;
    }

    .pips i {
        width: 13px;
        height: 13px;
        border-radius: 50%;
        background: var(--sx-ink);
        box-shadow: inset 0 0 0 2px var(--sx-ink);
    }

    .pips .spent {
        background: none;
        opacity: 0.45;
    }

    .incomes {
        display: flex;
        flex-wrap: wrap;
        gap: 2px 14px;
    }

    .income {
        display: inline-flex;
        align-items: center;
        gap: 5px;
    }

    /* By the width of the dock, too narrow here to name everybody. */
    @container (max-width: 1060px) {
        .wide {
            display: none;
        }

        .narrow {
            display: inline;
        }

        /* The player cards say whose each shield is. */
        .who {
            position: absolute;
            width: 1px;
            height: 1px;
            overflow: hidden;
            clip-path: inset(50%);
        }
    }

    @media (max-width: 639px) {
        .prompt {
            gap: 4px 10px;
            font-size: 17px;
        }

        small {
            font-size: 14px;
        }

        .act {
            min-height: 36px;
            padding: 3px 14px;
        }

        .act.quiet {
            padding-inline: 11px;
        }
    }
</style>
