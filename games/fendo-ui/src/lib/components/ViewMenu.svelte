<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // The board's view options in one menu over its corner, so only its button covers the
    // board. It stays open while options are changed, closing on a tap anywhere else or Escape.
    // Turning the board takes a row of its own, a button each way round.
    const session = getGameSession()

    type Icon = 'coordinates' | 'areas' | 'flat'
    const options: { label: string; icon: Icon; checked: () => boolean; onToggle: () => void }[] = [
        {
            label: 'Coordinates',
            icon: 'coordinates',
            checked: () => session.showCoordinates,
            onToggle: () => session.toggleCoordinates()
        },
        {
            label: 'Closed areas',
            icon: 'areas',
            checked: () => session.showAreas,
            onToggle: () => session.toggleAreas()
        },
        {
            label: 'Top-down view',
            icon: 'flat',
            checked: () => session.flatBoard,
            onToggle: () => session.toggleFlatBoard()
        }
    ]

    let open = $state(false)
    const closeOnTapOff: Attachment<HTMLElement> = (node) => {
        const away = (event: PointerEvent) => {
            if (!(event.target instanceof Node) || !node.contains(event.target)) open = false
        }
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') open = false
        }
        window.addEventListener('pointerdown', away, true)
        window.addEventListener('keydown', escape)
        return () => {
            window.removeEventListener('pointerdown', away, true)
            window.removeEventListener('keydown', escape)
        }
    }
</script>

{#snippet toggle(option: (typeof options)[number])}
    <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={option.checked()}
        onclick={option.onToggle}
    >
        {@render iconOf(option.icon)}
        <span>{option.label}</span>
        <span class="dot"></span>
    </button>
{/snippet}

<!-- A quarter turn round, anticlockwise or clockwise. -->
{#snippet turnButton(way: 1 | -1)}
    <button
        type="button"
        role="menuitem"
        class="way"
        aria-label={way === 1 ? 'Turn board 90° clockwise' : 'Turn board 90° anticlockwise'}
        onclick={() => session.turnBoard(way)}
    >
        <svg viewBox="0 0 18 16" width="18" height="16" aria-hidden="true">
            <g transform={way === 1 ? undefined : 'translate(18 0) scale(-1 1)'}>
                <path d="M14 8 A5 5 0 1 1 9 3 L12 3" class="line"></path>
                <path d="M10.5 1 L12.6 3 L10.5 5" class="line"></path>
            </g>
        </svg>
    </button>
{/snippet}

{#snippet iconOf(icon: Icon)}
    <svg viewBox="0 0 18 16" width="18" height="16" aria-hidden="true">
        {#if icon === 'coordinates'}
            <text x="9" y="12" text-anchor="middle" class="glyph">A1</text>
        {:else if icon === 'areas'}
            <!-- An area fenced off and tinted beside an open one. -->
            <rect x="1.5" y="2" width="6.5" height="12" fill="currentColor" opacity="0.4"></rect>
            <path d="M8.75 1 V15" class="line fence"></path>
            <rect x="10" y="2" width="6.5" height="12" class="line"></rect>
        {:else}
            <!-- The board seen from straight above, its grooves crossing. -->
            <path d="M3 2 H15 V14 H3 Z M7 2 V14 M11 2 V14 M3 6 H15 M3 10 H15" class="line"></path>
        {/if}
    </svg>
{/snippet}

<div class="view-menu" {@attach closeOnTapOff}>
    <button
        type="button"
        class="opener"
        aria-label="View options"
        aria-haspopup="menu"
        aria-expanded={open}
        onclick={() => (open = !open)}
    >
        <!-- Three sliders. -->
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M2 4 H14 M2 8 H14 M2 12 H14" class="line"></path>
            <circle cx="5" cy="4" r="1.6" fill="currentColor"></circle>
            <circle cx="11" cy="8" r="1.6" fill="currentColor"></circle>
            <circle cx="7" cy="12" r="1.6" fill="currentColor"></circle>
        </svg>
    </button>
    {#if open}
        <div class="list" role="menu">
            {#each options as option (option.label)}
                {@render toggle(option)}
            {/each}
            <div class="turn">
                {@render turnButton(-1)}
                <span>Turn board 90°</span>
                {@render turnButton(1)}
            </div>
        </div>
    {/if}
</div>

<style>
    .view-menu {
        position: relative;
        display: flex;
    }

    .opener {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 32px;
        border-radius: 2px;
        background: var(--fendo-panel);
        box-shadow:
            inset 0 0 0 1px var(--fendo-stick),
            0 2px 6px rgb(0 0 0 / 0.45);
        color: var(--fendo-ink-quiet);
    }

    .opener[aria-expanded='true'] {
        color: var(--fendo-ink);
        box-shadow:
            inset 0 0 0 2px var(--fendo-orange),
            0 2px 6px rgb(0 0 0 / 0.45);
    }

    .list {
        font-family: var(--fendo-display);
        font-weight: 600;
        letter-spacing: 0.03em;
        position: absolute;
        right: 0;
        bottom: calc(100% + 4px);
        display: flex;
        flex-direction: column;
        padding: 4px;
        border-radius: 2px;
        background: var(--fendo-panel);
        box-shadow:
            inset 0 0 0 1px var(--fendo-stick),
            0 2px 8px rgb(0 0 0 / 0.45);
        color: var(--fendo-ink-quiet);
        font-size: 14px;
        white-space: nowrap;
        /* The board moves on a layer of its own (the wrapper's translate3d). iOS WebKit painted
           this list, which hangs outside its button's box, into the page beneath that layer, so
           the board covered it; a layer of its own keeps it in paint order above the board. It
           is only menu-sized. */
        will-change: transform;
    }

    .list button {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 8px;
        border-radius: 2px;
    }

    /* Only where a pointer really hovers: on touch, a tap would leave the hover stuck on. */
    @media (hover: hover) {
        .opener:hover {
            background: var(--fendo-panel-hover);
        }

        .list button:hover {
            background: var(--fendo-panel-hover);
        }
    }

    /* An action, not a setting: in full ink. */
    .turn {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 2px 0;
        color: var(--fendo-ink);
    }

    .turn span {
        flex: 1;
        text-align: center;
    }

    .list button.way {
        padding: 4px 6px;
    }

    /* A switch's state: an empty square off, an orange one on. */
    .dot {
        width: 10px;
        height: 10px;
        margin-left: auto;
        margin-right: -1px;
        box-shadow: inset 0 0 0 1.5px var(--fendo-panel-rule);
    }

    .list button[aria-checked='true'] {
        color: var(--fendo-ink);
    }

    .list button[aria-checked='true'] .dot {
        background: var(--fendo-orange);
        box-shadow: inset 0 0 0 1px var(--fendo-orange-deep);
    }

    .line {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.4;
    }

    .line.fence {
        stroke-width: 2;
    }

    .glyph {
        fill: currentColor;
        font-family: var(--fendo-display);
        font-size: 9px;
        font-weight: 700;
    }
</style>
