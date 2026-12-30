<script lang="ts">
    import { GUILDS, StructureKind, TOWER_GUILDS } from '@tabletop/alien-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { structureKey } from '$lib/model/session.svelte.js'
    import PieceIcon from './PieceIcon.svelte'

    // The supply of the builder seen from: yours, or the builder to act's when you watch, each kind
    // a tile glazed as its guild's lots are, the piece in its well and how many are left on a
    // badge. On your turn to build, each kind left is a choice; one that fits no lot now is faded.
    // The caps left close the row.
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
            data-guild={item.guild}
            disabled={!item.choosable}
            aria-label="{item.left} {item.guild} {item.kind}{item.left === 1 ? '' : 's'}"
            aria-pressed={session.chosen?.key === item.key}
            onclick={() => session.chooseStructure(item.key)}
        >
            <PieceIcon kind={item.kind} color={item.guild} height={44} />
            <span class="count">{item.left}</span>
        </button>
        {#if item.kind === StructureKind.Tower && item.guild === 'green'}
            <span class="rule"></span>
        {/if}
    {/each}
    {#if side}
        <span class="rule"></span>
        <span class="caps" class:spent={capsLeft === 0} aria-label="{capsLeft} caps left">
            <PieceIcon kind="cap" color={side} height={44} rim />
            <span class="count">{capsLeft}</span>
        </span>
    {/if}
</div>

<style>
    .strip {
        --tile: 54px;
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        justify-content: center;
        gap: 12px 7px;
        padding: 4px 2px 9px;
    }

    .item,
    .caps {
        --glaze: var(--ac-glaze-black);
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: var(--tile);
        height: var(--tile);
        flex-shrink: 0;
        border-radius: 10px;
        font-family: var(--ac-face);
        /* The piece stands in a well of the tile, under the light the board's lots have. */
        background:
            radial-gradient(
                circle at 50% 60%,
                rgb(0 0 0 / 0.2) 0 31%,
                rgb(0 0 0 / 0.07) 34%,
                transparent 38%
            ),
            linear-gradient(rgb(255 255 255 / 0.45), rgb(255 255 255 / 0) 55%), var(--glaze);
        box-shadow:
            inset 0 1px 0 rgb(255 255 255 / 0.65),
            inset 0 -3px 4px rgb(0 0 0 / 0.2),
            0 0 0 2px #2b2f38,
            0 3px 0 2px #101217;
    }

    .item[data-guild='red'] {
        --glaze: var(--ac-glaze-red);
    }

    .item[data-guild='blue'] {
        --glaze: var(--ac-glaze-blue);
    }

    .item[data-guild='green'] {
        --glaze: var(--ac-glaze-green);
    }

    .caps {
        --glaze: #5a6070;
    }

    .item :global(.piece-icon),
    .caps :global(.piece-icon) {
        width: auto;
        height: calc(var(--tile) * 0.74);
    }

    .item:disabled {
        cursor: default;
        opacity: 0.45;
    }

    .item.spent,
    .caps.spent {
        opacity: 0.22;
    }

    /* The structure chosen to build lifts from the row, ringed in amber. */
    .item.chosen {
        transform: translateY(-4px);
        box-shadow:
            inset 0 1px 0 rgb(255 255 255 / 0.65),
            inset 0 -3px 4px rgb(0 0 0 / 0.2),
            0 0 0 3px var(--ac-turn),
            0 4px 0 3px var(--ac-turn-shade),
            0 0 18px 4px rgb(240 181 74 / 0.5);
    }

    @media (hover: hover) {
        .item:not(:disabled):not(.chosen):hover {
            transform: translateY(-2px);
        }
    }

    .count {
        position: absolute;
        right: -6px;
        bottom: -6px;
        min-width: 23px;
        height: 23px;
        padding: 0 5px;
        border-radius: 999px;
        background: #161a24;
        color: #fff;
        font-size: 13px;
        font-weight: 700;
        line-height: 23px;
        text-align: center;
        font-variant-numeric: tabular-nums;
        box-shadow: 0 0 0 2px #e3e8f2;
    }

    .rule {
        width: 6px;
    }

    /* A row of eight across a phone. */
    @media (max-width: 639px) {
        .strip {
            --tile: min(50px, calc((100vw - 76px) / 8));
            gap: 6px;
            padding: 2px 0 8px;
        }

        .rule {
            width: 2px;
        }

        .count {
            right: -4px;
            bottom: -4px;
            min-width: 19px;
            height: 19px;
            padding: 0 4px;
            font-size: 11px;
            line-height: 19px;
        }
    }

    /* Beside the board on a phone held sideways, in its narrow column. */
    :global(.beside) .strip {
        --tile: 34px;
        flex-wrap: wrap;
        justify-content: flex-start;
        gap: 11px 8px;
        padding-left: 6px;
    }

    /* Over the board wider than a phone: a row across the column while the tiles can stay big
       enough to tap, and wrapped past that. */
    @media (min-width: 640px) {
        :global(.turn-area) .strip {
            --tile: clamp(40px, (100cqw - 100px) / 9, 54px);
        }
    }

    /* Beside the board on a wide window: a row each for the towers, the domes and the caps. */
    :global(.beside.desk) .strip {
        --tile: 50px;
        gap: 12px 8px;
        padding-left: 2px;
    }

    :global(.beside.desk) .rule {
        flex-basis: 100%;
        height: 0;
    }

    /* Only in the phone's column: the board's own .beside round a desk column is not one. */
    :global(.beside:not(.desk):not(:has(.desk))) .count {
        min-width: 17px;
        height: 17px;
        padding: 0 3px;
        font-size: 10px;
        line-height: 17px;
    }
</style>
