<script lang="ts">
    import type { Snippet } from 'svelte'
    import { fade } from 'svelte/transition'
    import { Popover } from 'flowbite-svelte'
    import { PlayerName } from '@tabletop/frontend-components'
    import { ms } from '../animators/tempo.js'
    import { getTableSession } from '../model/tableContext.svelte.js'

    // The turn header over the board: whose turn it is, or whose bids the game waits on, Undo, and the title's rules summary
    // in a popover.
    let { guide }: { guide: Snippet } = $props()

    const session = getTableSession()
    // Full screen draws a second header in its dialog; each anchors its own guide.
    const uid = $props.id()
    const headerId = `ct-header-${uid}`
    const guideId = `ct-guide-${uid}`
    const currentTurnPlayerId = $derived(session.gameState.activePlayerIds[0])
    const waitedOn = $derived(session.gameState.activePlayerIds)
    // A phone's header has room to name one player, if not at length; otherwise it says how many.
    const LONGEST_ON_PHONE = 12
    const countedOnPhone = $derived(
        waitedOn.length > 1 ||
            waitedOn.some((playerId) => session.getPlayerName(playerId).length > LONGEST_ON_PHONE)
    )
    const separator = (index: number) => (index === waitedOn.length - 1 ? 'AND' : '')
</script>

<div
    id={headerId}
    class="relative mx-2 flex h-[44px] items-center justify-between border-b border-(--ct-panel-rule) px-4 tracking-[0.08em] text-(--ct-table-ink) max-sm:h-[30px] max-sm:px-1"
>
    <div class="header-grid grid min-w-0 text-[18px] max-sm:text-[14px]">
        {#if session.isViewingHistory}
            <div in:fade={{ duration: ms(200) }} out:fade={{ duration: ms(120) }}>HISTORY</div>
        {:else if session.gameState.result}
            <div in:fade={{ duration: ms(200) }} out:fade={{ duration: ms(120) }}>END OF GAME</div>
        {:else if session.bidding && session.isMyTurn}
            <div in:fade={{ duration: ms(200) }} out:fade={{ duration: ms(120) }}>YOUR BID</div>
        {:else if session.bidding}
            <div
                in:fade={{ duration: ms(200) }}
                out:fade={{ duration: ms(120) }}
                class="flex gap-x-1.5 overflow-x-clip whitespace-nowrap"
            >
                <span>WAITING FOR</span>
                <span class={['inline-flex gap-x-1.5', countedOnPhone && 'max-sm:hidden']}
                    >{#each waitedOn as playerId, index (playerId)}{#if index > 0 && separator(index)}<span
                                >{separator(index)}</span
                            >{/if}<PlayerName
                            {playerId}
                            capitalization="uppercase"
                            additionalClasses="tracking-widest"
                        />{/each}</span
                >{#if countedOnPhone}<span class="sm:hidden"
                        >{waitedOn.length} BID{waitedOn.length === 1 ? '' : 'S'}</span
                    >{/if}
            </div>
        {:else if !session.isMyTurn && currentTurnPlayerId}
            <div
                in:fade={{ duration: ms(200) }}
                out:fade={{ duration: ms(120) }}
                class="inline-flex gap-x-1"
            >
                <PlayerName
                    playerId={currentTurnPlayerId}
                    capitalization="uppercase"
                    possessive={true}
                    additionalClasses="tracking-widest"
                />
                <span>TURN</span>
            </div>
        {:else if session.isMyTurn}
            <div in:fade={{ duration: ms(200) }} out:fade={{ duration: ms(120) }}>YOUR TURN</div>
        {/if}
    </div>

    <div class="flex items-center gap-x-2">
        <div class="header-grid grid text-[18px] max-sm:text-[14px]">
            {#if session.hasLocalSelection || session.undoableAction}
                <button type="button" onclick={() => session.undo()} class="header-button"
                    >UNDO</button
                >
            {/if}
        </div>
        <button
            type="button"
            id={guideId}
            class="guide-button"
            aria-label="Rules summary"
            title="Rules summary"
        >
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                <circle class="ring" cx="12" cy="12" r="11.25"></circle>
                <path class="mark" d="M8.9 9.3a3.1 3.1 0 1 1 4.5 2.8c-.9.45-1.4 1.05-1.4 2v.6"
                ></path>
                <circle class="dot" cx="12" cy="17.6" r="1.25"></circle>
            </svg>
        </button>
        <Popover
            reference="#{headerId}"
            classes={{ content: 'p-0 rounded-md overflow-hidden dark:border-0' }}
            placement="bottom"
            triggeredBy="#{guideId}"
            trigger="click"
            triggerDelay={0}
            offset={8}
            arrow={false}>{@render guide()}</Popover
        >
    </div>
</div>

<style>
    .header-grid > * {
        grid-area: 1 / 1;
        text-box: trim-both cap alphabetic;
    }

    .guide-button {
        display: block;
        width: 24px;
        height: 24px;
        border-radius: 999px;
        background: transparent;
    }

    .guide-button svg {
        display: block;
    }

    .guide-button .ring {
        fill: none;
        stroke: rgb(214 181 104 / 0.8);
        stroke-width: 1.5;
    }

    .guide-button .mark {
        fill: none;
        stroke: var(--ct-table-ink);
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .guide-button .dot {
        fill: var(--ct-table-ink);
    }

    .header-button {
        border-radius: 0.5rem;
        padding: 0.25rem 0.5rem;
    }

    @media (hover: hover) {
        .header-button:hover {
            background: rgb(239 230 208 / 0.1);
        }
    }

    @media (max-width: 639px) {
        .header-button {
            padding: 0.125rem 0.375rem;
        }
    }
</style>
