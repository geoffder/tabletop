<script lang="ts">
    import { TRIAL } from '$lib/board/trial.js'
    import type { Attachment } from 'svelte/attachments'
    import { MediaQuery } from 'svelte/reactivity'
    import {
        DefaultTableLayout,
        DefaultTabs,
        type DefaultTab,
        GameChat,
        GameSession,
        HistoryControls,
        ScalingWrapper
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type { HydratedMinoaGameState, MinoaGameState } from '@tabletop/minoa'
    import History from '$lib/components/History.svelte'
    import PlayersPanel from '$lib/components/PlayersPanel.svelte'
    import Board from '$lib/components/Board.svelte'
    import Header from '$lib/components/Header.svelte'
    import ActionPanel from '$lib/components/ActionPanel.svelte'
    import OverlayToggle from '$lib/components/OverlayToggle.svelte'
    import SideRail from '$lib/components/SideRail.svelte'
    import { drawnOutline, placeToggles } from '$lib/board/toggleLayout.js'
    import { MinoaGameSession } from '$lib/model/session.svelte.js'
    import { getGameSession, setGameSession } from '$lib/model/sessionContext.svelte.js'

    let { gameSession }: { gameSession: GameSession<MinoaGameState, HydratedMinoaGameState> } =
        $props()
    assert(gameSession instanceof MinoaGameSession, 'Minoa needs its own game session')
    setGameSession(gameSession)
    const session = getGameSession()
    // The stone table's history bar and active tab are basalt slabs (app.css).
    const stone = TRIAL.panels !== 'fresco'

    // On a phone held sideways the side column folds to a rail, so the board has the width; a
    // fold or unfold the player makes holds until the phone turns.
    // Only a phone: a short desktop window keeps the desktop layout. The styles below repeat it.
    const sideways = new MediaQuery(
        '(max-height: 520px) and (orientation: landscape) and (pointer: coarse)'
    )
    let foldChoice: { sideways: boolean; folded: boolean } | undefined = $state()
    const sideFolded = $derived(
        foldChoice !== undefined && foldChoice.sideways === sideways.current
            ? foldChoice.folded
            : sideways.current
    )
    function foldSide(folded: boolean) {
        foldChoice = { sideways: sideways.current, folded }
    }

    let sideTab: DefaultTab | undefined = $state()
    function openSideAt(tab: DefaultTab) {
        sideTab = tab
        foldSide(false)
    }

    // The shared wrapper exposes full screen only as its dialog becoming modal.
    let expanded = $state(false)
    const watchExpansion: Attachment<HTMLElement> = (node) => {
        const dialog = node.closest('dialog')
        if (!dialog) return
        const read = () => {
            expanded = dialog.matches(':modal')
        }
        const observer = new MutationObserver(read)
        observer.observe(dialog, { attributes: true, attributeFilter: ['role'] })
        read()
        return () => observer.disconnect()
    }

    // Zoom stops a little past the fitted limit: at 2.6 the board, 581.2 units wide with its
    // labels, is drawn about 4,500 device pixels wide on a 3x phone, short of what crashes iPhones.
    const MAX_ZOOM = 2.6

    // Where the view toggles stand: in a row in the bottom-right corner, or, where they would
    // cover the board or its labels there, two by two or in a column, with room kept for them if
    // they need it. Measured round the surface, which the room kept doesn't change.
    const MAX_FIT = 2.5
    let surfaceSize = $state({ width: 0, height: 0 })
    const measureSurface: Attachment<HTMLElement> = (node) => {
        const surface = node.closest('.scaling-surface')
        if (!surface) return
        const observer = new ResizeObserver(([entry]) => {
            const box = entry.borderBoxSize[0]
            surfaceSize = { width: box.inlineSize, height: box.blockSize }
        })
        observer.observe(surface, { box: 'border-box' })
        return () => observer.disconnect()
    }
    // Full screen pads the surface 8px all round.
    const surfacePad = $derived(expanded ? 8 : 0)
    const togglePlace = $derived.by(() => {
        const view = session.view
        const labels = session.showCoordinates
            ? session.notation.labels.map((label) => label.at)
            : []
        const surface = {
            width: surfaceSize.width - 2 * surfacePad,
            height: surfaceSize.height - 2 * surfacePad,
            centred: expanded
        }
        return placeToggles(surface, view.frame(labels), drawnOutline(view, labels), MAX_FIT)
    })
</script>

<!-- Upright, the turn row runs over the prompt above the board; on a phone held sideways both
     stand to the right of the board with the view toggles under them, so the board takes the
     column's full height. Only on phones: desktops keep them above the board. -->
{#snippet turnControls()}
    {#if !sideways.current}
        <Header />
        <div class="action-card">
            <ActionPanel />
        </div>
    {/if}
{/snippet}

{#snippet toggles()}
    <OverlayToggle
        glyph="A1"
        label="Coordinates"
        hint={session.showCoordinates
            ? 'Hide the coordinates'
            : 'Show the coordinates round the board'}
        pressed={session.showCoordinates}
        onToggle={() => session.toggleCoordinates()}
    />
    <!-- Half a turn round, so the far side's sticks come nearest. -->
    <OverlayToggle
        label="Far side"
        hint={session.turned
            ? 'See the board from your own side again'
            : 'See the board from the far side'}
        pressed={session.turned}
        onToggle={() => session.toggleTurned()}
    >
        <svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true">
            <path d="M -5.5 -1 A 5.5 5.5 0 0 1 4.5 -3.2" class="line"></path>
            <path d="M 2 -5 L 4.8 -3 L 2.2 -0.8" class="line"></path>
            <path d="M 5.5 1 A 5.5 5.5 0 0 1 -4.5 3.2" class="line"></path>
            <path d="M -2 5 L -4.8 3 L -2.2 0.8" class="line"></path>
        </svg>
    </OverlayToggle>
{/snippet}

{#snippet beside()}
    <div class="beside-header">
        <Header />
    </div>
    <div class="action-card">
        <ActionPanel />
    </div>
    <div class="side-toggles flex flex-wrap justify-center gap-1">
        {@render toggles()}
    </div>
{/snippet}

<div class="minoa-table" data-minoa-board={TRIAL.board} data-minoa-panels={TRIAL.panels}>
    <DefaultTableLayout bind:sideFolded={() => sideFolded, foldSide}>
        {#snippet mobileControlsContent()}
            {#if stone}
                <HistoryControls
                    enabledColor="text-(--minoa-bar-ink)"
                    disabledColor="text-(--minoa-bar-faint)"
                    borderClass=""
                    bgClass="minoa-bar"
                />
            {:else}
                <HistoryControls
                    enabledColor="text-(--minoa-ink)"
                    disabledColor="text-(--minoa-ink-faint)"
                    borderClass="border-(--minoa-panel-edge) border-b-2"
                    bgClass="bg-(--minoa-panel)"
                />
            {/if}
        {/snippet}
        {#snippet foldedSideContent()}
            <SideRail onopen={openSideAt} />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                {#if stone}
                    <HistoryControls
                        enabledColor="text-(--minoa-bar-ink)"
                        disabledColor="text-(--minoa-bar-faint)"
                        borderClass=""
                        bgClass="minoa-bar rounded-lg"
                    />
                {:else}
                    <HistoryControls
                        enabledColor="text-(--minoa-ink)"
                        disabledColor="text-(--minoa-ink-faint)"
                        borderClass="rounded-lg border-2 border-(--minoa-panel-edge)"
                        bgClass="rounded-lg bg-(--minoa-panel) shadow-sm"
                    />
                {/if}
            </div>
            <DefaultTabs
                bind:selectedTab={sideTab}
                activeTabClass={stone
                    ? 'py-1 px-3 rounded-lg minoa-tab'
                    : 'py-1 px-3 bg-(--minoa-panel) border-2 border-transparent rounded-lg text-(--minoa-ink) shadow-sm'}
                inactiveTabClass="text-(--minoa-table-ink) py-1 px-3 rounded-lg border-2 border-transparent hover:border-(--minoa-panel-edge)"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-(--minoa-card-quiet)"
                        messageTextColor="text-(--minoa-ink)"
                        composerTextColor="text-(--minoa-ink)"
                        messageHoverColor="hover:bg-(--minoa-panel-hover)"
                        bgColor={stone ? 'minoa-basin' : 'bg-(--minoa-panel)'}
                        inputBgColor="bg-(--minoa-panel)"
                        inputBorderColor="border-(--minoa-panel-edge)"
                        borderColor="border-(--minoa-panel-edge)"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            <div class="shrink-0">
                {@render turnControls()}
            </div>
            <div
                class={[
                    'board-side grow-0 overflow-hidden pt-2',
                    !sideways.current && 'toggle-room'
                ]}
                style:--room-right="{surfacePad + togglePlace.padRight}px"
                style:--room-bottom="{surfacePad + togglePlace.padBottom}px"
            >
                <ScalingWrapper
                    justify={sideways.current ? 'right' : 'center'}
                    controls="bottom-left"
                    maxScale={MAX_ZOOM}
                    maxFitScale={MAX_FIT}
                    renderAtViewScale
                    expandable
                >
                    <Board />
                    {#snippet overlay()}
                        {#if sideways.current}
                            <!-- In the room kept clear to the right of the board; the overlay
                                 shows in full screen too. -->
                            <div class="beside pointer-events-auto absolute top-0 bottom-0 z-10">
                                {@render beside()}
                            </div>
                        {:else}
                            <!-- In the bottom-right corner, clear of the zoom controls, reaching
                                 down or right into the room kept for them. -->
                            <div
                                {@attach measureSurface}
                                class="pointer-events-auto absolute z-10 grid gap-1.5"
                                style:right="{12 - togglePlace.padRight}px"
                                style:bottom="{8 - togglePlace.padBottom}px"
                                style:grid-template-columns="repeat({togglePlace.columns}, auto)"
                            >
                                {@render toggles()}
                            </div>
                        {/if}
                    {/snippet}
                    {#snippet toolbar()}
                        <!-- Full screen is a modal dialog, so the turn controls must come inside it. -->
                        <div {@attach watchExpansion}>
                            {#if expanded}
                                <!-- The dialog paints its own dim backdrop, so full screen redraws the table behind the board. -->
                                <div class="fullscreen-backdrop" aria-hidden="true"></div>
                                <div class="fullscreen-controls">
                                    {@render turnControls()}
                                </div>
                            {/if}
                        </div>
                    {/snippet}
                </ScalingWrapper>
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .minoa-table {
        background: radial-gradient(
            ellipse at 50% 35%,
            var(--minoa-table) 0%,
            var(--minoa-table-deep) 100%
        );
        background-attachment: fixed;
        color: var(--minoa-ink);
        /* Workaround: iOS holds each tap outside the board (the board's wrapper turns touch
           handling off) to see whether a second makes a double-tap zoom, so the claim strip,
           buttons and cards answered late. Pinch zoom still works. */
        touch-action: manipulation;
    }

    .board-side {
        flex: 1;
        min-height: 40dvh;
    }

    /* The room kept below or to the right of the board for the toggles and the zoom controls.
       The wrapper sets the surface's padding inline, so this must override it. */
    .toggle-room :global(.scaling-surface) {
        padding-right: var(--room-right) !important;
        padding-bottom: var(--room-bottom) !important;
    }

    /* On a phone held sideways the board's surface keeps room at its right for the turn row, the
       prompt and the toggles, drawn there from the overlay, compact, and scrolling if a very short
       screen can't hold them. The board stands beside them, leaving the zoom controls room at the
       bottom left. The wrapper sets the surface's padding inline, so this must override it. */
    .beside {
        --beside-width: min(250px, 36vw);
        right: calc(-1 * (var(--beside-width) + 8px));
        width: var(--beside-width);
        display: flex;
        flex-direction: column;
        gap: 6px;
        overflow-y: auto;
    }

    .beside-header :global(> div) {
        height: 32px;
        padding-inline: 4px;
    }

    .beside-header :global(.header-grid) {
        font-size: 14px;
        white-space: nowrap;
    }

    .beside .action-card {
        margin: 0;
    }

    .beside :global(.panel.panel) {
        min-height: 0;
        padding-inline: 8px;
        font-size: 16px;
    }

    @media (max-height: 520px) and (orientation: landscape) and (pointer: coarse) {
        .board-side {
            min-height: 0;
            padding-top: 0;
        }

        .minoa-table :global(.scaling-surface) {
            padding-right: calc(min(250px, 36vw) + 16px) !important;
        }
    }

    .action-card {
        margin: 0 8px;
    }

    /* The full-screen dialog blurs the page behind it, which the backdrop below covers; the blur
       would only repaint the whole screen on every frame a stick moves. */
    .board-side :global(dialog) {
        backdrop-filter: none !important;
    }

    .fullscreen-backdrop {
        background: var(--minoa-table-deep);
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
    }

    .fullscreen-controls {
        padding-bottom: 8px;
    }
</style>
