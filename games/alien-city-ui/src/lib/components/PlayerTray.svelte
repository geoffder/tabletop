<script lang="ts">
    import {
        GUILDS,
        lotName,
        StructureKind,
        structure,
        TOWER_GUILDS,
        type HydratedAlienCityPlayerState,
        type StructureId
    } from '@tabletop/alien-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import PieceIcon from './PieceIcon.svelte'
    import type { ScoresheetAnimator } from '$lib/animators/scoresheetAnimator.svelte.js'
    import { bonusKey, towerKey } from '$lib/animators/finalTally.js'

    // `lead` is how far this builder is ahead, as the totals stand.
    let {
        playerState,
        sheet,
        lead
    }: { playerState: HydratedAlienCityPlayerState; sheet: ScoresheetAnimator; lead: number } =
        $props()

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
    const board = $derived(sheet.board)
    const score = $derived(sheet.score)
    const capsLeft = $derived(session.gameState.unusedCaps(playerState.playerId).length)
    const unbuilt = $derived(session.gameState.unbuilt(playerState.playerId))
    const leftOf = (kind: StructureKind, guild: string) =>
        unbuilt.filter((piece) => piece.kind === kind && piece.guild === guild).length
    const at = (id: StructureId) => lotName(board.lotOf(id))
    const spoken = $derived(
        `${side === 'white' ? 'White' : 'Black'}${isWinner ? ', winner' : isActive ? ', to play' : ''}: ${score.total} points${lead > 0 ? `, ${lead} ahead,` : ''} from ${score.towers.length} capped towers and ${score.bonuses.length} green bonuses, ${capsLeft} caps left`
    )

    // A row pointed at explains its tower on the board, as pointing at the tower does; the tower
    // the board explains lights its row.
    function point(event: PointerEvent, tower: StructureId | undefined) {
        if (event.pointerType === 'touch') return
        session.hoverTower(tower)
    }
</script>

{#snippet towerAt(id: StructureId, capped: boolean)}<span class="where"
        ><PieceIcon
            kind={StructureKind.Tower}
            color={structure(id).guild}
            capped={capped ? side : undefined}
            height={24}
            rim
        /><span class="lot">{at(id)}</span></span
    >{/snippet}

<!-- A scoresheet per builder on smoked glass: their name on a pane of their side's glass, each
     tower they capped, customers × distance, banded in its guild's colour, then the green bonuses
     paid them, then what they have left to build. The builder to play, and the winner, edged in
     amber. -->
<div class="card ac-glass" class:ac-lit={isActive || isWinner} data-side={side}>
    <div class="head">
        <PieceIcon kind="cap" color={side} height={34} rim={side === 'black'} />
        <span class="name truncate">{session.getPlayerName(playerState.playerId)}</span>
        {#if isWinner}<span class="badge">Winner</span>{/if}
        {#if lead > 0}<span class="lead" aria-hidden="true">+{lead} ahead</span>{/if}
        <span class="sr-only">{spoken}</span>
        <span class="total" aria-hidden="true" {@attach sheet.attach}>
            <span class="count" {@attach sheet.totalAt}>{sheet.counted ?? score.total}</span><span
                class="unit">pts</span
            >
            {#if sheet.change !== undefined}
                <span class="rise" class:loss={sheet.change < 0} {@attach sheet.changeAt}
                    >{sheet.change > 0 ? '+' : '−'}{Math.abs(sheet.change)}</span
                >
            {/if}
        </span>
    </div>

    <div class="sheet" aria-hidden="true">
        {#if score.towers.length === 0 && score.bonuses.length === 0}
            <span class="empty">No capped towers yet</span>
        {:else}
            {#if score.towers.length > 0}
                <span class="label">tower</span>
                <span class="label heading">customers</span>
                <span></span>
                <span class="label heading">distance</span>
                <span></span>
                <span class="label heading">points</span>
            {/if}
            {#each score.towers as tower (tower.towerId)}
                <div
                    class="row"
                    data-guild={structure(tower.towerId).guild}
                    class:focus={session.focusTower === tower.towerId}
                    class:counting={sheet.counting === towerKey(tower.towerId)}
                    role="presentation"
                    onpointerenter={(event) => point(event, tower.towerId)}
                    onpointerleave={(event) => point(event, undefined)}
                >
                    {@render towerAt(tower.towerId, true)}
                    <span class="num" class:none={tower.customerIds.length === 0}
                        >{tower.customerIds.length}</span
                    >
                    <span class="op">×</span>
                    <span class="num">{tower.distance}</span>
                    <span class="op">=</span>
                    <span class="num points">{tower.points}</span>
                </div>
            {/each}
            {#if score.bonuses.length > 0}
                <span class="label section">green bonus · 10 − 2 × distance</span>
            {/if}
            {#each score.bonuses as bonus (bonusKey(bonus))}
                <div
                    class="row"
                    data-guild={structure(bonus.greenId).guild}
                    class:focus={session.focusTower === bonus.greenId}
                    class:counting={sheet.counting === bonusKey(bonus)}
                    role="presentation"
                    onpointerenter={(event) => point(event, bonus.greenId)}
                    onpointerleave={(event) => point(event, undefined)}
                >
                    <span class="paid"
                        >{@render towerAt(bonus.greenId, false)}<span class="to">→</span
                        >{#each bonus.towerIds as id (id)}{@render towerAt(id, true)}{/each}</span
                    >
                    <span class="num">{bonus.distance}</span>
                    <span class="op">=</span>
                    <span class="num points">+{bonus.points}</span>
                </div>
            {/each}
        {/if}
    </div>

    <!-- What is left to build, in one row: towers, domes, caps. -->
    <div class="supply" aria-hidden="true">
        <span class="group">
            {#each TOWER_GUILDS as guild (guild)}
                {@const left = leftOf(StructureKind.Tower, guild)}
                <span class="left" class:spent={left === 0}
                    ><PieceIcon
                        kind={StructureKind.Tower}
                        color={guild}
                        height={22}
                        rim
                    />{left}</span
                >
            {/each}
        </span>
        <span class="group">
            {#each GUILDS as guild (guild)}
                {@const left = leftOf(StructureKind.Dome, guild)}
                <span class="left" class:spent={left === 0}
                    ><PieceIcon
                        kind={StructureKind.Dome}
                        color={guild}
                        height={22}
                        rim
                    />{left}</span
                >
            {/each}
        </span>
        <span class="group">
            <span class="left" class:spent={capsLeft === 0}
                ><PieceIcon kind="cap" color={side} height={22} rim />{capsLeft}</span
            >
        </span>
    </div>
</div>

<style>
    .card {
        display: flex;
        flex-direction: column;
        margin-bottom: 6px;
        border-radius: 12px;
        font-family: var(--ac-face);
        overflow: hidden;
    }

    /* The name on a pane of the side's own glass, rimmed in silver. */
    .head {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 6px 6px 3px;
        padding: 6px 10px 5px;
        border: 1.5px solid var(--ac-pane-rim);
        border-radius: 8px;
    }

    [data-side='white'] .head {
        background: var(--ac-pane-white);
        color: var(--ac-white-ink);
        --quiet: #5b6273;
    }

    [data-side='black'] .head {
        background: var(--ac-pane-black);
        color: var(--ac-black-ink);
        --quiet: #c3c8d4;
    }

    .name {
        min-width: 0;
        flex: 1;
        font-size: 18px;
        font-weight: 600;
        letter-spacing: 0.02em;
    }

    .badge {
        padding: 1px 7px;
        border-radius: 999px;
        background: var(--ac-turn);
        color: #2a1a02;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    /* The leader's lead, the number that matters. */
    .lead {
        padding: 1px 7px;
        border-radius: 999px;
        background: var(--ac-gain);
        color: #fff;
        font-size: 12px;
        font-weight: 700;
        line-height: 1.3;
        white-space: nowrap;
    }

    .total {
        position: relative;
        font-size: 26px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        line-height: 1;
    }

    .count {
        display: inline-block;
        transform-origin: 50% 60%;
    }

    /* The change a move made, rising off the total as it lands. */
    .rise {
        position: absolute;
        right: 0;
        bottom: 100%;
        padding: 1px 5px;
        border-radius: 999px;
        background: var(--ac-gain);
        color: #fff;
        font-size: 11px;
        font-weight: 700;
        line-height: 1.2;
        opacity: 0;
        pointer-events: none;
    }

    .rise.loss {
        background: var(--ac-loss);
    }

    .unit {
        margin-left: 2px;
        font-size: 11px;
        letter-spacing: 0.08em;
        color: var(--quiet);
    }

    /* Tower, customers, ×, distance, =, points. */
    .sheet {
        display: grid;
        grid-template-columns: 1fr auto 16px auto 16px 3.4em;
        align-items: center;
        row-gap: 1px;
        padding: 4px 8px 6px;
        font-variant-numeric: tabular-nums;
    }

    /* Each row banded at its left in its tower's guild, the band clear of the tower. */
    .row {
        --band: transparent;
        display: grid;
        grid-column: 1 / -1;
        grid-template-columns: subgrid;
        align-items: center;
        min-height: 30px;
        padding: 0 4px 0 13px;
        border-radius: 6px;
        background: linear-gradient(
            90deg,
            color-mix(in srgb, var(--band) 30%, transparent),
            transparent 75%
        );
        box-shadow: inset 4px 0 0 var(--band);
    }

    .row[data-guild='red'] {
        --band: var(--ac-band-red);
    }

    .row[data-guild='blue'] {
        --band: var(--ac-band-blue);
    }

    .row[data-guild='green'] {
        --band: var(--ac-band-green);
    }

    /* The row being counted as the finished city is scored. */
    .row.counting {
        background: rgb(47 191 98 / 0.32);
        box-shadow:
            inset 4px 0 0 var(--band),
            inset 0 0 0 1px rgb(69 216 115 / 0.6);
    }

    .row.focus {
        background: rgb(242 193 78 / 0.3);
        box-shadow:
            inset 4px 0 0 var(--band),
            inset 0 0 0 1px rgb(242 193 78 / 0.6);
    }

    .sheet > .label {
        padding: 0 4px 1px;
    }

    .label {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--ac-glass-quiet);
    }

    .label.heading {
        padding: 0 0 1px;
        text-align: center;
    }

    .label.heading:last-child {
        text-align: right;
    }

    .label.section {
        grid-column: 1 / -1;
        margin-top: 4px;
        padding-top: 4px;
        border-top: 1px dashed var(--ac-glass-rule);
        text-transform: none;
        letter-spacing: 0.04em;
    }

    .empty {
        grid-column: 1 / -1;
        padding: 4px;
        font-size: 13px;
        color: var(--ac-glass-quiet);
    }

    .where {
        display: inline-flex;
        align-items: center;
        gap: 4px;
    }

    .lot {
        font-size: 14px;
        font-weight: 600;
        letter-spacing: 0.04em;
    }

    .paid {
        display: flex;
        align-items: center;
        gap: 4px;
        grid-column: 1 / 4;
    }

    .to {
        color: var(--ac-glass-quiet);
    }

    .num {
        text-align: center;
        font-size: 16px;
        font-weight: 700;
    }

    .num.none {
        color: var(--ac-glass-quiet);
        font-weight: 400;
    }

    .op {
        text-align: center;
        font-size: 13px;
        color: var(--ac-glass-quiet);
    }

    .num.points {
        text-align: right;
    }

    /* What is left, spread in one row: towers | domes | caps. */
    .supply {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 7px 14px 8px;
        border-top: 1px solid var(--ac-glass-rule);
        background: rgb(0 0 0 / 0.2);
        font-size: 15px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }

    .group {
        display: inline-flex;
        align-items: center;
        gap: 9px;
    }

    .group + .group {
        padding-left: 12px;
        border-left: 1px solid var(--ac-glass-rule);
    }

    .left {
        display: inline-flex;
        align-items: center;
        gap: 2px;
    }

    .left.spent {
        opacity: 0.35;
    }
</style>
