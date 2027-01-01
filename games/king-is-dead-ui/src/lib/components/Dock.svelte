<script lang="ts">
    import { untrack } from 'svelte'
    import { CardAnimator } from '$lib/animators/cardAnimator.svelte.js'
    import { CARD_NAMES } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import CardFace from './CardFace.svelte'
    import Hand from './Hand.svelte'
    import Power from './Power.svelte'
    import Prompt from './Prompt.svelte'

    // Under the map, or down its side where the screen is wide: a scroll that says what to do, with
    // the card last played beside it, and your hand.
    let { side = false, low = false }: { side?: boolean; low?: boolean } = $props()

    const session = getGameSession()
    const animator = untrack(() => new CardAnimator(session))
    const roomy = $derived(side && !low)
</script>

<div class="dock" class:side class:roomy class:low {@attach animator.attach}>
    <div class="scroll" class:over={session.gameState.result !== undefined}>
        <span class="rod" aria-hidden="true"></span>
        <div class="sheet">
            <span
                class="latest"
                class:empty={!animator.played || session.gameState.result !== undefined}
                {@attach animator.placeAt}
            >
                {#if animator.played}
                    <span title={`${CARD_NAMES[animator.played]}, the latest card played`}
                        ><CardFace card={animator.played} /></span
                    >
                {/if}
            </span>
            <Prompt {roomy} />
        </div>
        <span class="rod" aria-hidden="true"></span>
    </div>
    {#if session.hand && (session.hand.length > 0 || !side)}
        <div class="yours"><Hand hand={session.hand} {animator} laidOut={side} /></div>
    {/if}
    {#if roomy}<Power />{/if}
</div>

<style>
    .dock {
        --kd-card: clamp(44px, 14.2cqw, 62px);
        position: relative;
        display: flex;
        flex-direction: column;
        container: dock / inline-size;
        color: var(--kd-ink);
        font-family: var(--kd-face);
    }

    /* A strip of vellum between two rods, unrolled across the foot of the map. */
    .scroll {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: stretch;
        margin: 4px 6px 0;
    }

    .rod {
        position: relative;
        flex-shrink: 0;
        width: 10px;
        margin-block: -3px;
        border-radius: 5px;
        background: linear-gradient(90deg, #a5834c, #f6eaca 45%, #b08e57);
        box-shadow: 0 0 0 1.2px #4a3423;
    }

    .rod::before,
    .rod::after {
        content: '';
        position: absolute;
        left: 2px;
        width: 6px;
        height: 5px;
        border-radius: 2px;
        background: #b9634a;
        box-shadow: 0 0 0 1.2px #4a3423;
    }

    .rod::before {
        top: -4px;
    }

    .rod::after {
        bottom: -4px;
    }

    .sheet {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 9px;
        min-width: 0;
        height: 58px;
        padding: 2px 9px;
        background: var(--kd-paper);
        box-shadow:
            inset 9px 0 9px -7px rgb(74 52 35 / 0.45),
            inset -9px 0 9px -7px rgb(74 52 35 / 0.45),
            0 0 0 1.2px #4a3423;
    }

    /* Nothing is left to hold the map still for, and the ending is told in full. */
    .over .sheet {
        height: auto;
        min-height: 58px;
        padding-block: 6px;
    }

    .latest {
        flex-shrink: 0;
        width: 35px;
        height: 46px;
    }

    .latest.empty {
        display: none;
    }

    .yours {
        padding: 8px 6px 0;
    }

    @container dock (min-width: 560px) {
        .sheet {
            height: 62px;
            padding-inline: 16px;
        }

        .latest {
            width: 41px;
            height: 54px;
        }
    }

    /* Down the side of the map. */
    .side {
        height: 100%;
        overflow-y: auto;
        overflow-x: hidden;
    }

    .roomy {
        gap: 20px;
        padding: 10px 4px 12px;
    }

    .roomy .scroll {
        flex-direction: column;
        margin: 8px 12px 0;
    }

    .roomy .rod {
        width: auto;
        height: 13px;
        margin: 0 -8px;
        background: linear-gradient(#a5834c, #f6eaca 45%, #b08e57);
    }

    .roomy .rod::before,
    .roomy .rod::after {
        top: 3px;
        bottom: auto;
        width: 6px;
        height: 7px;
    }

    .roomy .rod::before {
        left: -5px;
    }

    .roomy .rod::after {
        right: -5px;
        left: auto;
    }

    .roomy .sheet {
        flex: none;
        gap: 14px;
        height: 176px;
        padding: 12px 16px;
        box-shadow:
            inset 0 10px 10px -8px rgb(74 52 35 / 0.45),
            inset 0 -10px 10px -8px rgb(74 52 35 / 0.45),
            0 0 0 1.2px #4a3423;
    }

    .roomy .latest {
        width: 92px;
        height: 121px;
    }

    /* Two rows of four. */
    .roomy .yours {
        --kd-card: calc((100cqw - 48px) / 4);
        padding: 0 8px;
    }

    @media (max-height: 760px) {
        .roomy {
            gap: 13px;
        }

        .roomy .sheet {
            height: 158px;
        }
    }

    .roomy .over .sheet {
        height: auto;
        min-height: 158px;
    }

    /* A phone held sideways has little height for anything. */
    .low .sheet {
        height: 62px;
    }

    .low .yours {
        --kd-card: 52px;
        padding-top: 10px;
    }
</style>
