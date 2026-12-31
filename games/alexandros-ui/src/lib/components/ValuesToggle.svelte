<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // Shows or hides what each province is worth on the map.
    const session = getGameSession()
</script>

<button
    type="button"
    class="toggle"
    aria-pressed={session.showValues}
    aria-label="What provinces pay"
    title="What provinces pay"
    onclick={() => session.toggleValues()}
>
    <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10.4"></circle>
        <path d="M9.2 9.4C9.5 7 14.9 6.7 14.9 10.1C14.9 12.6 11 14.2 9.1 17H15.2"></path>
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
