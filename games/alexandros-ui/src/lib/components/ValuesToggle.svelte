<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Coin from './Coin.svelte'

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
    <Coin value={2} size={25} />
    {#if !session.showValues}<i></i>{/if}
</button>

<style>
    .toggle {
        position: relative;
        display: grid;
        place-items: center;
        width: 30px;
        height: 30px;
        opacity: 0.6;
    }

    .toggle[aria-pressed='true'] {
        opacity: 1;
    }

    /* Struck out while they are hidden. */
    i {
        position: absolute;
        width: 31px;
        height: 2.5px;
        border-radius: 2px;
        background: var(--sx-slip);
        transform: rotate(45deg);
    }
</style>
