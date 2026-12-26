<script lang="ts">
    import type { Snippet } from 'svelte'
    import { holdTallest } from './holdTallest.js'

    // The action panel over the board: the title's prompt and its buttons as one run of text, the
    // buttons following its last words on their line where there is room, held at the tallest it
    // has been so the board below never moves as the prompt changes. Inside it a title uses the
    // shared classes: `inline` for a button (`quiet` for one that passes), `name` for a card's
    // name, `coin` for a power's coin, `note` for an aside, `choices` for a row of choices,
    // `wide-only` for what a phone shows elsewhere or not at all.
    let { children }: { children: Snippet } = $props()
</script>

<div class="panel" {@attach holdTallest}>
    <div class="live">
        {@render children()}
    </div>
</div>

<style>
    /* The prompt and its buttons as one run of text. */
    .live {
        display: block;
    }

    .panel {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 4px 8px;
        min-height: 40px;
        padding: 0 16px;
        text-align: center;
        font-size: 17px;
        letter-spacing: 0.02em;
        color: var(--ct-table-ink);
    }

    .panel :global(.name) {
        font-weight: 600;
        color: var(--ct-gold);
    }

    .panel :global(.coin) {
        display: inline-block;
        width: 24px;
        height: 24px;
        vertical-align: -6px;
    }

    /* Inline, so each button wraps on its own after the prompt's words. */
    .panel :global(.choices) {
        display: inline;
    }

    .panel :global(.choices > *) {
        display: inline-block;
        margin: 3px 0;
        vertical-align: middle;
    }

    /* Always the prompt's last words, so it wraps whole rather than splitting across lines. */
    .panel :global(.note) {
        font-size: 0.85em;
        color: var(--ct-table-ink-quiet);
        white-space: nowrap;
    }

    .panel :global(.inline) {
        padding: 0 8px;
        margin-left: 2px;
        border: 1px solid rgb(214 181 104 / 0.8);
        border-radius: 8px;
        font-size: inherit;
        font-weight: 600;
        color: inherit;
        background: transparent;
    }

    .panel :global(.inline.quiet) {
        border-color: rgb(239 230 208 / 0.4);
        font-weight: 500;
    }

    /* Pressed once, and waiting for the press that does it. */
    .panel :global(.inline.armed) {
        border-color: var(--ct-target);
        background: rgb(255 179 71 / 0.18);
    }

    .panel :global(.inline:disabled) {
        opacity: 0.45;
    }

    @media (hover: hover) {
        .panel :global(.inline:hover:not(:disabled)) {
            background: rgb(239 230 208 / 0.1);
        }
    }

    .panel :global(.inline:active:not(:disabled)) {
        background: rgb(239 230 208 / 0.1);
    }

    @media (max-width: 639px) {
        .panel {
            min-height: 2lh;
            font-size: 14px;
            padding: 0 8px;
        }

        .panel :global(.wide-only) {
            display: none;
        }
    }
</style>
