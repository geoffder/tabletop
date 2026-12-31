<script lang="ts">
    import { untrack } from 'svelte'
    import { emblemOf } from '@tabletop/alexandros'
    import type { DockAnimator } from '$lib/animators/dockAnimator.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Card from './Card.svelte'

    // Beside the prompt, the card chosen to march or levy taxes with, until it is played. A press
    // puts it back.
    let { animator }: { animator: DockAnimator } = $props()

    const session = getGameSession()
    const { fromHome, toHome } = untrack(() => animator)
    // Taking no room, but still where a card put back leaves from.
    const idle = $derived(!session.canMarch && !session.levying)
    const cards = $derived(animator.inPlay === undefined ? [] : [animator.inPlay])
</script>

<div
    class="place"
    class:idle
    class:waiting={session.canMarch && session.choicesShown}
    {@attach animator.playAt}
>
    {#each cards as cardId (cardId)}
        <button
            type="button"
            class="card"
            aria-label={`Put the ${emblemOf(cardId)} back`}
            in:fromHome={cardId}
            out:toHome={cardId}
            onclick={() => session.putBack()}
        >
            <Card emblem={emblemOf(cardId)} />
        </button>
    {/each}
</div>

<style>
    .place {
        position: relative;
        flex-shrink: 0;
        width: var(--sx-play, var(--sx-card));
        aspect-ratio: 62 / 84;
        border-radius: 10%;
    }

    /* It lies over the prompt then, so presses go through it. */
    .idle {
        position: absolute;
        z-index: 4;
        pointer-events: none;
    }

    /* A card has to be laid here first. */
    .waiting {
        outline: 2px dashed rgb(29 21 18 / 0.5);
        outline-offset: -2px;
    }

    .card {
        position: absolute;
        inset: 0;
        z-index: 4;
        border-radius: 10%;
        box-shadow: 0 3px 8px rgb(29 21 18 / 0.55);
        cursor: pointer;
    }

    .card:focus-visible {
        outline: 3px solid var(--sx-mark);
        outline-offset: 2px;
    }
</style>
