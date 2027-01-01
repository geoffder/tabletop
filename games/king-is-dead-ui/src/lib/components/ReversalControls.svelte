<script lang="ts">
    import { onDestroy } from 'svelte'
    import type { GameAction } from '@tabletop/common'
    import {
        createReplayListTrigger,
        createUndoListTrigger,
        ReplayList,
        RestartTurnConfirm,
        UndoList
    } from '@tabletop/frontend-components'
    import { historyEntries } from '$lib/history/historyEntries.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import HistoryEntryLine from './HistoryEntryLine.svelte'

    // Restart turn, Undo and Redo, which becomes Replay once another move has been made instead.
    // Holding Undo or Redo lists the moves it could take, in the history's words. Undo and Redo
    // keep their place while either can be used, so a press too many never meets the other.
    const session = getGameSession()

    const canUndo = $derived(session.hasLocalSelection || session.undoableAction !== undefined)
    const replayPlan = $derived(session.replayPlan)
    const usable = $derived(
        canUndo || session.redoableAction !== undefined || replayPlan !== undefined
    )
    const plan = $derived(replayPlan ?? session.redoPlan)
    const blocked = $derived(session.busy || session.isViewingHistory)
    const listed = $derived(!blocked && plan !== undefined && plan.runnableCount > 0)
    const restart = $derived(session.turnRestart)

    const id = $props.id()
    const undoListId = `${id}-undo`
    const redoListId = `${id}-redo`
    const restartId = `${id}-restart`
    let undoButton: HTMLButtonElement | undefined = $state()
    let redoButton: HTMLButtonElement | undefined = $state()
    let restartButton: HTMLButtonElement | undefined = $state()
    const undoList = createUndoListTrigger(
        () => session,
        () => blocked
    )
    const redoList = createReplayListTrigger(
        () => session,
        () => blocked
    )
    onDestroy(() => {
        undoList.destroy()
        redoList.destroy()
    })
</script>

{#snippet told(action: GameAction, named: boolean)}
    {#each historyEntries([action]) as entry (entry.id)}
        <HistoryEntryLine {entry} {named} />
    {/each}
{/snippet}

<!-- On the page all game for whoever plays, unseen until there is something to undo: an iPhone
     restyles the whole page as a button that listens for touches comes or goes
     (docs/phone-rendering.md). -->
{#if session.myPlayer}
    <div class="reversals" class:usable>
        {#if restart}
            <button
                bind:this={restartButton}
                type="button"
                class="restart"
                popovertarget={restartId}
                aria-label="Restart turn"
                title="Restart turn"
                disabled={session.busy}
            >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M4.2 10a5.8 5.8 0 1 0 1.9-4.3"></path>
                    <path d="M3 2.6v3.6h3.6"></path>
                </svg>
            </button>
            <RestartTurnConfirm
                id={restartId}
                anchor={restartButton}
                question="Restart your turn?"
                detail="It takes back the card you played and the follower you summoned. Redo brings them back one at a time."
                disabled={session.busy}
                onconfirm={() => session.restartTurn()}
            />
        {/if}
        <button
            bind:this={undoButton}
            type="button"
            aria-haspopup={undoList.offered ? 'dialog' : undefined}
            aria-expanded={undoList.offered ? undoList.shown : undefined}
            aria-controls={undoList.shown ? undoListId : undefined}
            {...undoList.handlers}
            disabled={!canUndo}>Undo</button
        >
        {#if undoList.shown}
            <UndoList
                targets={session.undoableTargets}
                id={undoListId}
                anchor={undoButton}
                width={330}
                step={told}
                onclose={() => undoList.close()}
            />
        {/if}
        <button
            bind:this={redoButton}
            type="button"
            aria-haspopup={listed ? 'dialog' : undefined}
            aria-expanded={listed ? session.replayListShown : undefined}
            aria-controls={session.replayListShown ? redoListId : undefined}
            {...redoList.handlers}
            disabled={replayPlan === undefined
                ? blocked || session.redoableAction === undefined
                : !listed}>{replayPlan === undefined ? 'Redo' : 'Replay'}</button
        >
        {#if plan !== undefined && session.replayListShown}
            <ReplayList
                {plan}
                list={replayPlan === undefined ? 'redo' : 'replay'}
                id={redoListId}
                anchor={redoButton}
                width={330}
                onclose={() => (session.replayListShown = false)}
            >
                {#snippet step(replayStep, named)}
                    {@render told(replayStep.describedAction, named)}
                {/snippet}
            </ReplayList>
        {/if}
    </div>
{/if}

<style>
    .reversals {
        display: flex;
        align-items: center;
        gap: 2px;
        font-family: var(--kd-face);
        font-size: 18px;
        color: var(--kd-pale);
        /* The lists are written on vellum. */
        --header-popover-surface: var(--kd-paper);
        --header-popover-text: var(--kd-ink);
        --header-popover-dim: var(--kd-ink-quiet);
        --header-popover-accent: #8c2f22;
    }

    .reversals:not(.usable) {
        visibility: hidden;
    }

    button {
        display: flex;
        align-items: center;
        font-weight: 600;
        letter-spacing: 0.02em;
        border-radius: 0.5rem;
        padding: 0.25rem 0.5rem;
        white-space: nowrap;
        -webkit-touch-callout: none;
        user-select: none;
    }

    /* Dimmed only once it has been off for longer than an Undo is shown, so Redo does not blink
       between presses. */
    button:disabled {
        opacity: 0.4;
        transition: opacity 0.12s 0.25s;
    }

    .restart svg {
        width: 1.1em;
        height: 1.1em;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    @media (hover: hover) {
        button:not(:disabled):hover {
            background: rgb(240 207 120 / 0.24);
        }
    }

    @media (max-width: 639px) {
        .reversals {
            font-size: 16px;
        }

        button {
            padding: 0.125rem 0.375rem;
        }
    }
</style>
