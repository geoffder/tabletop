<script lang="ts">
    import { PlayerName } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const session = getGameSession()
    const currentTurnPlayerId = $derived(session.gameState.activePlayerIds[0])
</script>

<div
    class="mx-2 flex h-[44px] items-center justify-between border-b border-(--ct-panel-rule) px-4 tracking-[0.08em] text-(--ct-ink) max-sm:h-[30px] max-sm:px-1"
>
    <div class="text-[18px] max-sm:text-[14px]">
        {#if session.isViewingHistory}
            HISTORY
        {:else if session.gameState.result}
            END OF GAME
        {:else if session.isMyTurn}
            YOUR TURN
        {:else if currentTurnPlayerId}
            <span class="inline-flex gap-x-1">
                <PlayerName
                    playerId={currentTurnPlayerId}
                    capitalization="uppercase"
                    possessive={true}
                    additionalClasses="tracking-widest"
                />
                <span>TURN</span>
            </span>
        {/if}
    </div>
    <div class="text-[18px] max-sm:text-[14px]">
        {#if session.hasLocalSelection || session.undoableAction}
            <button
                type="button"
                class="rounded-lg px-2 py-1 hover:bg-(--ct-panel-hover)"
                onclick={() => session.undo()}>UNDO</button
            >
        {/if}
    </div>
</div>
