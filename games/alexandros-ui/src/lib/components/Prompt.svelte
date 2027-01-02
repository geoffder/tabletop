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

    function holds(emblem: Emblem): boolean {
        return session.handOf(emblem).length > 0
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

<!-- Cards that may change places with those of the other kind are ringed, as choices are. -->
{#snippet swaps(cards: readonly CardId[], canSwap: boolean, label: (emblem: Emblem) => string)}
    <span class="chips" class:swapping={canSwap}>
        {#each cards as card (card)}
            {#if canSwap}
                <button
                    type="button"
                    aria-label={label(emblemOf(card))}
                    onclick={() => session.swapGiven(card)}
                    ><EmblemChip emblem={emblemOf(card)} height={26} /></button
                >
            {:else}
                <EmblemChip emblem={emblemOf(card)} height={26} />
            {/if}
        {/each}
    </span>
{/snippet}

<div class="prompt" class:ended class:levying={session.levying}>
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
                    Builds no walls
                {:else}
                    <span class="roomy">{'Builds '}</span><b>{plural(plan.built.length, 'wall')}</b
                    >, {wallsAfter}
                    left
                {/if}
                {#if plan.red}
                    <em>Last turn of the game</em>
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
        <span class="line">
            Play this card and everyone scores
            <span class="incomes">
                {#each session.incomes as { playerId, amount } (playerId)}
                    <span class="income" class:mine={playerId === me}
                        ><GuardIcon {playerId} size={22} /><span class="unseen"
                            >{named(playerId)}</span
                        >
                        <b>+{amount}</b></span
                    >
                {/each}
            </span>
        </span>
        <span class="acts">
            <button type="button" class="act" onclick={() => session.levyTaxes()}
                >Levy<span class="wide">{' taxes'}</span></button
            >
        </span>
    {:else if chosen?.mine}
        <span class="line">
            {#if ownGuards.length > 1}
                {ownGuards.length} guards pay nothing
            {:else}
                Pays you <Coin value={chosen.province.value} size={26} /> per levy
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
                    >Recall <GuardIcon playerId={me} {emblem} size={28} /></button
                >
            {/each}
        </span>
    {:else if chosen?.plan}
        {@const { plan: occupation, given, garrison, canSwap } = chosen}
        {@const postEmblem = occupation.guards.map((space) => emblemAt(space))[0]}
        {@const discarded = chips(occupation.cards, false, given)}
        {@const pays = occupation.guards.length > 1 ? 0 : chosen.province.value}
        <span class="line">
            {#if garrison}
                <span class="row">
                    {#if pays === 0}
                        Pays nothing
                    {:else}
                        Pays <Coin value={pays} size={26} /><span class="wide">{' per levy'}</span>
                    {/if}
                </span>
            {/if}
            <span class="row">
                {#if garrison}
                    {occupation.owed > 0 ? 'costs' : 'Costs'}
                {:else}
                    {#if occupation.guards.length > 1}
                        {occupation.guards.length} guards,
                    {:else if postEmblem}
                        Guard on <EmblemChip emblem={postEmblem} height={26} />,
                    {/if}
                    costs
                {/if}
                {#if occupation.cards.length === 0}
                    no cards
                {:else}
                    {@render swaps(discarded, canSwap, (emblem) => `Give the ${emblem} instead`)}
                {/if}
            </span>
            {#if !garrison}
                <span class="row">
                    {#if pays === 0}
                        Pays nothing
                    {:else}
                        Pays <Coin value={pays} size={26} /> per levy
                    {/if}
                </span>
            {/if}
            {#if garrison && occupation.owed > 0}
                <span class="row">
                    <span class="narrow"><GuardIcon playerId={garrison.playerId} size={22} /></span
                    ><span class="who">{session.getPlayerName(garrison.playerId)}</span> keeps
                    {@render swaps(
                        chips(occupation.cards, true, given),
                        canSwap,
                        (emblem) => `Keep the ${emblem} from them`
                    )}
                </span>
            {/if}
        </span>
        <span class="acts">
            {#if chosen.canAddGuard}
                <button
                    type="button"
                    class="act quiet post"
                    aria-label="+ Guard"
                    onclick={() => session.addGuard()}
                    >+<span class="roomy">Guard</span><span class="tight"
                        ><GuardIcon playerId={me} size={20} /></span
                    ></button
                >
            {/if}
            <button type="button" class="act" onclick={() => session.occupy()}
                >{garrison ? 'Take over' : 'Occupy'}</button
            >
        </span>
    {:else if chosen?.lacking}
        {@const { cards, anyOf, noGuard } = chosen.lacking}
        <span class="line">
            Pays <Coin value={chosen.province.value} size={26} /> per levy, but
            {#if noGuard}
                all your guards are posted
            {:else}
                you lack
                {cards.length === 1 && cards[0] && holds(cards[0]) ? 'another' : ''}
                {#if cards.length > 0}{@render emblems(cards)}{/if}
                {#if anyOf}
                    {cards.length > 0 ? 'and' : ''}
                    {anyOf.count === 1 ? 'one' : anyOf.count} of {@render emblems(anyOf.emblems)}
                {/if}
            {/if}
        </span>
    {:else}
        <span class="line">
            <b
                >{plural(session.gameState.actionsLeft, 'action')}<span class="wide">{' left'}</span
                >:</b
            >
            take a card or a province
        </span>
        <span class="acts">
            {#if session.canLevy && me}
                <button type="button" class="act" onclick={() => session.weighTaxes()}
                    >Levy<span class="wide">{' taxes'}</span> <b>+{session.incomeOf(me)}</b></button
                >
            {/if}
            <button type="button" class="act quiet" onclick={() => session.endTurn()}
                >{session.onLastTurn ? 'End game' : 'End turn'}</button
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
        gap: 2px 14px;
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
        display: block;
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

    .line :global(.coin),
    .line :global(.emblem-chip) {
        margin-block: -2px;
    }

    .row + .row::before {
        content: ' ';
    }

    /* What it pays, then what it costs. */
    .row:first-child {
        display: block;
    }

    .row:first-child:has(+ .row + .row) {
        display: inline;
    }

    .row:first-child:has(+ .row + .row)::after {
        content: ',';
    }

    .row + .row + .row {
        display: block;
    }

    /* Smaller by their rings, so those of two lines stay apart. */
    .swapping {
        gap: 6px;
        margin-inline: 3px;
    }

    .swapping button {
        border-radius: 4px;
        box-shadow: 0 0 0 1.5px var(--sx-mark);
        line-height: 0;
    }

    .swapping :global(.emblem-chip) {
        width: 17px;
        height: 19px;
    }

    .narrow,
    .tight {
        display: none;
    }

    .acts {
        display: inline-flex;
        gap: 8px;
    }

    .act {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-height: 38px;
        padding: 3px 18px;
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

    .act.post {
        gap: 4px;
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

    .incomes {
        display: flex;
        flex-wrap: wrap;
        gap: 2px 14px;
        font-variant-numeric: lining-nums;
    }

    /* The player cards say whose each shield is. */
    .unseen {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
    }

    .income {
        display: inline-flex;
        align-items: center;
        gap: 5px;
    }

    /* By the width of the dock, too narrow here to name everybody. */
    @container (max-width: 1060px) {
        .prompt {
            font-size: 17px;
        }

        .levying {
            flex-wrap: nowrap;
        }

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

    /* One row: the words in two short lines, the buttons at its end. */
    @container (max-width: 840px) {
        .prompt {
            flex-wrap: nowrap;
            justify-content: space-between;
            gap: 4px 8px;
            font-size: 16px;
            line-height: 20px;
        }

        .prompt.ended {
            justify-content: center;
        }

        .line :global(.emblem-chip) {
            width: 18px;
            height: 20px;
        }

        .line :global(.coin),
        .line :global(.alexander-icon) {
            width: 22px;
            height: 22px;
            margin-block: -2px;
        }

        small {
            font-size: 13px;
            line-height: 14px;
        }

        .chips {
            gap: 2px;
            margin-block: -3px;
        }

        .line {
            min-width: 0;
        }

        .swapping {
            gap: 5px;
        }

        .swapping :global(.emblem-chip) {
            width: 14px;
            height: 16px;
        }

        .incomes {
            gap: 0 10px;
        }

        .income {
            gap: 4px;
        }

        .line :global(.guard-icon) {
            width: 19px;
            height: 19px;
            margin-block: -1px;
        }

        .acts {
            flex-shrink: 0;
            gap: 6px;
        }

        .act {
            flex-shrink: 0;
            min-height: 38px;
            padding: 3px 12px;
        }

        .act.quiet {
            padding-inline: 10px;
        }

        .act.icon {
            padding: 1px 6px;
        }
    }

    @container (max-width: 350px) {
        .roomy {
            display: none;
        }

        .tight {
            display: inline;
        }

        .prompt {
            gap: 3px 6px;
            font-size: 15px;
            line-height: 18px;
        }

        .act {
            min-height: 36px;
            padding-inline: 9px;
        }

        .act.quiet {
            padding-inline: 8px;
        }
    }

    /* Beside the map, where there is height for the buttons under the words. */
    @container (max-width: 270px) {
        .prompt {
            flex-wrap: wrap;
            justify-content: flex-start;
        }
    }
</style>
