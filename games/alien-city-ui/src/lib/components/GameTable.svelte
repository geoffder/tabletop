<script lang="ts">
    import { untrack } from 'svelte'
    import { devicePixelRatio } from 'svelte/reactivity/window'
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
    import type { AlienCityGameState, HydratedAlienCityGameState } from '@tabletop/alien-city'
    import History from '$lib/components/History.svelte'
    import PlayersPanel from '$lib/components/PlayersPanel.svelte'
    import Board from '$lib/components/Board.svelte'
    import Header from '$lib/components/Header.svelte'
    import ActionCard from '$lib/components/ActionCard.svelte'
    import ViewMenu from '$lib/components/ViewMenu.svelte'
    import SideRail from '$lib/components/SideRail.svelte'
    import PlayerStrip from '$lib/components/PlayerStrip.svelte'
    import { AlienCityGameSession } from '$lib/model/session.svelte.js'
    import { getGameSession, setGameSession } from '$lib/model/sessionContext.svelte.js'
    import { zoomLimits } from '$lib/board/zoom.js'
    import { boardView } from '$lib/board/view.js'
    import { CustomFont } from '@tabletop/frontend-components'
    import ExoFont from '$lib/fonts/Exo2.woff2'

    let {
        gameSession
    }: { gameSession: GameSession<AlienCityGameState, HydratedAlienCityGameState> } = $props()
    // The table keeps the session it is mounted with: another game mounts another table.
    const mounted = untrack(() => gameSession)
    assert(mounted instanceof AlienCityGameSession, 'Alien City needs its own game session')
    setGameSession(mounted)
    const session = getGameSession()

    // Zoomed in, the board is drawn whole at its size on screen, so the screen's pixel ratio sets
    // how far it may go.
    const zoom = $derived(zoomLimits(devicePixelRatio.current ?? 1))

    // On a phone held sideways the side column folds to a rail, so the board has the width; a
    // fold or unfold the player makes holds until the phone turns.
    // Only a phone: a short desktop window keeps the desktop layout. The styles below repeat it.
    const sideways = new MediaQuery(
        '(max-height: 520px) and (orientation: landscape) and (pointer: coarse)'
    )
    // A wide window lays the turn row and the prompt beside the board too, so the board takes the
    // column's full height and they stand together, not spread across the width above it.
    const wide = new MediaQuery('(min-width: 1180px) and (min-aspect-ratio: 5/4)')
    const besideBoard = $derived(sideways.current || wide.current)
    // An upright window wider than a phone has the board fill its width with room to spare under
    // it: the board's room ends at its foot, so the zoom buttons and the view menu lie just under
    // it, not at the foot of the page.
    const upright = new MediaQuery('(min-width: 640px) and (orientation: portrait)')
    const roomToBoard = $derived(upright.current && !besideBoard)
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

    // Upright on a phone, the players' chips over the turn row page to their scoresheets.
    const phone = new MediaQuery('(max-width: 639px)')
    let table: HTMLElement | undefined = $state()
    function showPlayers() {
        sideTab = 'players'
        table?.querySelector('.table-scroller')?.scrollTo({ left: 0, behavior: 'smooth' })
    }

    // Beside the board on a wide window, the board and its column stand together in the middle of
    // the game column: as wide as the board is at the column's height, and the column's 340px.
    // On an upright window, the zoom buttons under the board may lie over the room kept for its
    // shadow, under the foot of the board as it is drawn.
    const boardShape = $derived.by(() => {
        const { frame, face } = boardView(session.flatBoard)
        return {
            aspect: frame.width / frame.height,
            drawnAspect: frame.width / (face.y + face.height - frame.y)
        }
    })

    let expanded = $state(false)
    let fullScreenTable: HTMLElement | undefined = $state()
</script>

<!-- Upright, the turn row runs over the prompt above the board; on a phone held sideways or a
     wide window both stand to the right of the board with the view menu under them, so the board
     takes the column's full height. -->
{#snippet turnControls()}
    {#if !besideBoard}
        <Header />
        <ActionCard />
    {/if}
{/snippet}

{#snippet beside()}
    <div class="beside" class:on-page={!expanded} class:desk={!sideways.current}>
        <div class="beside-header">
            <Header />
        </div>
        <ActionCard />
        <div class="beside-menu">
            <ViewMenu />
        </div>
    </div>
{/snippet}

<CustomFont fontFamily="Alien City Exo" url={ExoFont} format="woff2" />

<div class="alien-city-table" bind:this={table}>
    <DefaultTableLayout
        bind:sideFolded={() => sideFolded, foldSide}
        phoneColumns={{ sidePeekVw: 0, paged: true, sideWidth: '90vw' }}
    >
        {#snippet mobileControlsContent()}
            <!-- Faded controls in a colour that still shows on the panels. -->
            <HistoryControls
                enabledColor="text-(--ac-ink)"
                disabledColor="text-(--ac-control-off)"
                borderClass=""
                bgClass="ac-panel"
            />
        {/snippet}
        {#snippet foldedSideContent()}
            <SideRail onopen={openSideAt} />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-(--ac-ink)"
                    disabledColor="text-(--ac-control-off)"
                    borderClass="rounded"
                    bgClass="ac-panel"
                />
            </div>
            <DefaultTabs
                bind:selectedTab={sideTab}
                activeTabClass="ac-tab ac-panel py-[6px] px-[10px] max-sm:[&_svg]:hidden rounded"
                inactiveTabClass="ac-tab text-(--ac-table-ink) py-1 px-2 max-sm:[&_svg]:hidden rounded border-2 border-transparent hover:border-[rgb(220_230_250/0.3)]"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-(--ac-glass-quiet)"
                        messageTextColor="text-(--ac-glass-ink)"
                        composerTextColor="text-(--ac-glass-ink)"
                        messageHoverColor="hover:bg-(--ac-glass-hover)"
                        bgColor="ac-glass"
                        inputBgColor="bg-[rgb(255_255_255/0.08)]"
                        inputBorderColor="border-(--ac-glass-rule)"
                        borderColor="border-transparent rounded-[12px]"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            <div class="turn-area shrink-0">
                {#if phone.current && !sideways.current}<PlayerStrip onopen={showPlayers} />{/if}
                {@render turnControls()}
            </div>
            <div
                class="board-side grow-0 overflow-hidden pt-2"
                class:desk={besideBoard && !sideways.current}
                class:upright={roomToBoard}
                style:--board-aspect={boardShape.aspect}
                style:--board-drawn-aspect={boardShape.drawnAspect}
            >
                <div class="board-room">
                    <ScalingWrapper
                        bind:expanded
                        beside={besideBoard ? beside : undefined}
                        justify={besideBoard ? 'right' : 'center'}
                        controls="bottom-left"
                        maxScale={zoom.maxScale}
                        maxFitScale={zoom.maxFitScale}
                        renderAtViewScale
                        expandable
                    >
                        <Board {fullScreenTable} />
                        {#snippet overlay()}
                            {#if !besideBoard}
                                <div class="pointer-events-auto absolute right-3 bottom-2 z-10">
                                    <ViewMenu />
                                </div>
                            {/if}
                        {/snippet}
                        {#snippet toolbar()}
                            {#if expanded}
                                <!-- The table drawn round the board, as the page draws it. -->
                                <div
                                    class="full-screen-table"
                                    aria-hidden="true"
                                    bind:this={fullScreenTable}
                                ></div>
                                <div class="fullscreen-controls">
                                    {@render turnControls()}
                                </div>
                            {/if}
                        {/snippet}
                    </ScalingWrapper>
                </div>
            </div>
        {/snippet}
    </DefaultTableLayout>
</div>

<style>
    .alien-city-table {
        position: relative;
        isolation: isolate;
        background: var(--ac-table);
        touch-action: manipulation;
        color: var(--ac-table-ink);
        /* The zoom buttons are a panel of the glazed ceramic, in its ink. */
        --zoom-controls-border: 0;
        --zoom-controls-radius: 6px;
        --zoom-controls-background: var(--ac-slab);
        --zoom-controls-shadow:
            inset 0 0 0 1px rgb(20 24 34 / 0.25), inset 0 1px 0 rgb(255 255 255 / 0.6),
            0 2px 0 #59606e, 0 3px 6px rgb(0 0 0 / 0.4);
        --zoom-controls-color: var(--ac-ink);
        --zoom-controls-off-color: var(--ac-control-off);
    }

    .board-side {
        flex: 1;
        min-height: 40dvh;
    }

    .board-side.desk {
        container-type: size;
    }

    .board-room {
        height: 100%;
    }

    .desk > .board-room {
        max-width: calc(100cqh * var(--board-aspect) + 372px);
        margin-inline: auto;
    }

    /* As tall as the board is at the column's width, and the zoom buttons under it, while the
       column has the height for that. */
    .board-side.upright {
        container-type: size;
    }

    .upright > .board-room {
        height: min(
            100%,
            max(100cqw / var(--board-aspect), 100cqw / var(--board-drawn-aspect) + 46px)
        );
    }

    /* The supply sizes its tiles to the column's width. */
    .turn-area {
        container-type: inline-size;
    }

    .beside.desk .beside-header :global(.header-grid > :first-child) {
        white-space: nowrap;
    }

    /* The turn row, the prompt and the view menu, beside the board on a phone held sideways:
       compact, and scrolling if a very short screen can't hold them. */
    .beside {
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: min(250px, 36vw);
        height: 100%;
        overflow-y: auto;
    }

    .beside.on-page {
        margin: 0 8px;
    }

    .beside.desk {
        width: 340px;
        gap: 10px;
    }

    /* At the column's foot, its list opening up over the prompt. */
    .beside-menu {
        display: flex;
        justify-content: flex-end;
        margin-top: auto;
    }

    /* The turn row in two in the column's width: whose turn, then the controls under it at the
       right, so Restart turn comes and goes at their left without moving Undo or Redo, and a long
       name never pushes them out. */
    .beside-header :global(> div) {
        height: auto;
        flex-wrap: wrap;
        row-gap: 0;
        padding-inline: 4px;
    }

    .beside-header :global(> div > :first-child) {
        flex-basis: 100%;
        min-height: 24px;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .beside-header :global(> div > :last-child) {
        margin-left: auto;
    }

    .beside:not(.desk) .beside-header :global(.header-grid) {
        font-size: 14px;
        white-space: nowrap;
    }

    .beside:not(.desk) .beside-header :global(.reversals) {
        font-size: 14px;
    }

    .beside:not(.desk) .beside-header :global(.reversals button) {
        padding: 0.125rem 0.3rem;
        letter-spacing: 0.08em;
    }

    .beside :global(.action-card) {
        margin: 0 0 3px;
    }

    .beside:not(.desk) :global(.panel.panel) {
        min-height: 0;
        padding-inline: 8px;
        font-size: 16px;
    }

    @media (max-height: 520px) and (orientation: landscape) and (pointer: coarse) {
        .board-side {
            min-height: 0;
            padding-top: 0;
        }
    }

    .full-screen-table {
        background: var(--ac-table-deep);
        position: fixed;
        inset: 0;
        z-index: -2;
        pointer-events: none;
    }

    .fullscreen-controls {
        padding-bottom: 8px;
    }
</style>
