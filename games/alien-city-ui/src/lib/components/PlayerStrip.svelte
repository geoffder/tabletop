<script lang="ts">
    import { untrack } from 'svelte'
    import { GUILDS, StructureKind, TOWER_GUILDS } from '@tabletop/alien-city'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { ScoresheetAnimator } from '$lib/animators/scoresheetAnimator.svelte.js'
    import PieceIcon from './PieceIcon.svelte'

    // On a phone, a chip for each builder above the turn row: their cap, name and score, the lead
    // beside the leader's, and, where the screen is tall enough that the board keeps its size,
    // what they have left to build. A press shows the scoresheets.
    let { onopen }: { onopen: () => void } = $props()

    const session = getGameSession()

    // The scores tally with the scoresheets as a move lands.
    const sheets = untrack(() =>
        session.gameState.players.map(({ playerId }) => ({
            playerId,
            sheet: new ScoresheetAnimator(session, () => playerId)
        }))
    )
    const shownTotal = (sheet: ScoresheetAnimator) => sheet.counted ?? sheet.score.total
    const best = $derived(Math.max(...sheets.map(({ sheet }) => shownTotal(sheet))))

    function leadOf(sheet: ScoresheetAnimator): number {
        const total = shownTotal(sheet)
        const others = sheets
            .filter((other) => other.sheet !== sheet)
            .map((other) => shownTotal(other.sheet))
        return total === best ? total - Math.max(...others) : 0
    }
</script>

<div class="strip">
    {#each sheets as { playerId, sheet } (playerId)}
        {@const side = session.sideOf(playerId)}
        {@const total = shownTotal(sheet)}
        {@const lead = leadOf(sheet)}
        {@const unbuilt = session.gameState.unbuilt(playerId)}
        {@const capsLeft = session.gameState.unusedCaps(playerId).length}
        {@const leftOf = (kind: StructureKind, guild: string) =>
            unbuilt.filter((piece) => piece.kind === kind && piece.guild === guild).length}
        {@const active =
            session.gameState.result === undefined
                ? session.gameState.activePlayerIds.includes(playerId)
                : session.gameState.winningPlayerIds.includes(playerId)}
        <button
            type="button"
            class="chip"
            class:lit={active}
            aria-label={`${session.getPlayerName(playerId)}: ${total} points${lead > 0 ? `, ahead by ${lead}` : ''}. Show the scoresheets`}
            onclick={onopen}
            {@attach sheet.attach}
        >
            <span class="head">
                <PieceIcon kind="cap" color={side} height={24} />
                <span class="name truncate">{session.getPlayerName(playerId)}</span>
                <span class="score"
                    ><b class="count" {@attach sheet.totalAt}>{total}</b>{#if lead > 0}<span
                            class="lead">+{lead}</span
                        >{/if}</span
                >
            </span>
            <span class="supply" aria-hidden="true">
                {#each TOWER_GUILDS as guild (guild)}
                    {@const left = leftOf(StructureKind.Tower, guild)}
                    <span class="left" class:spent={left === 0}
                        ><PieceIcon
                            kind={StructureKind.Tower}
                            color={guild}
                            height={15}
                        />{left}</span
                    >
                {/each}
                {#each GUILDS as guild (guild)}
                    {@const left = leftOf(StructureKind.Dome, guild)}
                    <span class="left" class:spent={left === 0}
                        ><PieceIcon
                            kind={StructureKind.Dome}
                            color={guild}
                            height={15}
                        />{left}</span
                    >
                {/each}
                <span class="left" class:spent={capsLeft === 0}
                    ><PieceIcon kind="cap" color={side} height={15} />{capsLeft}</span
                >
            </span>
        </button>
    {/each}
</div>

<style>
    .strip {
        display: flex;
        gap: 6px;
        padding: 6px 6px 0;
    }

    .chip {
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        padding: 3px 7px 4px 5px;
        border-radius: 6px;
        background: var(--ac-slab);
        color: var(--ac-ink);
        font-family: var(--ac-face);
        box-shadow:
            inset 0 0 0 1px var(--ac-panel-edge),
            0 2px 0 #6b707c;
    }

    /* The builder to play, and the winner, edged in amber as their scoresheet is. */
    .chip.lit {
        box-shadow:
            inset 0 0 0 2px var(--ac-turn),
            0 2px 0 var(--ac-turn-shade);
    }

    .head {
        display: flex;
        align-items: center;
        gap: 4px;
        min-width: 0;
    }

    .name {
        flex: 1;
        min-width: 0;
        font-size: 14px;
        font-weight: 600;
        text-align: left;
    }

    .score {
        display: flex;
        align-items: baseline;
        gap: 3px;
    }

    .count {
        display: inline-block;
        font-size: 19px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        line-height: 1;
        transform-origin: 50% 60%;
    }

    /* The number that matters: how far the leader is ahead. */
    .lead {
        padding: 0 4px;
        border-radius: 999px;
        background: var(--ac-gain);
        color: #fff;
        font-size: 11px;
        font-weight: 700;
        line-height: 1.35;
    }

    /* What is left to build, shown only where the board does not give up room for it. */
    .supply {
        display: none;
        justify-content: space-between;
        font-size: 11px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }

    @media (min-height: 740px) {
        .supply {
            display: flex;
        }
    }

    .left {
        display: flex;
        align-items: center;
    }

    .left.spent {
        opacity: 0.35;
    }
</style>
