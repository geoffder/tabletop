<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { FLYER_WIDTH } from '$lib/animators/cardFlights.svelte.js'
    import HandCard from './HandCard.svelte'

    // Cards on their way between the hand, the piles and the board, over everything on the table.
    const session = getGameSession()
    const flights = session.cardFlights
</script>

<div class="flights" aria-hidden="true">
    {#each flights.flying as flight (flight.key)}
        <div
            class="flyer"
            style:--gn-card-width="{FLYER_WIDTH}px"
            {@attach flights.flyer(flight.key)}
        >
            <HandCard
                cardId={flight.cardId}
                plain={session.plainFaces}
                pipNames={session.pipNames}
            />
        </div>
    {/each}
</div>

<style>
    .flights {
        position: fixed;
        inset: 0;
        z-index: 60;
        pointer-events: none;
        overflow: hidden;
    }

    .flyer {
        position: absolute;
        top: 0;
        left: 0;
        transform-origin: 50% 50%;
        will-change: transform;
        --gn-card-shadow: 0 10px 18px -4px rgb(0 0 0 / 0.55);
    }
</style>
