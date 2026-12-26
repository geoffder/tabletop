<script lang="ts">
    // The side column folded to a rail: one icon per tab that opens the column at that tab, then the
    // history controls, which scroll on a phone held sideways. Tabs first.
    import { HistoryControls, type DefaultTab } from '@tabletop/frontend-components'
    import { UserCircleSolid, ClockSolid, AnnotationSolid } from 'flowbite-svelte-icons'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    let { onopen }: { onopen: (tab: DefaultTab) => void } = $props()

    const session = getGameSession()
</script>

<div class="minoa-rail">
    <button type="button" class="minoa-rail-tab" title="Players" onclick={() => onopen('players')}>
        <UserCircleSolid size="md" aria-hidden="true" />
        <span class="sr-only">Players</span>
    </button>
    <button type="button" class="minoa-rail-tab" title="History" onclick={() => onopen('history')}>
        <ClockSolid size="md" aria-hidden="true" />
        <span class="sr-only">History</span>
    </button>
    {#if session.chatAvailable}
        <button type="button" class="minoa-rail-tab" title="Chat" onclick={() => onopen('chat')}>
            <AnnotationSolid size="md" aria-hidden="true" />
            <span class="sr-only">Chat</span>
            {#if session.hasUnreadMessages}
                <span class="minoa-rail-unread"></span>
            {/if}
        </button>
    {/if}
    <span class="minoa-rail-rule"></span>
    <HistoryControls
        orientation="vertical"
        enabledColor="text-(--minoa-ink)"
        disabledColor="text-(--minoa-ink-faint)"
        borderClass="rounded-lg border-2 border-(--minoa-panel-edge)"
        bgClass="rounded-lg bg-(--minoa-panel) shadow-sm"
    />
</div>

<style>
    .minoa-rail {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        min-height: 0;
        overflow-y: auto;
    }

    .minoa-rail-rule {
        width: 22px;
        height: 1px;
        margin: 4px 0;
        background: var(--minoa-panel-edge);
    }

    .minoa-rail-tab {
        position: relative;
        display: grid;
        place-items: center;
        flex-shrink: 0;
        width: 36px;
        height: 34px;
        border: 2px solid transparent;
        border-radius: 8px;
        color: var(--minoa-table-ink);
    }

    .minoa-rail-tab:hover {
        border-color: #b89f76;
    }

    .minoa-rail-unread {
        position: absolute;
        top: 2px;
        right: 2px;
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: #c81e1e;
    }
</style>
