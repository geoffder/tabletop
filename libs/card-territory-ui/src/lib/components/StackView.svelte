<script lang="ts">
    import { cardRules } from '../board/cardRules.js'
    import { getTableSession } from '../model/tableContext.svelte.js'
    import HandCard from './HandCard.svelte'

    // The cards of one space laid out to look through, the top one first, over the table beside the
    // mark that opened them; a tap anywhere else puts them away.
    const session = getTableSession()
    const opened = $derived(session.lookedThrough)
    const cards = $derived(
        opened ? session.stackAt(session.gameState, opened.space).toReversed() : []
    )
    let width = $state(0)
    let height = $state(0)
    const MARGIN = 8
    // Above the mark, or below it near the top of the screen, and wholly on the screen.
    const place = $derived.by(() => {
        if (!opened) return { left: 0, top: 0 }
        const { from } = opened
        const left = from.left + from.width / 2 - width / 2
        const above = from.top - height - MARGIN
        return {
            left: Math.max(MARGIN, Math.min(window.innerWidth - width - MARGIN, left)),
            top: Math.max(
                MARGIN,
                above >= MARGIN
                    ? above
                    : Math.min(window.innerHeight - height - MARGIN, from.bottom + MARGIN)
            )
        }
    })
    let panel: HTMLElement | undefined = $state()
    // By what pressed last: WebKit says the click after a touch is a mouse's.
    let touching = false
    function pressed(event: PointerEvent) {
        touching = event.pointerType !== 'mouse'
        tapAway(event)
    }
    function tapAway(event: PointerEvent) {
        const target = event.target
        if (!opened || !(target instanceof Element)) return
        if (panel?.contains(target) || target.closest('.stack-mark')) return
        session.closeStack()
    }
    // Where there is no hover, a tap lifts a card to see it whole.
    let lifted: number | undefined = $state()
    function tapCard(cardId: number) {
        if (!touching) return
        lifted = lifted === cardId ? undefined : cardId
    }
</script>

<svelte:window
    onpointerdowncapture={pressed}
    onkeydown={(event) => {
        if (event.key === 'Escape') session.closeStack()
    }}
/>

<!-- A small pile of cards, the one at this end of it picked out. -->
{#snippet pile(end: 'top' | 'bottom')}
    <svg class="pile" viewBox="0 0 20 16" aria-hidden="true">
        {#each [10.5, 7.5, 4.5] as y, index (y)}
            <path
                class:picked={index === (end === 'top' ? 2 : 0)}
                d="M10 {y - 4}L19 {y}L10 {y + 4}L1 {y}Z"
            ></path>
        {/each}
    </svg>
{/snippet}

{#if opened && cards.length > 0}
    <div
        class="stack-view"
        role="dialog"
        aria-label="Cards on this space, the top one first"
        bind:this={panel}
        bind:offsetWidth={width}
        bind:offsetHeight={height}
        style:left="{place.left}px"
        style:top="{place.top}px"
        style:visibility={width > 0 ? undefined : 'hidden'}
    >
        {#if cards.length > 1}
            <!-- Which way the pile runs, whatever room there is and however far it is scrolled. -->
            <div class="order">
                {@render pile('top')}
                <span>Top</span>
                <svg class="run" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M0 0.8L100 3.4V4.6L0 7.2Z"></path>
                </svg>
                <svg class="head" viewBox="0 0 7 8" aria-hidden="true">
                    <path d="M0 0.4L7 4L0 7.6Z"></path>
                </svg>
                <span>Bottom</span>
                {@render pile('bottom')}
            </div>
        {:else}
            <div class="title">Your face-down card</div>
        {/if}
        <div class="cards">
            {#each cards as { cardId, face } (cardId)}
                <div class="card">
                    <div role="presentation" onclick={() => tapCard(cardId)}>
                        <HandCard
                            cardId={face ?? cardId}
                            plain={session.plainFaces}
                            pipNames={session.pipNames}
                            indices={session.cornerNumbers}
                            place="board"
                            lifted={lifted === cardId}
                        />
                    </div>
                    {#if face !== undefined}
                        <span class="note">Face down: only you see it</span>
                    {:else if cardRules.faceDown(cardId)}
                        <span class="note">Face down</span>
                    {/if}
                </div>
            {/each}
        </div>
    </div>
{/if}

<style>
    .stack-view {
        --ct-card-width: 92px;
        --ct-lift-rise: -4%;
        --ct-lift-scale: 1.06;
        position: fixed;
        z-index: 55;
        max-width: calc(100vw - 16px);
        box-sizing: border-box;
        padding: 9px 12px 10px;
        border-radius: 10px;
        background: var(--ct-panel);
        box-shadow:
            inset 0 0 0 1px var(--ct-panel-edge),
            0 8px 22px rgb(0 0 0 / 0.5);
        color: var(--ct-ink);
    }

    .title {
        font-size: 12px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--ct-ink-quiet);
    }

    .cards {
        display: flex;
        justify-content: safe center;
        gap: 10px;
        overflow-x: auto;
        padding: 9px 2px 0;
    }

    .card {
        flex: none;
        width: var(--ct-card-width);
        display: flex;
        flex-direction: column;
        gap: 5px;
    }

    .order {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--ct-ink-quiet);
    }

    /* The line between the two takes whatever room is left, thinning towards the bottom. */
    .run {
        flex: 1 1 12px;
        min-width: 12px;
        height: 8px;
        margin-right: -7px;
    }

    .head {
        flex: none;
        width: 7px;
        height: 8px;
    }

    .run path,
    .head path {
        fill: var(--ct-ink-quiet);
        opacity: 0.7;
    }

    .pile {
        flex: none;
        width: 20px;
        height: 16px;
    }

    .pile path {
        fill: var(--ct-panel);
        stroke: var(--ct-ink-quiet);
        stroke-width: 1;
        stroke-linejoin: round;
    }

    .pile .picked {
        fill: var(--ct-gold);
        stroke: var(--ct-gold);
    }

    .note {
        font-size: 11px;
        line-height: 1.2;
        text-align: center;
        color: var(--ct-ink-quiet);
    }
</style>
