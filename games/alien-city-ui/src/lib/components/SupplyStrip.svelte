<script lang="ts">
    import { GUILDS, StructureKind, TOWER_GUILDS } from '@tabletop/alien-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { structureKey } from '$lib/model/session.svelte.js'
    import StructureIcon from './StructureIcon.svelte'

    // The supply of the builder seen from: yours, or the builder to act's when you watch. On your
    // turn to build, each kind left is a choice; one that fits no lot now is shown spent.
    const session = getGameSession()

    const owner = $derived(session.myPlayer?.id ?? session.gameState.activePlayerIds[0])
    const kinds = [
        ...TOWER_GUILDS.map((guild) => ({ kind: StructureKind.Tower, guild })),
        ...GUILDS.map((guild) => ({ kind: StructureKind.Dome, guild }))
    ]
    const items = $derived.by(() => {
        if (owner === undefined) return []
        const unbuilt = session.gameState.unbuilt(owner)
        return kinds.map(({ kind, guild }) => {
            const key = structureKey(kind, guild)
            const choice = session.choices.find((candidate) => candidate.key === key)
            return {
                key,
                kind,
                guild,
                left: unbuilt.filter((piece) => piece.kind === kind && piece.guild === guild)
                    .length,
                choosable: choice !== undefined && choice.lots.length > 0
            }
        })
    })
    const capsLeft = $derived(owner === undefined ? 0 : session.gameState.unusedCaps(owner).length)
    const side = $derived(owner === undefined ? undefined : session.sideOf(owner))
</script>

<div class="strip" role="toolbar" aria-label="Your supply">
    {#each items as item (item.key)}
        <button
            type="button"
            class="item"
            class:chosen={session.chosen?.key === item.key && session.canBuild}
            class:spent={item.left === 0}
            disabled={!item.choosable}
            aria-label="{item.left} {item.guild} {item.kind}{item.left === 1 ? '' : 's'}"
            aria-pressed={session.chosen?.key === item.key}
            onclick={() => session.chooseStructure(item.key)}
        >
            <StructureIcon kind={item.kind} color={item.guild} size={22} />
            <span class="count">{item.left}</span>
        </button>
        {#if item.kind === StructureKind.Tower && item.guild === 'green'}
            <span class="rule"></span>
        {/if}
    {/each}
    {#if side}
        <span class="rule"></span>
        <span class="caps" aria-label="{capsLeft} caps left">
            <StructureIcon kind="cap" color={side} size={20} />
            <span class="count">{capsLeft}</span>
        </span>
    {/if}
</div>

<style>
    .strip {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 2px;
        height: 38px;
        padding: 0 8px 4px;
    }

    .item,
    .caps {
        display: flex;
        align-items: center;
        gap: 1px;
        height: 32px;
        padding: 0 5px 0 3px;
        border-radius: 8px;
        font-family: var(--ac-face);
        font-size: 15px;
        font-weight: 600;
        color: var(--ac-ink);
    }

    .item:disabled {
        cursor: default;
    }

    .item:not(:disabled) {
        background: var(--ac-panel-inset);
        box-shadow: inset 0 0 0 1px var(--ac-panel-rule);
    }

    .item.chosen {
        box-shadow:
            inset 0 0 0 2px var(--ac-turn),
            0 0 6px rgb(232 169 58 / 0.55);
    }

    .item.spent {
        opacity: 0.35;
    }

    @media (hover: hover) {
        .item:not(:disabled):hover {
            background: var(--ac-panel-hover);
        }
    }

    .count {
        min-width: 1ch;
        font-variant-numeric: tabular-nums;
    }

    .rule {
        width: 1px;
        height: 22px;
        margin: 0 4px;
        background: var(--ac-panel-rule);
    }

    @media (max-width: 400px) {
        .strip {
            gap: 0;
            padding: 0 4px 4px;
        }

        .item,
        .caps {
            padding: 0 3px 0 1px;
            font-size: 14px;
        }

        .rule {
            margin: 0 2px;
        }
    }
</style>
