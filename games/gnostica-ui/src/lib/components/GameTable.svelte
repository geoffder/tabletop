<script lang="ts">
    import { untrack } from 'svelte'
    import type { Attachment } from 'svelte/attachments'
    import {
        DefaultTableLayout,
        DefaultTabs,
        GameChat,
        GameSession,
        HistoryControls,
        ScalingWrapper
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type { GnosticaProjectedState, HydratedGnosticaGameState } from '@tabletop/gnostica'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import Board from './Board.svelte'
    import Header from './Header.svelte'
    import ActionPanel from './ActionPanel.svelte'
    import Hand from './Hand.svelte'
    import OverlayToggle from './OverlayToggle.svelte'
    import StarWheel from './StarWheel.svelte'
    import { GnosticaGameSession } from '$lib/model/session.svelte.js'
    import { getGameSession, setGameSession } from '$lib/model/sessionContext.svelte.js'
    import { fetchAllLooks } from '$lib/board/lookImages.js'
    import { asPyramidColor } from '$lib/board/placement.js'

    let {
        gameSession
    }: { gameSession: GameSession<GnosticaProjectedState, HydratedGnosticaGameState> } = $props()
    const mounted = untrack(() => gameSession)
    assert(mounted instanceof GnosticaGameSession, 'Gnostica needs its own game session')
    setGameSession(mounted)
    const session = getGameSession()
    // Every look of the colours at the table ahead of need, once the table is drawn, so those on
    // show are asked for first.
    const preload: Attachment = () =>
        untrack(() => {
            const colors = session.gameState.factions.map((faction) =>
                asPyramidColor(faction.color)
            )
            fetchAllLooks(session.view, new Set(colors))
        })

    // A tap anywhere on the board's area that is not on something to tap, on the board or the
    // wasteland round it or the table beyond, lets go of what is chosen. A drag to pan the board
    // is no tap: the scaling wrapper swallows the click that ends it.
    function tapOff(event: MouseEvent) {
        if (
            event.target instanceof Element &&
            event.target.closest('button, a, input, [role="button"]:not([aria-disabled="true"])')
        ) {
            return
        }
        session.letGo()
    }
</script>

<div class="gn-table">
    <DefaultTableLayout phoneColumns={{ sidePeekVw: 3 }}>
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-(--gn-ink)"
                disabledColor="text-(--gn-control-off)"
                borderClass="border-b border-(--gn-panel-edge)"
                bgClass="bg-(--gn-panel) shadow-(--gn-panel-shadow)"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-(--gn-ink)"
                    disabledColor="text-(--gn-control-off)"
                    borderClass="rounded-lg border border-(--gn-panel-edge)"
                    bgClass="rounded-lg bg-(--gn-panel) shadow-(--gn-panel-shadow)"
                />
            </div>
            <DefaultTabs
                activeTabClass="py-1 px-3 max-sm:[&_svg]:hidden bg-(--gn-panel) shadow-(--gn-panel-shadow) ring-1 ring-(--gn-panel-edge) border-2 border-transparent rounded-lg text-(--gn-ink)"
                inactiveTabClass="text-(--gn-table-ink) py-1 px-3 max-sm:[&_svg]:hidden rounded-lg border-2 border-transparent hover:border-[rgb(214_181_104/0.25)]"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-(--gn-ink-quiet)"
                        messageTextColor="text-(--gn-ink)"
                        composerTextColor="text-(--gn-ink)"
                        messageHoverColor="hover:bg-(--gn-panel-hover)"
                        bgColor="bg-(--gn-panel) shadow-(--gn-panel-shadow)"
                        inputBgColor="bg-(--gn-panel-inset)"
                        inputBorderColor="border-(--gn-panel-rule)"
                        borderColor="border-(--gn-panel-edge)"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            <div class="shrink-0">
                <Header />
                <ActionPanel />
            </div>
            <div
                class="grow-0 overflow-hidden pt-1"
                style="flex:1; min-height: 34dvh;"
                role="presentation"
                onclick={tapOff}
                {@attach preload}
            >
                <ScalingWrapper
                    justify="center"
                    controls="bottom-right"
                    maxScale={3}
                    maxFitScale={1.6}
                    renderAtViewScale
                    expandable
                >
                    <Board />
                    {#snippet overlay()}
                        {#if session.gameState.starWheel}
                            <div class="wheel pointer-events-auto absolute top-1 left-1 z-10">
                                <StarWheel interactive={session.canMoveZodiac} size={112} />
                            </div>
                        {/if}
                        <div
                            class="board-toggles pointer-events-auto absolute right-0 bottom-11 z-10"
                        >
                            <OverlayToggle
                                label="Top-down view"
                                pressed={session.flatBoard}
                                onToggle={() => session.toggleFlatBoard()}
                            >
                                <svg
                                    viewBox="0 0 16 16"
                                    width="16"
                                    height="16"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.4"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <path d="M2 2 H14 V14 H2 Z M2 2 L14 14 M14 2 L2 14"></path>
                                </svg>
                            </OverlayToggle>
                            <OverlayToggle
                                label="Square tiles"
                                pressed={session.squareCards}
                                onToggle={() => session.toggleSquareCards()}
                            >
                                <svg
                                    viewBox="0 0 16 16"
                                    width="16"
                                    height="16"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.4"
                                    aria-hidden="true"
                                >
                                    <rect x="2" y="2" width="5" height="5"></rect>
                                    <rect x="9" y="2" width="5" height="5"></rect>
                                    <rect x="2" y="9" width="5" height="5"></rect>
                                    <rect x="9" y="9" width="5" height="5"></rect>
                                </svg>
                            </OverlayToggle>
                            <OverlayToggle
                                label="Turn board"
                                pressed={session.turnedBoard}
                                onToggle={() => session.toggleTurnedBoard()}
                            >
                                <svg
                                    viewBox="0 0 16 16"
                                    width="16"
                                    height="16"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.4"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <path d="M3 9 A5.5 5.5 0 1 0 8 3.5 H5"></path>
                                    <path d="M7 1.5 L5 3.5 L7 5.5"></path>
                                </svg>
                            </OverlayToggle>
                            <OverlayToggle
                                label="Plain faces"
                                pressed={session.plainFaces}
                                onToggle={() => session.togglePlainFaces()}
                            >
                                <svg
                                    viewBox="0 0 16 16"
                                    width="16"
                                    height="16"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.4"
                                    aria-hidden="true"
                                >
                                    <rect x="3.5" y="1.5" width="9" height="13" rx="1.5"></rect>
                                    <circle cx="8" cy="8" r="2.4"></circle>
                                </svg>
                            </OverlayToggle>
                        </div>
                    {/snippet}
                </ScalingWrapper>
            </div>
            <div class="shrink-0">
                <Hand />
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .gn-table {
        height: 100%;
        touch-action: manipulation;
        background:
            radial-gradient(ellipse at 50% 40%, var(--gn-table-glow), transparent 70%),
            var(--gn-table);
    }

    .board-toggles {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;
    }

    .wheel {
        padding: 4px;
        border-radius: 999px;
        background: rgb(28 20 48 / 0.7);
    }

    @media (max-width: 639px) {
        .wheel :global(svg) {
            width: 84px;
            height: 84px;
        }
    }
</style>
