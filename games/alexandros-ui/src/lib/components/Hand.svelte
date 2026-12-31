<script lang="ts">
    import { type CardId, type Emblem, EMBLEMS, emblemOf } from '@tabletop/alexandros'
    import { plural } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import type { DockAnimator } from '$lib/animators/dockAnimator.svelte.js'
    import Card from './Card.svelte'

    // The hand sorted into five piles, one for each emblem, each always in its place.
    let { animator }: { animator: DockAnimator } = $props()

    const session = getGameSession()

    const spent = $derived(new Set(session.chosenProvince?.plan?.cards ?? []))

    type Pile = {
        emblem: Emblem
        cards: readonly CardId[]
        left: number
        chosen: boolean
        press?: () => void
        label: string
    }
    const piles: readonly Pile[] = $derived(
        EMBLEMS.map((emblem) => {
            const cards = session.handOf(emblem).filter((card) => !animator.leaving.has(card))
            const [first] = cards
            const held = plural(cards.length, `${emblem} card`)
            const pile = { emblem, cards, left: cards.length, chosen: false, label: held }
            if (first === undefined || !session.choicesShown) return pile
            if (session.canMarchWith(first)) {
                const { chosenCard } = session
                return {
                    ...pile,
                    chosen: chosenCard !== undefined && cards.includes(chosenCard),
                    press: () => session.chooseMarchCard(first),
                    label: `${held}. March with one from your hand`
                }
            }
            if (session.levying && session.levyEmblems.includes(emblem)) {
                return {
                    ...pile,
                    chosen: session.levyEmblem === emblem,
                    press: () => session.chooseLevyEmblem(emblem),
                    label: `${held}. Levy taxes with one`
                }
            }
            const paying = cards.filter((card) => spent.has(card)).length
            return { ...pile, left: cards.length - paying }
        })
    )
</script>

<div class="hand" aria-label="Your hand" role="group">
    {#each piles as pile (pile.emblem)}
        {@const depth = Math.min(3, pile.cards.length)}
        <button
            type="button"
            class="pile"
            class:empty={pile.cards.length === 0}
            class:chosen={pile.chosen}
            class:ready={pile.press !== undefined}
            disabled={pile.press === undefined}
            aria-label={pile.label}
            aria-pressed={pile.press ? pile.chosen : undefined}
            onclick={pile.press}
            {@attach animator.pileAt(pile.emblem)}
        >
            {#each { length: Math.max(1, depth) }, index (index)}
                <span class="card" style:--at={depth - 1 - index}>
                    <Card emblem={emblemOf(pile.cards[0] ?? EMBLEMS.indexOf(pile.emblem) * 11)} />
                </span>
            {/each}
            {#if pile.cards.length > 0}
                <span class="count" class:paying={pile.left < pile.cards.length}>{pile.left}</span>
            {/if}
        </button>
    {/each}
</div>

<style>
    .hand {
        display: flex;
        gap: var(--sx-card-gap);
    }

    .pile {
        position: relative;
        width: var(--sx-card);
        aspect-ratio: 62 / 84;
        border-radius: 10%;
    }

    .card {
        position: absolute;
        inset: 0;
        transform: translate(calc(var(--at) * 2px), calc(var(--at) * -3px));
    }

    .empty .card {
        opacity: 0.16;
    }

    .count {
        position: absolute;
        right: -5px;
        bottom: -5px;
        min-width: 21px;
        padding: 0 5px;
        border-radius: 999px;
        background: var(--sx-slip);
        box-shadow: 0 0 0 2px var(--sx-ink);
        color: var(--sx-ink);
        font-size: 15px;
        font-weight: 700;
        line-height: 20px;
        text-align: center;
    }

    /* Fewer than are held: the rest are about to be played. */
    .count.paying {
        background: var(--sx-mark);
    }

    .ready {
        box-shadow:
            0 0 0 1px var(--sx-ink),
            0 0 0 3px var(--sx-mark);
        cursor: pointer;
    }

    .ready.chosen {
        box-shadow:
            0 0 0 1px var(--sx-ink),
            0 0 0 5px var(--sx-mark),
            0 0 0 7px var(--sx-ink);
        transform: translateY(-5px);
    }

    .pile:focus-visible {
        outline: 3px solid var(--sx-mark);
        outline-offset: 3px;
    }

    @media (hover: hover) {
        .ready:not(.chosen):hover {
            transform: translateY(-3px);
        }
    }
</style>
