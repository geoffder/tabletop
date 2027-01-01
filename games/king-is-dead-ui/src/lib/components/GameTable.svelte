<script lang="ts">
    import { untrack } from 'svelte'
    import { MediaQuery } from 'svelte/reactivity'
    import {
        CustomFont,
        type DefaultTab,
        DefaultTableLayout,
        DefaultTabs,
        GameChat,
        GameSession,
        HistoryControls,
        ScalingWrapper
    } from '@tabletop/frontend-components'
    import { assert, assertExists } from '@tabletop/common'
    import type {
        HydratedKingIsDeadGameState,
        KingIsDeadProjectedState
    } from '@tabletop/king-is-dead'
    import { BoardAnimator } from '$lib/animators/boardAnimator.svelte.js'
    import { CourtFlights } from '$lib/animators/courtFlights.svelte.js'
    import { fetchCardArt } from '$lib/board/cardArt.js'
    import BodyBoldFont from '$lib/fonts/Alegreya-700.woff2'
    import BodyFont from '$lib/fonts/Alegreya-500.woff2'
    import GothicFont from '$lib/fonts/GrenzeGotisch-600.woff2'
    import vellum from '$lib/images/vellum.webp'
    import { KingIsDeadGameSession } from '$lib/model/session.svelte.js'
    import { getGameSession, setGameSession } from '$lib/model/sessionContext.svelte.js'
    import Board from './Board.svelte'
    import Dock from './Dock.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import PlayerStrip from './PlayerStrip.svelte'
    import FollowerIcon from './FollowerIcon.svelte'
    import SideRail from './SideRail.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<KingIsDeadProjectedState, HydratedKingIsDeadGameState> } =
        $props()
    // The table keeps the session it is mounted with: another game mounts another table.
    const mounted = untrack(() => gameSession)
    assert(mounted instanceof KingIsDeadGameSession, 'The King Is Dead needs its own game session')
    setGameSession(mounted)
    const session = getGameSession()
    const courts = untrack(() => new CourtFlights(session))
    const animator = untrack(() => new BoardAnimator(session, courts))
    fetchCardArt()

    // Below 40rem the columns lie side by side past the screen's edge. Only upright does the game
    // column show the small player cards: held sideways, however narrow, the map keeps the height.
    const uprightPhone = new MediaQuery('(width < 40rem) and (orientation: portrait)')
    // Held sideways, the dock stands beside the map and the side column folds to a rail.
    const sideways = new MediaQuery(
        '(max-height: 520px) and (orientation: landscape) and (pointer: coarse)'
    )
    // The map is as tall as it is wide, so a wide screen has room for the dock down its side.
    const wide = new MediaQuery('(min-width: 1100px) and (min-aspect-ratio: 1 / 1)')
    const dockBeside = $derived(sideways.current || wide.current)
    let foldChoice: { sideways: boolean; folded: boolean } | undefined = $state()
    const sideFolded = $derived(
        foldChoice !== undefined && foldChoice.sideways === sideways.current
            ? foldChoice.folded
            : sideways.current
    )
    function foldSide(folded: boolean) {
        foldChoice = { sideways: sideways.current, folded }
    }

    let table: HTMLElement | undefined = $state()
    let sideTab: DefaultTab | undefined = $state()
    function openSideAt(tab: DefaultTab) {
        sideTab = tab
        foldSide(false)
    }
    function showPlayers() {
        sideTab = 'players'
        const columns = table?.querySelector('.table-scroller')
        assertExists(columns, 'The table lays its columns out in a scroller')
        columns.scrollTo({ left: 0, behavior: 'smooth' })
    }

    let expanded = $state(false)
</script>

<CustomFont fontFamily="King Is Dead Text" url={BodyFont} format="woff2" fontWeight={500} />
<CustomFont fontFamily="King Is Dead Text" url={BodyBoldFont} format="woff2" fontWeight={700} />
<CustomFont fontFamily="King Is Dead Gothic" url={GothicFont} format="woff2" />

{#snippet below()}
    <div class="below"><Dock /></div>
{/snippet}

{#snippet beside()}
    <div class="beside" class:low={sideways.current}>
        {#if sideways.current}<Header />{/if}
        <Dock side low={sideways.current} />
    </div>
{/snippet}

{#snippet controls()}
    <HistoryControls
        enabledColor="text-(--kd-pale)"
        disabledColor="text-(--kd-off)"
        borderClass="rounded"
        bgClass="kd-control"
    />
{/snippet}

<div
    class="king-is-dead-table"
    bind:this={table}
    style:--kd-vellum-image={`url(${vellum})`}
    {@attach courts.attach}
>
    <DefaultTableLayout
        bind:sideFolded={() => sideFolded, foldSide}
        phoneColumns={{ sidePeekVw: 0, paged: true, sideWidth: '90vw' }}
    >
        {#snippet mobileControlsContent()}
            {@render controls()}
        {/snippet}
        {#snippet foldedSideContent()}
            <SideRail onopen={openSideAt} />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">{@render controls()}</div>
            <DefaultTabs
                bind:selectedTab={sideTab}
                activeTabClass="kd-tab kd-control py-[6px] px-[10px] max-sm:[&_svg]:hidden rounded"
                inactiveTabClass="kd-tab text-(--kd-pale) py-[6px] px-[10px] max-sm:[&_svg]:hidden rounded"
            >
                {#snippet playersPanel()}
                    <PlayersPanel {courts} />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-(--kd-quiet)"
                        messageTextColor="text-(--kd-pale)"
                        composerTextColor="text-(--kd-pale)"
                        messageHoverColor="hover:bg-[rgb(240_207_120/0.1)]"
                        bgColor="kd-panel"
                        inputBgColor="bg-[rgb(247_236_210/0.08)]"
                        inputBorderColor="border-(--kd-rule)"
                        borderColor="border-transparent"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            {#if uprightPhone.current}
                <div class="shrink-0"><PlayerStrip onopen={showPlayers} {courts} /></div>
            {/if}
            {#if !sideways.current}
                <div class="shrink-0"><Header /></div>
            {/if}
            <div class="map-room">
                <ScalingWrapper
                    bind:expanded
                    controls={uprightPhone.current || sideways.current ? 'none' : 'bottom-right'}
                    controlsYieldToTouch
                    centered
                    maxFitScale={1.15}
                    maxScale={3}
                    renderAtViewScale
                    expandable
                    below={dockBeside ? undefined : below}
                    beside={dockBeside ? beside : undefined}
                >
                    <Board {animator} />
                    {#snippet toolbar()}
                        {#if expanded}
                            <div class="full-screen-ground" aria-hidden="true"></div>
                            {#if !sideways.current}<Header />{/if}
                        {/if}
                    {/snippet}
                </ScalingWrapper>
            </div>
        {/snippet}
    </DefaultTableLayout>
    <div class="flights" aria-hidden="true">
        {#each courts.flights as { key, faction } (key)}
            <span class="flier" {@attach courts.flierAt(key)}
                ><FollowerIcon {faction} size={49} /></span
            >
        {/each}
    </div>
</div>

<style>
    .king-is-dead-table {
        position: relative;
        isolation: isolate;
        background: var(--kd-diaper) var(--kd-night);
        color: var(--kd-pale);
        font-family: var(--kd-face);
        font-variant-numeric: lining-nums;
        touch-action: manipulation;
        --kd-paper: var(--kd-vellum-image) var(--kd-vellum);
        --zoom-controls-border: 0;
        --zoom-controls-radius: 6px;
        --zoom-controls-background: var(--kd-control);
        --zoom-controls-shadow: inset 0 0 0 1px var(--kd-rule);
        --zoom-controls-color: var(--kd-pale);
        --zoom-controls-off-color: var(--kd-off);
        /* In the open sea off Essex, clear of France. */
        --zoom-controls-direction: column;
        --zoom-controls-padding: 6px 3px;
        --zoom-controls-margin: 0 0 clamp(190px, 27vh, 290px);
    }

    .map-room {
        flex: 1;
        min-height: 0;
        overflow: hidden;
    }

    .beside {
        display: flex;
        flex-direction: column;
        width: clamp(320px, 27vw, 400px);
        height: 100%;
    }

    .beside.low {
        width: min(400px, 50vw);
    }

    .beside > :global(.dock) {
        flex: 1;
        min-height: 0;
    }

    /* The phone's game column keeps 8px clear at its right edge alone. */
    @media (max-width: 639px) {
        .below {
            margin-left: 8px;
        }
    }

    .full-screen-ground {
        position: fixed;
        inset: 0;
        z-index: -1;
        background: var(--kd-diaper) var(--kd-night);
    }

    .flights {
        position: absolute;
        inset: 0;
        z-index: 60;
        overflow: hidden;
        pointer-events: none;
    }

    .flier {
        position: absolute;
        top: -24.5px;
        left: -20px;
        width: 40px;
        height: 49px;
        visibility: hidden;
    }
</style>
