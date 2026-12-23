<script lang="ts" module>
    import type { PyramidSize } from '@tabletop/card-territory'
    import type { PyramidColor } from '../board/pyramid.js'

    // What a choice leaves, pictured on a phone in place of its words: what a sword leaves of
    // the pyramid it attacks, or the one a power adds, in the colour it adds (`words` naming it
    // in a sentence of several added).
    export type ChoicePicture = {
        color: PyramidColor
        size: PyramidSize
        destroyed: boolean
        words?: string
    }

    export type PicturedChoice = { key: string; label: string; picture?: ChoicePicture }
</script>

<script lang="ts">
    import PyramidGlyph from './PyramidGlyph.svelte'

    // The choices a power offers on its target, as buttons in the action panel. On a phone, the
    // pyramid each leaves, so the choices and the buttons to pass on keep to one line; kept
    // together, as one row of what could be. Several pyramids added (`creating`) are one
    // sentence, their buttons naming only the size and colour: add a [small red] or a [small
    // blue] pyramid.
    let {
        choices,
        creating = false,
        onchoose
    }: {
        choices: readonly PicturedChoice[]
        creating?: boolean
        onchoose: (key: string) => void
    } = $props()

    const pictured = $derived(choices.filter((choice) => choice.picture !== undefined))
    const plain = $derived(choices.filter((choice) => choice.picture === undefined))

    // The words before each of them: "a", then ", a", and before the last "or a" (", or a" after
    // two or more).
    function before(index: number, count: number): string {
        if (index === 0) return 'add a'
        if (index < count - 1) return ', a'
        return count > 2 ? ', or a' : ' or a'
    }
</script>

{#if pictured.length > 0}
    <span class="pictured">
        {#each pictured as choice, index (choice.key)}
            {@const picture = choice.picture}
            {#if picture}
                {#if creating}{before(index, pictured.length)}{/if}
                <button
                    type="button"
                    class="inline pictured-choice"
                    aria-label={choice.label}
                    title={choice.label}
                    onclick={() => onchoose(choice.key)}
                >
                    <span class="word">{creating ? picture.words : choice.label}</span>
                    <PyramidGlyph
                        color={picture.color}
                        size={picture.size}
                        destroyed={picture.destroyed}
                    />
                </button>
            {/if}
        {/each}
        <!-- Unsaid on a phone, where the buttons picture the pyramids. -->
        {#if creating}<span class="noun">pyramid</span>{/if}
    </span>
{/if}
{#each plain as choice (choice.key)}
    <button type="button" class="inline" onclick={() => onchoose(choice.key)}>{choice.label}</button
    >
{/each}

<style>
    /* The pyramids the choices leave, kept on one line together. */
    .pictured {
        white-space: nowrap;
    }

    .pictured > :global(.inline) {
        display: inline-flex;
        vertical-align: middle;
    }

    .pictured .inline.pictured-choice {
        display: inline-flex;
        align-items: center;
    }

    .pictured .inline.pictured-choice :global(.glyph) {
        display: none;
    }

    @media (max-width: 639px) {
        .pictured .inline.pictured-choice {
            padding: 1px 9px;
        }

        .pictured .inline.pictured-choice .word {
            display: none;
        }

        .pictured .noun {
            display: none;
        }

        .pictured .inline.pictured-choice :global(.glyph) {
            display: block;
        }
    }
</style>
