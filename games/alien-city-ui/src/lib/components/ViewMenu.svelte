<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // The board's view options in one menu over its corner, so only its button covers the
    // board. It stays open while options are changed, closing on a tap anywhere else or Escape.
    const session = getGameSession()

    type Icon = 'coordinates' | 'locked' | 'planned' | 'values' | 'spotlight' | 'emblems' | 'flat'
    const options: { label: string; icon: Icon; checked: () => boolean; onToggle: () => void }[] = [
        {
            label: 'Coordinates',
            icon: 'coordinates',
            checked: () => session.showCoordinates,
            onToggle: () => session.toggleCoordinates()
        },
        {
            label: 'Locked streets',
            icon: 'locked',
            checked: () => session.showLockedStreets,
            onToggle: () => session.toggleLockedStreets()
        },
        {
            label: 'Planned streets',
            icon: 'planned',
            checked: () => session.showPlannedStreets,
            onToggle: () => session.togglePlannedStreets()
        },
        {
            label: 'Tower values',
            icon: 'values',
            checked: () => session.showValues,
            onToggle: () => session.toggleValues()
        },
        {
            label: 'Spotlight',
            icon: 'spotlight',
            checked: () => session.spotlight,
            onToggle: () => session.toggleSpotlight()
        },
        {
            label: 'Looney Labs emblems',
            icon: 'emblems',
            checked: () => session.looneyEmblems,
            onToggle: () => session.toggleLooneyEmblems()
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

{#snippet iconOf(icon: Icon)}
    <svg viewBox="0 0 18 16" width="18" height="16" aria-hidden="true">
        {#if icon === 'coordinates'}
            <text x="9" y="12" text-anchor="middle" class="glyph">A1</text>
        {:else if icon === 'locked'}
            <!-- A paved road turning a corner, its lane dashed. -->
            <path d="M2 4 H10 V14" class="road"></path>
            <path d="M2 4 H10 V14" class="lane-line"></path>
        {:else if icon === 'planned'}
            <!-- A ghost road branching. -->
            <path d="M2 4 H10 V14 M10 9 H16" class="road ghost"></path>
        {:else if icon === 'values'}
            <!-- A badge with a tower's value. -->
            <circle cx="9" cy="8" r="6.5" class="line"></circle>
            <text x="9" y="11.5" text-anchor="middle" class="glyph">8</text>
        {:else if icon === 'spotlight'}
            <!-- A board darkened round one lit lot. -->
            <path d="M2 2 H16 V14 H2 Z M6 5 V11 H12 V5 Z" class="fill shade"></path>
            <path d="M6 5 V11 H12 V5 Z" class="line"></path>
        {:else if icon === 'emblems'}
            <!-- The red guild's bolt. -->
            <path d="M10.5 1.5 L4.5 9 H8.5 L7 14.5 L13.5 6.5 H9.5 Z" class="fill"></path>
        {:else}
            <!-- The board seen from straight above, its diagonals crossing. -->
            <path d="M3 2 H15 V14 H3 Z M3 2 L15 14 M15 2 L3 14" class="line"></path>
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
        </div>
    {/if}
</div>

<style>
    /* Pale glazed ceramic on a ledge, as the prompt's panel. */
    .view-menu {
        --stone-edge:
            inset 0 0 0 1px rgb(20 24 34 / 0.25), inset 0 1px 0 rgb(255 255 255 / 0.6),
            0 2px 0 #59606e, 0 3px 6px rgb(0 0 0 / 0.4);
        position: relative;
        display: flex;
    }

    .opener {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 32px;
        border-radius: 4px;
        background: var(--ac-slab);
        box-shadow: var(--stone-edge);
        color: var(--ac-ink-quiet);
    }

    .opener[aria-expanded='true'] {
        color: var(--ac-ink);
        box-shadow:
            inset 0 0 0 1.5px var(--ac-turn),
            0 2px 0 #59606e,
            0 3px 6px rgb(0 0 0 / 0.4);
    }

    .list {
        font-family: var(--ac-face);
        letter-spacing: 0.03em;
        position: absolute;
        right: 0;
        bottom: calc(100% + 4px);
        display: flex;
        flex-direction: column;
        padding: 4px;
        border-radius: 4px;
        background: var(--ac-slab);
        box-shadow: var(--stone-edge);
        color: var(--ac-ink-quiet);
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
        border-radius: 5px;
    }

    /* Only where a pointer really hovers: on touch, a tap would leave the hover stuck on. */
    @media (hover: hover) {
        .opener:hover {
            background: linear-gradient(rgb(20 30 50 / 0.1), rgb(20 30 50 / 0.1)), var(--ac-slab);
        }

        .list button:hover {
            background: rgb(20 30 50 / 0.1);
        }
    }

    /* Off, an unlit lamp set in the panel. */
    .dot {
        width: 10px;
        height: 10px;
        margin-left: auto;
        margin-right: -1px;
        border-radius: 999px;
        background: rgb(20 30 50 / 0.16);
        box-shadow:
            inset 0 1px 1.5px rgb(10 15 30 / 0.5),
            0 1px 0 rgb(255 255 255 / 0.6);
    }

    .list button[aria-checked='true'] {
        color: var(--ac-ink);
    }

    /* On, the lamp lit amber. */
    .list button[aria-checked='true'] .dot {
        width: 10px;
        height: 10px;
        margin-right: -1px;
        background: radial-gradient(circle at 35% 35%, #fff3cf 0 18%, var(--ac-turn) 50%);
        box-shadow:
            0 0 0 1px var(--ac-turn-shade),
            0 0 5px rgb(232 169 58 / 0.7);
    }

    svg :global(.line) {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.4;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    svg :global(.fill) {
        fill: currentColor;
    }

    svg :global(.shade) {
        fill-opacity: 0.45;
        fill-rule: evenodd;
    }

    svg :global(.road) {
        fill: none;
        stroke: currentColor;
        stroke-width: 4.4;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    svg :global(.lane-line) {
        fill: none;
        stroke: var(--ac-slab);
        stroke-width: 0.9;
        stroke-dasharray: 1.6 1.6;
    }

    svg :global(.road.ghost) {
        stroke-opacity: 0.4;
    }

    .glyph {
        font-family: var(--ac-face);
        fill: currentColor;
        font-size: 8.5px;
        font-weight: 700;
    }
</style>
