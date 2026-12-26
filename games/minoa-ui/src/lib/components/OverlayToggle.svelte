<script lang="ts">
    import type { Snippet } from 'svelte'

    // A text glyph, or an icon drawn by the caller. The hint, shown on hover, says what a press
    // does now.
    let {
        glyph,
        label,
        hint,
        pressed,
        onToggle,
        children
    }: {
        glyph?: string
        label: string
        hint: string
        pressed: boolean
        onToggle: () => void
        children?: Snippet
    } = $props()
</script>

<button
    type="button"
    class="toggle"
    aria-pressed={pressed}
    title={hint}
    aria-label={label}
    onclick={onToggle}
>
    <span class="glyph"
        >{#if children}{@render children()}{:else}{glyph}{/if}</span
    >
</button>

<style>
    .toggle {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 30px;
        min-width: 30px;
        padding: 3px 4px;
        border-radius: 999px;
        background: var(--minoa-card);
        box-shadow:
            inset 0 0 0 1px var(--minoa-card-rule),
            0 1px 3px rgb(60 45 25 / 0.2);
        color: var(--minoa-card-quiet);
        font-size: 11px;
    }

    .glyph {
        display: flex;
        align-items: center;
        min-height: 17px;
        padding: 1px 5px;
        border-radius: 6px;
        border: 1px solid currentColor;
        font-weight: 700;
        letter-spacing: 0;
    }

    .glyph :global(.line) {
        fill: none;
        stroke: currentColor;
        stroke-width: 1.5;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .toggle[aria-pressed='true'] {
        color: var(--minoa-card-ink);
        box-shadow:
            inset 0 0 0 1.5px var(--minoa-link),
            0 1px 3px rgb(60 45 25 / 0.2);
    }

    /* Only where a pointer really hovers: on touch, a tap would leave the hover stuck on. */
    @media (hover: hover) {
        .toggle:hover {
            background: #ffffff;
        }
    }

    /* On the stone table, a basalt slab like the zoom box and the history bar, its mark pale;
       pressed, the mark is filled pale. */
    :global(.minoa-table[data-minoa-panels='stone']) .toggle {
        height: 34px;
        min-width: 38px;
        padding: 4px 6px 7px;
        border-radius: 8px;
        background: linear-gradient(#5d5d64, #45454b);
        box-shadow:
            inset 0 -4px 0 #2e2e33,
            0 2px 4px rgb(30 30 35 / 0.3);
        color: #c9c5bd;
    }

    :global(.minoa-table[data-minoa-panels='stone']) .toggle[aria-pressed='true'] {
        color: #2e2e33;
    }

    :global(.minoa-table[data-minoa-panels='stone']) .toggle[aria-pressed='true'] .glyph {
        border-color: #f2efe8;
        background: #f2efe8;
    }

    @media (hover: hover) {
        :global(.minoa-table[data-minoa-panels='stone']) .toggle:hover {
            background: linear-gradient(#6a6a72, #50505a);
        }
    }
</style>
