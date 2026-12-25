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
    function tapAway(event: PointerEvent) {
        const target = event.target
        if (!opened || !(target instanceof Element)) return
        if (panel?.contains(target) || target.closest('.stack-mark')) return
        session.closeStack()
    }
    // Where there is no hover, a tap lifts a card to see it whole.
    let lifted: number | undefined = $state()
    function tapCard(event: MouseEvent, cardId: number) {
        if (event instanceof PointerEvent && event.pointerType === 'mouse') return
        lifted = lifted === cardId ? undefined : cardId
    }
</script>

<svelte:window
    onpointerdowncapture={tapAway}
    onkeydown={(event) => {
        if (event.key === 'Escape') session.closeStack()
    }}
/>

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
        <div class="title">
            {cards.length > 1 ? `Stack · ${cards.length}` : 'Your face-down card'}
        </div>
        <div class="cards">
            {#each cards as { cardId, face }, index (cardId)}
                <div class="card">
                    <div role="presentation" onclick={(event) => tapCard(event, cardId)}>
                        <HandCard
                            cardId={face ?? cardId}
                            plain={session.plainFaces}
                            pipNames={session.pipNames}
                            indices={session.cornerNumbers}
                            place="board"
                            lifted={lifted === cardId}
                        />
                    </div>
                    <span class="note" class:top={index === 0 && cards.length > 1}
                        >{#if face !== undefined}Face down: only you see it{:else if cardRules.faceDown(cardId)}Face
                            down{:else if index === 0}On top{/if}</span
                    >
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

    .note {
        min-height: 1.2em;
        font-size: 11px;
        line-height: 1.2;
        text-align: center;
        color: var(--ct-ink-quiet);
    }

    .note.top {
        color: var(--ct-ink);
    }
</style>
