<script lang="ts">
    import type { Snippet } from 'svelte'
    import type { SuitOption } from '../model/tableSession.svelte.js'
    import PowerCoin from './PowerCoin.svelte'

    // The suits a wild power could be used as, each its coin, in place of the wild coin beside the
    // card's name: one is chosen before anything on the board, and any other in its place until
    // the power is used. A suit with nothing to do now is dimmed.
    let {
        suits,
        skip
    }: {
        suits: readonly SuitOption[]
        // The button to pass, which stands beside the suits on a phone, leaving the line below to
        // the prompt and its choices. A title drawing it among its choices too marks that one
        // `wide-only`.
        skip?: Snippet
    } = $props()
</script>

<span class="suits" role="group" aria-label="Use it as">
    {#each suits as { face, name, usable, chosen, choose } (face)}
        <button
            type="button"
            aria-label={name}
            title={name}
            aria-pressed={chosen}
            disabled={!usable}
            onclick={choose}
        >
            <svg viewBox="-13 -13 26 26" aria-hidden="true"><PowerCoin kind={face} /></svg>
        </button>
    {/each}
</span>
{#if skip}<span class="beside">{@render skip()}</span><span class="live-line"></span>{/if}

<style>
    .suits {
        display: inline-flex;
        gap: 4px;
        margin: 0 4px;
        vertical-align: middle;
    }

    button {
        display: flex;
        padding: 2px;
        border: 2px solid var(--ct-mark);
        border-radius: 999px;
    }

    button:disabled {
        border-color: transparent;
        opacity: 0.3;
    }

    .suits:has([aria-pressed='true']) button:not(:disabled) {
        border-color: rgb(214 181 104 / 0.45);
    }

    .suits button[aria-pressed='true']:not(:disabled) {
        border-color: var(--ct-target);
    }

    svg {
        display: block;
        width: 24px;
        height: 24px;
    }

    @media (hover: hover) {
        button:hover:not(:disabled) {
            background: rgb(239 230 208 / 0.15);
        }
    }

    .beside {
        display: none;
    }

    @media (max-width: 639px) {
        .beside {
            display: inline;
        }

        .beside::after {
            content: '\A';
            white-space: pre;
        }

        /* The line below is as tall as its choices will be, so the board stays put as they come. */
        .live-line {
            display: inline-block;
            height: 34px;
            vertical-align: middle;
        }
    }
</style>
