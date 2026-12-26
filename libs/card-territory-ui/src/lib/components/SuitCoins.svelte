<script lang="ts" generics="S extends string">
    import type { CoinFace } from '../board/icons.js'
    import PowerCoin from './PowerCoin.svelte'

    // The suits a wild power could be used as, each its coin, in place of the wild coin beside the
    // card's name: one is chosen before anything on the board, and any other in its place until
    // the power is used. A suit with nothing to do now is dimmed.
    let {
        suits,
        chosen,
        onchoose
    }: {
        suits: readonly { suit: S; face: CoinFace; name: string; usable: boolean }[]
        chosen: S | undefined
        onchoose: (suit: S) => void
    } = $props()
</script>

<span class="suits" role="group" aria-label="Use it as">
    {#each suits as { suit, face, name, usable } (suit)}
        <button
            type="button"
            aria-label={name}
            title={name}
            aria-pressed={chosen === suit}
            disabled={!usable}
            onclick={() => onchoose(suit)}
        >
            <svg viewBox="-13 -13 26 26" aria-hidden="true"><PowerCoin kind={face} /></svg>
        </button>
    {/each}
</span>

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
</style>
