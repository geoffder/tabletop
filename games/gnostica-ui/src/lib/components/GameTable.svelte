<script lang="ts">
    import { MINIMAL_STYLE, type MinimalStyle } from '$lib/board/emblems.js'
    import { minimalLook } from '$lib/board/minimalLook.svelte.js'
    import { COIN_THICKNESS, coinLook } from '$lib/board/coinLook.svelte.js'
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
    import StarWheel from './StarWheel.svelte'
    import CardFlights from './CardFlights.svelte'
    import ChallengeNotice from './ChallengeNotice.svelte'
    import CoinTrialMenu from './CoinTrialMenu.svelte'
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

    type ToggleIcon = 'flat' | 'square' | 'turn' | 'plain' | 'names' | 'coins' | 'recent' | 'auto'
    type ViewToggle = {
        label: string
        icon: ToggleIcon
        pressed: () => boolean
        onToggle: () => void
        // Left out of the menu while it would do nothing.
        hidden?: () => boolean
    }
    // In the dev harness only, the minimal faces' looks still being chosen between: a wash of the
    // suit's colour at each strength (none when none is on), and lone pyramids dodging the
    // emblem.
    const washToggle = (share: number): ViewToggle => ({
        label: `Colour wash ${Math.round(share * 100)}%`,
        icon: 'plain',
        pressed: () => minimalLook.colour === 'wash' && minimalLook.wash === share,
        onToggle: () => {
            const on = minimalLook.colour === 'wash' && minimalLook.wash === share
            minimalLook.colour = on ? 'mono' : 'wash'
            minimalLook.wash = share
        }
    })
    // A pyramid alone on a card standing aside from its emblem, as the settled look has it, or not.
    const dodgeToggle: ViewToggle = {
        label: 'Lone pyramids dodge',
        icon: 'plain',
        pressed: () => minimalLook.dodge > 0,
        onToggle: () => {
            minimalLook.dodge = minimalLook.dodge > 0 ? 0 : MINIMAL_STYLE.dodge
        }
    }
    const lookToggles: ViewToggle[] = import.meta.env.DEV
        ? [...[0.28, 0.36].map(washToggle), dodgeToggle]
        : []
    const viewToggles: ViewToggle[] = [
        {
            label: 'Top-down view',
            icon: 'flat',
            pressed: () => session.flatBoard,
            onToggle: () => session.toggleFlatBoard()
        },
        {
            label: 'Square tiles',
            icon: 'square',
            pressed: () => session.squareCards,
            onToggle: () => session.toggleSquareCards()
        },
        {
            label: 'Turn board 90°',
            icon: 'turn',
            pressed: () => session.turnedBoard,
            onToggle: () => session.toggleTurnedBoard()
        },
        {
            label: 'Minimal faces',
            icon: 'plain',
            pressed: () => session.plainFaces,
            onToggle: () => session.togglePlainFaces()
        },
        {
            // Minimal faces name only the majors, whatever this says.
            label: 'Names on pip cards',
            icon: 'names',
            pressed: () => session.pipNames,
            onToggle: () => session.togglePipNames(),
            hidden: () => session.plainFaces
        },
        {
            label: 'Flat coins',
            icon: 'coins',
            pressed: () => session.flatCoins,
            onToggle: () => session.toggleFlatCoins()
        },
        {
            label: 'Mark recent turns',
            icon: 'recent',
            pressed: () => session.recentTurnMarks,
            onToggle: () => session.toggleRecentTurnMarks()
        },
        {
            label: 'Auto-pick minions',
            icon: 'auto',
            pressed: () => session.autoMinions,
            onToggle: () => session.toggleAutoMinions()
        },
        ...lookToggles
    ]
    // The coins on the cards thick, or flat where the player picks it.
    $effect.pre(() => {
        coinLook.thickness = session.flatCoins ? 0 : COIN_THICKNESS
    })

    // Full screen is the board wrapper's modal dialog, which leaves the page behind it inert, so
    // while it is open the action panel and the hand are drawn inside it instead.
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
    // The hand's place on the page is held while it is away in full screen, so the board does not
    // grow into it and refit on the way back.
    let pageHandHeight = $state(0)

    // The view toggles sit in a menu over the board's corner, which stays open until a tap
    // elsewhere or Escape, so several can be changed in one go.
    let menuOpen = $state(false)
    const closeOnTapOff: Attachment<HTMLElement> = (node) => {
        const away = (event: PointerEvent) => {
            if (!(event.target instanceof Node) || !node.contains(event.target)) menuOpen = false
        }
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') menuOpen = false
        }
        window.addEventListener('pointerdown', away, true)
        window.addEventListener('keydown', escape)
        return () => {
            window.removeEventListener('pointerdown', away, true)
            window.removeEventListener('keydown', escape)
        }
    }
    // The open menu stands beside its opener, its foot level with the opener's, and scrolls
    // where the board is too short for it, rather than running off the board's top: a fade and
    // a chevron at either end show there is more that way. Its touches are kept from the board's
    // pan and zoom, which would otherwise take a swipe on it and stop it scrolling.
    let moreAbove = $state(false)
    let moreBelow = $state(false)
    const fitToBoard: Attachment<HTMLElement> = (list) => {
        const look = () => {
            moreAbove = list.scrollTop > 1
            moreBelow = list.scrollTop + list.clientHeight < list.scrollHeight - 1
        }
        const fit = () => {
            const menu = list.parentElement
            const board = menu?.offsetParent
            if (!menu || !board) return
            const room = menu.getBoundingClientRect().bottom - board.getBoundingClientRect().top
            list.style.maxHeight = `${Math.max(room - 6, 0)}px`
            look()
        }
        const keep = (event: Event) => event.stopPropagation()
        fit()
        window.addEventListener('resize', fit)
        list.addEventListener('scroll', look, { passive: true })
        list.addEventListener('touchstart', keep, { passive: true })
        list.addEventListener('touchmove', keep, { passive: true })
        list.addEventListener('touchend', keep, { passive: true })
        list.addEventListener('wheel', keep, { passive: true })
        return () => {
            window.removeEventListener('resize', fit)
            list.removeEventListener('scroll', look)
            list.removeEventListener('touchstart', keep)
            list.removeEventListener('touchmove', keep)
            list.removeEventListener('touchend', keep)
            list.removeEventListener('wheel', keep)
        }
    }
</script>

{#snippet toggleIcon(icon: ToggleIcon)}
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
        {#if icon === 'flat'}
            <path d="M2 2 H14 V14 H2 Z M2 2 L14 14 M14 2 L2 14"></path>
        {:else if icon === 'square'}
            <rect x="2" y="2" width="5" height="5"></rect>
            <rect x="9" y="2" width="5" height="5"></rect>
            <rect x="2" y="9" width="5" height="5"></rect>
            <rect x="9" y="9" width="5" height="5"></rect>
        {:else if icon === 'turn'}
            <!-- A tile standing, dashed, turned a quarter round to lie on its side. -->
            <path d="M2 14 V2.5 H7 V9" stroke-width="1" stroke-dasharray="1.5 1.5"></path>
            <rect x="1.5" y="9" width="13" height="5.5" rx="1"></rect>
            <path d="M9 2.8 A6 6 0 0 1 13.4 7.4"></path>
            <path d="M11 6.8 L13.5 7.8 L14.6 5.2"></path>
        {:else if icon === 'recent'}
            <!-- A pyramid with a loop round its foot, and a dashed one where it came from. -->
            <path d="M10.5 1.5 L14 11 H7 Z"></path>
            <ellipse cx="10.5" cy="11" rx="4.6" ry="3"></ellipse>
            <ellipse cx="2.8" cy="11.5" rx="1.9" ry="1.4" stroke-dasharray="1.2 1.2"></ellipse>
        {:else if icon === 'auto'}
            <!-- A target tapped, and the pyramid that reaches it found for it. -->
            <path d="M4.5 7.5 L7.5 14 H1.5 Z"></path>
            <path d="M5.5 6 Q7.5 2.5 10.5 3.5" stroke-dasharray="1.4 1.3"></path>
            <circle cx="12" cy="5" r="2.6"></circle>
            <circle cx="12" cy="5" r="0.6" fill="currentColor"></circle>
        {:else if icon === 'coins'}
            <!-- A coin lying flat, its face's rim inside its edge, and no edge below. -->
            <ellipse cx="8" cy="8" rx="6" ry="3.6"></ellipse>
            <ellipse cx="8" cy="8" rx="3.4" ry="1.9"></ellipse>
        {:else if icon === 'names'}
            <!-- A card with a name banner across its foot. -->
            <rect x="3.5" y="1.5" width="9" height="13" rx="1.5"></rect>
            <path d="M3.5 10.5 H12.5 M5.8 12.6 H10.2"></path>
        {:else}
            <rect x="3.5" y="1.5" width="9" height="13" rx="1.5"></rect>
            <circle cx="8" cy="8" r="2.4"></circle>
        {/if}
    </svg>
{/snippet}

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
                        <ChallengeNotice />
                        {#if session.gameState.starWheel}
                            <div class="pointer-events-none absolute top-0 left-0 z-10">
                                <StarWheel interactive={session.canMoveZodiac} />
                            </div>
                        {/if}
                        {#if import.meta.env.DEV}<CoinTrialMenu />{/if}
                        <div class="view-menu" {@attach closeOnTapOff}>
                            <button
                                type="button"
                                class="opener"
                                aria-label="View options"
                                aria-haspopup="menu"
                                aria-expanded={menuOpen}
                                onclick={() => (menuOpen = !menuOpen)}
                            >
                                <svg
                                    viewBox="0 0 16 16"
                                    width="16"
                                    height="16"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.4"
                                    stroke-linecap="round"
                                    aria-hidden="true"
                                >
                                    <path d="M2 4 H14 M2 8 H14 M2 12 H14"></path>
                                    <circle cx="5" cy="4" r="1.6" fill="currentColor"></circle>
                                    <circle cx="11" cy="8" r="1.6" fill="currentColor"></circle>
                                    <circle cx="7" cy="12" r="1.6" fill="currentColor"></circle>
                                </svg>
                            </button>
                            {#if menuOpen}
                                <div class="list" role="menu" {@attach fitToBoard}>
                                    <div
                                        class="more above"
                                        class:shown={moreAbove}
                                        aria-hidden="true"
                                    >
                                        <svg viewBox="0 0 12 6" width="12" height="6">
                                            <path d="M1 5 L6 1 L11 5"></path>
                                        </svg>
                                    </div>
                                    {#each viewToggles.filter((toggle) => !toggle.hidden?.()) as toggle (toggle.label)}
                                        <button
                                            type="button"
                                            role="menuitemcheckbox"
                                            aria-checked={toggle.pressed()}
                                            onclick={toggle.onToggle}
                                        >
                                            {@render toggleIcon(toggle.icon)}
                                            <span>{toggle.label}</span>
                                            <span class="dot"></span>
                                        </button>
                                    {/each}
                                    <div
                                        class="more below"
                                        class:shown={moreBelow}
                                        aria-hidden="true"
                                    >
                                        <svg viewBox="0 0 12 6" width="12" height="6">
                                            <path d="M1 1 L6 5 L11 1"></path>
                                        </svg>
                                    </div>
                                </div>
                            {/if}
                        </div>
                    {/snippet}
                    {#snippet toolbar()}
                        <div {@attach watchExpansion}>
                            {#if expanded}
                                <!-- The dialog dims and blurs the page; the table is drawn behind the board instead. -->
                                <div class="fullscreen-backdrop" aria-hidden="true"></div>
                                <Header />
                                <ActionPanel />
                            {/if}
                        </div>
                    {/snippet}
                    {#snippet footer()}
                        {#if expanded}
                            <Hand />
                            <CardFlights />
                        {/if}
                    {/snippet}
                </ScalingWrapper>
            </div>
            <div
                class="shrink-0"
                bind:clientHeight={pageHandHeight}
                style:height={expanded ? `${pageHandHeight}px` : undefined}
            >
                {#if !expanded}<Hand />{/if}
            </div>
        {/snippet}
    </DefaultTableLayout>
    {#if !expanded}<CardFlights />{/if}
</div>

<style>
    .gn-table {
        height: 100%;
        touch-action: manipulation;
        background:
            radial-gradient(ellipse at 50% 40%, var(--gn-table-glow), transparent 70%),
            var(--gn-table);
    }

    .fullscreen-backdrop {
        position: fixed;
        inset: 0;
        z-index: -2;
        pointer-events: none;
        background:
            radial-gradient(ellipse at 50% 40%, var(--gn-table-glow), transparent 70%),
            var(--gn-table);
    }

    /* The table covers the page behind full screen, so the dialog's blur of it is only cost. */
    .gn-table :global(dialog:modal) {
        backdrop-filter: none !important;
    }

    .view-menu {
        position: absolute;
        right: 0;
        bottom: 40px;
        z-index: 10;
        display: flex;
        pointer-events: auto;
    }

    .view-menu .opener {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 32px;
        border: 2px solid rgb(55 65 81);
        border-radius: 8px;
        background: rgb(0 0 0 / 0.7);
        color: rgb(209 213 219);
    }

    .view-menu .opener[aria-expanded='true'] {
        color: white;
        border-color: var(--gn-toggle-on);
    }

    .view-menu .list {
        position: absolute;
        right: calc(100% + 4px);
        bottom: 0;
        display: flex;
        flex-direction: column;
        overflow-y: auto;
        overscroll-behavior: contain;
        touch-action: pan-y;
        padding: 4px;
        border: 2px solid rgb(55 65 81);
        border-radius: 8px;
        background: rgb(0 0 0 / 0.85);
        color: rgb(209 213 219);
        font-size: 13px;
        white-space: nowrap;
    }

    /* At either end of a list too long for the board, a fade and a chevron saying there is more
       that way; each takes no room, standing over the rows it fades. */
    .view-menu .more {
        position: sticky;
        z-index: 1;
        flex-shrink: 0;
        height: 0;
        overflow: visible;
        pointer-events: none;
        visibility: hidden;
    }
    .view-menu .more.shown {
        visibility: visible;
    }
    .view-menu .more.above {
        top: 0;
    }
    .view-menu .more.below {
        bottom: 0;
    }
    .view-menu .more svg {
        position: absolute;
        left: 0;
        right: 0;
        display: block;
        width: 100%;
        height: 22px;
        padding: 0 calc(50% - 7px);
        fill: none;
        stroke: white;
        stroke-width: 1.6;
        stroke-linecap: round;
        stroke-linejoin: round;
    }
    .view-menu .more.above svg {
        top: -4px;
        padding-bottom: 12px;
        background: linear-gradient(rgb(0 0 0 / 0.95) 40%, transparent);
    }
    .view-menu .more.below svg {
        bottom: -4px;
        padding-top: 12px;
        background: linear-gradient(transparent, rgb(0 0 0 / 0.95) 60%);
    }
    .view-menu .list button {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 8px;
        flex-shrink: 0;
        border-radius: 5px;
    }

    @media (hover: hover) {
        .view-menu .list button:hover {
            background: rgb(255 255 255 / 0.08);
        }
    }

    .view-menu .dot {
        width: 8px;
        height: 8px;
        margin-left: auto;
        border-radius: 999px;
        box-shadow: inset 0 0 0 1.5px rgb(75 85 99);
    }

    .view-menu .list button[aria-checked='true'] {
        color: white;
    }

    .view-menu .list button[aria-checked='true'] .dot {
        background: var(--gn-toggle-on);
        box-shadow: none;
    }
</style>
