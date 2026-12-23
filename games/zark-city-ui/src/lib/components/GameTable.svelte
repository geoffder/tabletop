<script lang="ts">
    import { untrack } from 'svelte'
    import {
        DefaultTableLayout,
        DefaultTabs,
        GameChat,
        GameSession,
        HistoryControls,
        ScalingWrapper
    } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type { HydratedZarkCityGameState, ZarkCityProjectedState } from '@tabletop/zark-city'
    import { ZarkCityGameSession } from '$lib/model/session.svelte.js'
    import { getGameSession, setGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionPanel from './ActionPanel.svelte'
    import Board from './Board.svelte'
    import Hand from './Hand.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'

    let {
        gameSession
    }: { gameSession: GameSession<ZarkCityProjectedState, HydratedZarkCityGameState> } = $props()
    const mounted = untrack(() => gameSession)
    assert(mounted instanceof ZarkCityGameSession, 'Zark City needs its own game session')
    setGameSession(mounted)
    const session = getGameSession()

    // A tap on the board's area that is not on something to tap lets go of what is chosen.
    function tapOff(event: MouseEvent) {
        if (event.target instanceof Element && event.target.closest('[role="button"], button'))
            return
        session.letGo()
    }

    let menuOpen = $state(false)
    const toggles = [
        {
            label: 'Top-down view',
            pressed: () => session.flatBoard,
            toggle: () => session.toggleFlatBoard()
        },
        {
            label: 'Tall cards',
            pressed: () => session.tallCards,
            toggle: () => session.toggleTallCards()
        },
        {
            label: 'Minimal faces',
            pressed: () => session.minimalFaces,
            toggle: () => session.toggleMinimalFaces()
        },
        {
            label: 'Turn board 90°',
            pressed: () => session.turnedBoard,
            toggle: () => session.toggleTurnedBoard()
        }
    ]
</script>

<div class="zc-table">
    <DefaultTableLayout phoneColumns={{ sidePeekVw: 3 }}>
        {#snippet mobileControlsContent()}
            <HistoryControls
                enabledColor="text-(--zc-ink)"
                disabledColor="text-(--zc-control-off)"
                borderClass="border-b border-(--zc-panel-edge)"
                bgClass="bg-(--zc-panel) shadow-(--zc-panel-shadow)"
            />
        {/snippet}
        {#snippet sideContent()}
            <div class="max-sm:hidden">
                <HistoryControls
                    enabledColor="text-(--zc-ink)"
                    disabledColor="text-(--zc-control-off)"
                    borderClass="rounded-lg border border-(--zc-panel-edge)"
                    bgClass="rounded-lg bg-(--zc-panel) shadow-(--zc-panel-shadow)"
                />
            </div>
            <DefaultTabs
                activeTabClass="py-1 px-3 max-sm:[&_svg]:hidden bg-(--zc-panel) shadow-(--zc-panel-shadow) ring-1 ring-(--zc-panel-edge) border-2 border-transparent rounded-lg text-(--zc-ink)"
                inactiveTabClass="text-(--zc-ink) py-1 px-3 max-sm:[&_svg]:hidden rounded-lg border-2 border-transparent"
            >
                {#snippet playersPanel()}
                    <PlayersPanel />
                {/snippet}
                {#snippet history()}
                    <History />
                {/snippet}
                {#snippet chat()}
                    <GameChat
                        timeColor="text-(--zc-ink-quiet)"
                        messageTextColor="text-(--zc-ink)"
                        composerTextColor="text-(--zc-ink)"
                        messageHoverColor="hover:bg-(--zc-panel-hover)"
                        bgColor="bg-(--zc-panel) shadow-(--zc-panel-shadow)"
                        inputBgColor="bg-(--zc-panel-inset)"
                        inputBorderColor="border-(--zc-panel-rule)"
                        borderColor="border-(--zc-panel-edge)"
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
            >
                <ScalingWrapper
                    justify="center"
                    controls="bottom-right"
                    maxScale={3}
                    maxFitScale={1.6}
                    expandable
                >
                    <Board />
                    {#snippet overlay()}
                        <div class="view-menu">
                            <button
                                type="button"
                                class="opener"
                                aria-label="View options"
                                aria-expanded={menuOpen}
                                onclick={() => (menuOpen = !menuOpen)}>☰</button
                            >
                            {#if menuOpen}
                                <div class="list" role="menu">
                                    {#each toggles as toggle (toggle.label)}
                                        <button
                                            type="button"
                                            role="menuitemcheckbox"
                                            aria-checked={toggle.pressed()}
                                            onclick={() => toggle.toggle()}
                                            >{toggle.pressed() ? '✓ ' : ''}{toggle.label}</button
                                        >
                                    {/each}
                                </div>
                            {/if}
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
    .zc-table {
        background: radial-gradient(ellipse at 50% 35%, var(--zc-table-glow), var(--zc-table) 70%);
        color: var(--zc-ink);
        height: 100%;
    }
    .view-menu {
        position: absolute;
        right: 8px;
        bottom: 56px;
        z-index: 10;
        display: flex;
        flex-direction: column-reverse;
        align-items: flex-end;
        gap: 4px;
    }
    .opener,
    .list button {
        border: 1px solid var(--zc-panel-edge);
        background: var(--zc-panel);
        color: var(--zc-ink);
        border-radius: 8px;
        padding: 4px 10px;
        font-size: 14px;
        text-align: left;
    }
    .list {
        display: flex;
        flex-direction: column;
        gap: 2px;
    }
</style>
