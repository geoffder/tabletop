<script lang="ts">
    import { ms } from '$lib/animators/tempo.js'
    import { fade } from 'svelte/transition'
    import { Popover } from 'flowbite-svelte'
    import { PlayerName } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import PowerGuide from './PowerGuide.svelte'
    import {
        INDEX_FEET,
        INDEX_FILLS,
        INDEX_OUTLINES,
        indexLook
    } from '$lib/board/indexLook.svelte.js'

    const session = getGameSession()
    // Full screen draws a second header in its dialog; each anchors its own guide.
    const uid = $props.id()
    const headerId = `gn-header-${uid}`
    const guideId = `gn-guide-${uid}`
    const currentTurnPlayerId = $derived(session.gameState.activePlayerIds[0])
</script>

<div
    id={headerId}
    class="relative mx-2 flex h-[44px] items-center justify-between border-b border-(--gn-panel-rule) px-4 tracking-[0.08em] text-(--gn-table-ink) max-sm:h-[30px] max-sm:px-1"
>
    <div class="header-grid grid text-[18px] max-sm:text-[14px]">
        {#if session.isViewingHistory}
            <div in:fade={{ duration: ms(200) }} out:fade={{ duration: ms(120) }}>HISTORY</div>
        {:else if session.gameState.result}
            <div in:fade={{ duration: ms(200) }} out:fade={{ duration: ms(120) }}>END OF GAME</div>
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
        {#if session.isDeveloperHarness && session.cornerIndices && !session.plainFaces}
            <!-- The dev harness's trial of the corner numbers' looks (board/indexLook). -->
            <div class="index-trial">
                <select aria-label="Corner number colour" bind:value={indexLook.fill}>
                    {#each INDEX_FILLS as option (option.value)}
                        <option value={option.value}>{option.label}</option>
                    {/each}
                </select>
                <select aria-label="Corner number outline" bind:value={indexLook.outline}>
                    {#each INDEX_OUTLINES as option (option.value)}
                        <option value={option.value}>{option.label}</option>
                    {/each}
                </select>
                <select aria-label="Bottom corner number" bind:value={indexLook.foot}>
                    {#each INDEX_FEET as option (option.value)}
                        <option value={option.value}>{option.label}</option>
                    {/each}
                </select>
            </div>
        {/if}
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
            arrow={false}><PowerGuide /></Popover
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
        stroke: var(--gn-table-ink);
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .guide-button .dot {
        fill: var(--gn-table-ink);
    }

    .index-trial {
        display: flex;
        gap: 4px;
        letter-spacing: normal;
    }

    .index-trial select {
        padding: 1px 18px 1px 4px;
        border: 1px solid rgb(214 181 104 / 0.5);
        border-radius: 4px;
        background-color: var(--gn-panel);
        background-position: right 2px center;
        color: var(--gn-table-ink);
        font-size: 11px;
        line-height: 1.2;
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
