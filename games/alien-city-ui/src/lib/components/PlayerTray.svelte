<script lang="ts">
    import {
        GUILDS,
        StructureKind,
        structure,
        TOWER_GUILDS,
        type HydratedAlienCityPlayerState
    } from '@tabletop/alien-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import StructureIcon from './StructureIcon.svelte'

    let { playerState }: { playerState: HydratedAlienCityPlayerState } = $props()

    const session = getGameSession()

    const isActive = $derived(
        session.gameState.result === undefined &&
            session.gameState.activePlayerIds.includes(playerState.playerId)
    )
    const isWinner = $derived(
        session.gameState.result !== undefined &&
            session.gameState.winningPlayerIds.includes(playerState.playerId)
    )
    const side = $derived(session.sideOf(playerState.playerId))
    const white = $derived(side === 'white')
    const score = $derived(session.gameState.scoreOf(playerState.playerId))
    const capsLeft = $derived(session.gameState.unusedCaps(playerState.playerId).length)
    const unbuilt = $derived(session.gameState.unbuilt(playerState.playerId))
    const supply = $derived(
        [
            ...TOWER_GUILDS.map((guild) => ({ kind: StructureKind.Tower, guild })),
            ...GUILDS.map((guild) => ({ kind: StructureKind.Dome, guild }))
        ].map(({ kind, guild }) => ({
            kind,
            guild,
            left: unbuilt.filter((piece) => piece.kind === kind && piece.guild === guild).length
        }))
    )
    const spoken = $derived(
        `${white ? 'White' : 'Black'}${isWinner ? ', winner' : isActive ? ', to play' : ''}: ${score.total} points from ${score.towers.length} capped towers, ${capsLeft} caps left`
    )
</script>

<!-- A card in the builder's cap colour; the builder to play, and the winner, edged in amber. -->
<div class="card" class:dark={!white} class:lit={isActive || isWinner}>
    <div class="head">
        <StructureIcon kind="cap" color={side} size={26} />
        <span class="name truncate">{session.getPlayerName(playerState.playerId)}</span>
        <span class="sr-only">{spoken}</span>
        <span class="total" aria-hidden="true">{score.total}<span class="unit">pts</span></span>
    </div>
    <div class="towers" aria-hidden="true">
        {#each score.towers as tower (tower.towerId)}
            <span class="chip" title="{tower.customerIds.length} customers × {tower.distance}">
                <StructureIcon
                    kind={StructureKind.Tower}
                    color={structure(tower.towerId).guild}
                    size={15}
                />
                {tower.points}
            </span>
        {/each}
        {#each score.bonuses as bonus (`${bonus.greenId}-${bonus.towerIds.join()}`)}
            <span class="chip bonus" title="Green bonus, {bonus.distance} away"
                >+{bonus.points}</span
            >
        {/each}
        {#each Array.from({ length: capsLeft }, (_, index) => index) as index (index)}
            <span class="chip empty"><StructureIcon kind="cap" color={side} size={13} /></span>
        {/each}
    </div>
    <div class="supply" aria-hidden="true">
        {#each supply as item (`${item.kind}-${item.guild}`)}
            <span class="left" class:spent={item.left === 0}>
                <StructureIcon kind={item.kind} color={item.guild} size={13} />{item.left}
            </span>
        {/each}
    </div>
</div>

<style>
    .card {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 5px;
        margin-bottom: 4px;
        padding: 8px 10px 8px;
        border-radius: 8px;
        background: var(--ac-white);
        color: var(--ac-white-ink);
        font-family: var(--ac-face);
        box-shadow:
            inset 0 0 0 1px rgb(20 24 34 / 0.22),
            0 2px 0 #6b707c,
            0 3px 8px rgb(0 0 0 / 0.4);
    }

    .card.dark {
        background: var(--ac-black);
        color: var(--ac-black-ink);
        box-shadow:
            inset 0 0 0 1px rgb(255 255 255 / 0.1),
            0 2px 0 #08080a,
            0 3px 8px rgb(0 0 0 / 0.45);
    }

    .card.lit {
        box-shadow:
            inset 0 0 0 2px var(--ac-turn),
            0 2px 0 var(--ac-turn-shade),
            0 3px 12px rgb(232 169 58 / 0.3);
    }

    .head {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .name {
        min-width: 0;
        flex: 1;
        font-size: 18px;
        font-weight: 600;
        letter-spacing: 0.02em;
    }

    .total {
        font-size: 24px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        line-height: 1;
    }

    .unit {
        margin-left: 2px;
        font-size: 11px;
        letter-spacing: 0.08em;
        opacity: 0.7;
    }

    .towers {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        min-height: 22px;
    }

    .chip {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        height: 22px;
        padding: 0 6px 0 3px;
        border-radius: 11px;
        font-size: 14px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        background: rgb(255 255 255 / 0.7);
        color: #1b1e26;
        box-shadow: inset 0 0 0 1px rgb(20 24 34 / 0.2);
    }

    .chip.bonus {
        padding: 0 6px;
        background: #d6f5df;
        color: #0f5a26;
    }

    .chip.empty {
        padding: 0 4px;
        background: transparent;
        box-shadow: inset 0 0 0 1px currentColor;
        opacity: 0.45;
    }

    .supply {
        display: flex;
        flex-wrap: wrap;
        gap: 2px 7px;
        font-size: 13px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        opacity: 0.85;
    }

    .left {
        display: inline-flex;
        align-items: center;
        gap: 1px;
    }

    .left.spent {
        opacity: 0.35;
    }
</style>
