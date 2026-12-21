<script lang="ts">
    import type { Attachment } from 'svelte/attachments'
    import { COIN_SIZES, COIN_THICKNESSES, coinLook } from '$lib/board/coinLook.svelte.js'

    // Temporary, in the dev harness only: the coins' trial sizes and thicknesses, beside the view
    // menu's opener.
    let open = $state(false)
    const closeOnTapOff: Attachment<HTMLElement> = (node) => {
        const tap = (event: PointerEvent) => {
            if (!(event.target instanceof Node) || !node.contains(event.target)) open = false
        }
        const key = (event: KeyboardEvent) => {
            if (event.key === 'Escape') open = false
        }
        document.addEventListener('pointerdown', tap)
        document.addEventListener('keydown', key)
        return () => {
            document.removeEventListener('pointerdown', tap)
            document.removeEventListener('keydown', key)
        }
    }
    const THICKNESS_NAMES = ['Flat', 'Thin', 'Medium', 'Thick']
</script>

<div class="coin-menu" {@attach closeOnTapOff}>
    <button
        type="button"
        class="opener"
        aria-label="Coin trials"
        aria-haspopup="true"
        aria-expanded={open}
        onclick={() => (open = !open)}
    >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path
                d="M2.5 7 V9 A5.5 3.2 0 0 0 13.5 9 V7"
                fill="none"
                stroke="currentColor"
                stroke-width="1.3"
            ></path>
            <ellipse
                cx="8"
                cy="7"
                rx="5.5"
                ry="3.2"
                fill="none"
                stroke="currentColor"
                stroke-width="1.3"
            ></ellipse>
        </svg>
    </button>
    {#if open}
        <div class="panel">
            <div class="title">Coin size</div>
            <div class="row" role="radiogroup" aria-label="Coin size">
                {#each COIN_SIZES as size (size)}
                    <button
                        type="button"
                        role="radio"
                        aria-checked={coinLook.size === size}
                        onclick={() => (coinLook.size = size)}>{size}×</button
                    >
                {/each}
            </div>
            <div class="title">Coin thickness</div>
            <div class="row" role="radiogroup" aria-label="Coin thickness">
                {#each COIN_THICKNESSES as thickness, index (thickness)}
                    <button
                        type="button"
                        role="radio"
                        aria-checked={coinLook.thickness === thickness}
                        onclick={() => (coinLook.thickness = thickness)}
                        >{THICKNESS_NAMES[index]}</button
                    >
                {/each}
            </div>
        </div>
    {/if}
</div>

<style>
    .coin-menu {
        position: absolute;
        right: 42px;
        bottom: 40px;
        z-index: 10;
        pointer-events: auto;
    }

    .opener {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 32px;
        border: 2px dashed rgb(202 138 4);
        border-radius: 8px;
        background: rgb(0 0 0 / 0.7);
        color: rgb(250 204 21);
    }

    .panel {
        position: absolute;
        right: 0;
        bottom: calc(100% + 4px);
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 6px;
        border: 2px dashed rgb(202 138 4);
        border-radius: 8px;
        background: rgb(0 0 0 / 0.85);
        color: rgb(209 213 219);
        font-size: 13px;
        white-space: nowrap;
    }

    .title {
        padding: 0 2px;
        color: rgb(156 163 175);
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.04em;
    }

    .row {
        display: flex;
        gap: 4px;
    }

    .row button {
        padding: 4px 8px;
        border: 1px solid rgb(75 85 99);
        border-radius: 5px;
    }

    .row button[aria-checked='true'] {
        border-color: rgb(250 204 21);
        color: white;
        background: rgb(250 204 21 / 0.15);
    }
</style>
