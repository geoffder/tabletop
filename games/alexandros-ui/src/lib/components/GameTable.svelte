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
        AlexandrosProjectedState,
        HydratedAlexandrosGameState
    } from '@tabletop/alexandros'
    import { ScoreAnimator } from '$lib/animators/scoreAnimator.js'
    import BodyBoldFont from '$lib/fonts/AlegreyaSans-700.woff2'
    import BodyFont from '$lib/fonts/AlegreyaSans-500.woff2'
    import InscribedFont from '$lib/fonts/JuliusSansOne.woff2'
    import clay from '$lib/images/clay.webp'
    import glaze from '$lib/images/glaze.webp'
    import slip from '$lib/images/slip.webp'
    import { AlexandrosGameSession } from '$lib/model/session.svelte.js'
    import { getGameSession, setGameSession } from '$lib/model/sessionContext.svelte.js'
    import Board from './Board.svelte'
    import Dock from './Dock.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import PlayerStrip from './PlayerStrip.svelte'
    import SideRail from './SideRail.svelte'
    import ValuesToggle from './ValuesToggle.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<AlexandrosProjectedState, HydratedAlexandrosGameState> } =
        $props()
    // The table keeps the session it is mounted with: another game mounts another table.
    const mounted = untrack(() => gameSession)
    assert(mounted instanceof AlexandrosGameSession, 'Alexandros needs its own game session')
    setGameSession(mounted)
    const session = getGameSession()
    const scores = untrack(() => new ScoreAnimator(session))

    // Below 40rem the columns lie side by side past the screen's edge. Only upright does the game
    // column show the small player cards: held sideways, however narrow, the map keeps the height.
    const uprightPhone = new MediaQuery('(width < 40rem) and (orientation: portrait)')
    // Held sideways, the dock stands beside the map and the side column folds to a rail.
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

<CustomFont fontFamily="Alexandros Text" url={BodyFont} format="woff2" fontWeight={500} />
<CustomFont fontFamily="Alexandros Text" url={BodyBoldFont} format="woff2" fontWeight={700} />
<CustomFont fontFamily="Alexandros Inscribed" url={InscribedFont} format="woff2" />

{#snippet below()}
    {#if !sideways.current}
        <div class="on-map"><ValuesToggle /></div>
        <Dock />
    {/if}
{/snippet}

{#snippet beside()}
    <div class="beside-map">
        <div class="on-map side"><ValuesToggle /></div>
        <div class="beside">
            <Header />
            <Dock side />
        </div>
    </div>
{/snippet}

{#snippet controls()}
    <HistoryControls
        enabledColor="text-(--sx-slip)"
        disabledColor="text-(--sx-off)"
        borderClass="rounded"
        bgClass="sx-control"
    />
{/snippet}

<div
    class="alexandros-table"
    bind:this={table}
    style:--sx-glaze-image={`url(${glaze})`}
    style:--sx-clay-image={`url(${clay})`}
    style:--sx-slip-image={`url(${slip})`}
    {@attach scores.attach}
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
                activeTabClass="sx-tab sx-control py-[6px] px-[10px] max-sm:[&_svg]:hidden rounded"
                inactiveTabClass="sx-tab text-(--sx-slip) py-[6px] px-[10px] max-sm:[&_svg]:hidden rounded"
            >
                {#snippet playersPanel()}
                    <PlayersPanel {scores} />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-(--sx-quiet)"
                        messageTextColor="text-(--sx-slip)"
                        composerTextColor="text-(--sx-slip)"
                        messageHoverColor="hover:bg-[rgb(208_122_66/0.12)]"
                        bgColor="sx-panel"
                        inputBgColor="bg-[rgb(246_235_208/0.08)]"
                        inputBorderColor="border-(--sx-rule)"
                        borderColor="border-transparent"
                    />
                {/snippet}
            </DefaultTabs>
        {/snippet}
        {#snippet gameContent()}
            {#if uprightPhone.current}
                <div class="shrink-0"><PlayerStrip onopen={showPlayers} {scores} /></div>
            {/if}
            {#if !sideways.current}
                <div class="shrink-0"><Header /></div>
            {/if}
            <div class="map-room">
                <ScalingWrapper
                    bind:expanded
                    controls={uprightPhone.current || sideways.current ? 'none' : 'bottom-left'}
                    controlsYieldToTouch
                    centered
                    maxFitScale={1.35}
                    maxScale={3}
                    renderAtViewScale
                    expandable
                    below={sideways.current ? undefined : below}
                    beside={sideways.current ? beside : undefined}
                >
                    <Board />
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
</div>

<style>
    .alexandros-table {
        position: relative;
        isolation: isolate;
        background: var(--sx-glaze-image) var(--sx-glaze);
        color: var(--sx-slip);
        font-family: var(--sx-face);
        touch-action: manipulation;
        --sx-clay: var(--sx-clay-image) #be6638;
        --sx-paper: var(--sx-slip-image) #ecdec0;
        --zoom-controls-border: 0;
        --zoom-controls-radius: 6px;
        --zoom-controls-background: var(--sx-control);
        --zoom-controls-shadow: inset 0 0 0 1px var(--sx-rule);
        --zoom-controls-color: var(--sx-slip);
        --zoom-controls-off-color: var(--sx-off);
    }

    .map-room {
        flex: 1;
        min-height: 0;
        overflow: hidden;
    }

    /* In the map's lower right corner, out over it from the dock. */
    .on-map {
        position: relative;
        z-index: 2;
        height: 0;
    }

    .on-map > :global(.toggle) {
        position: absolute;
        right: 4px;
        bottom: 4px;
    }

    .on-map.side {
        position: absolute;
        bottom: 0;
        left: 0;
    }

    .beside-map {
        position: relative;
        height: 100%;
    }

    .beside {
        display: flex;
        flex-direction: column;
        width: min(252px, 38vw);
        height: 100%;
        overflow-y: auto;
    }

    .beside :global(.turn-row) {
        gap: 2px;
        padding: 0 4px;
    }

    .beside :global(.whose) {
        font-size: 14px;
        letter-spacing: 0.02em;
    }

    .beside :global(.controls),
    .beside :global(.reversals) {
        gap: 0;
        font-size: 14px;
    }

    .beside :global(.reversals button) {
        padding-inline: 4px;
    }

    .full-screen-ground {
        position: fixed;
        inset: 0;
        z-index: -1;
        background: var(--sx-glaze-image) var(--sx-glaze);
    }
</style>
