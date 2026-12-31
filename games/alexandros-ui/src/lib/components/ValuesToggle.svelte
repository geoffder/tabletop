<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // Shows or hides what each province is worth on the map.
    const session = getGameSession()
</script>

<button
    type="button"
    class="toggle"
    aria-pressed={session.showValues}
    aria-label="Province values"
    title="Province values"
    onclick={() => session.toggleValues()}
>
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 1.8L22.4 20.4H1.6Z"></path>
        <path d="M9.6 11.6C9.8 10 14.3 9.7 14.3 12.1C14.3 13.8 11.2 14.9 9.6 17H14.6"></path>
        {#if !session.showValues}<path d="M3 3L21 21.6"></path>{/if}
    </svg>
</button>

<style>
    .toggle {
        display: grid;
        place-items: center;
        width: 30px;
        height: 30px;
        opacity: 0.6;
    }

    .toggle[aria-pressed='true'] {
        opacity: 1;
    }

    svg {
        width: 25px;
        height: 25px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.7;
        stroke-linecap: round;
        stroke-linejoin: round;
    }
</style>
