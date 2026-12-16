<script lang="ts">
    import { PyramidSize, signName } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { factionLabel } from '$lib/model/names.js'
    import { gnosticaPlayerColorPalette } from '$lib/definitions/runtime.js'

    // One card per colour in turn order: its score against the target, hand, stash and standing.
    const session = getGameSession()
    const state = $derived(session.gameState)
    const factions = $derived(state.seats.map((factionId) => state.faction(factionId)))
    const teamed = $derived(
        new Set(state.factions.map((faction) => faction.team)).size < state.factions.length
    )
    const SIZES = [PyramidSize.Small, PyramidSize.Medium, PyramidSize.Large] as const
    const HEIGHTS = { 1: 9, 2: 12, 3: 15 }
</script>

<div class="players">
    {#each factions as faction (faction.id)}
        {@const palette = gnosticaPlayerColorPalette[faction.color]}
        {@const turn = state.turn?.factionId === faction.id && !state.result}
        {@const challenger = state.challenge?.factionId === faction.id}
        <div
            class="card"
            class:turn
            class:out={faction.eliminated}
            {@attach session.cardFlights.faction(faction.id)}
        >
            <div class="band" style:background={palette?.fill} style:color={palette?.text}>
                <span class="name">{factionLabel(session, faction.id)}</span>
                {#if teamed}<span class="team">Team {faction.team + 1}</span>{/if}
            </div>
            <div class="body">
                <div class="score" title="Score">
                    <span class="value">{state.scoreOf(faction.id)}</span><span class="of"
                        >/ {state.target}</span
                    >
                </div>
                <div class="facts">
                    <span title="Cards in hand">✋ {faction.handCount}</span>
                    <span class="stash" title="Pyramids in the stash">
                        {#each SIZES as size (size)}
                            {@const count = state.stash(faction.id, size).length}
                            <span
                                class="pyr"
                                style:--h="{HEIGHTS[size]}px"
                                style:--c={palette?.fill}
                            ></span><span class="count">{count}</span>
                        {/each}
                    </span>
                    {#if faction.zodiac !== undefined}<span title="Zodiac"
                            >✶ {signName(faction.zodiac)}</span
                        >{/if}
                </div>
                {#if challenger}
                    <div class="badge">
                        {state.challenge?.lastTurn ? 'Challenge: last turn' : 'Challenge called'}
                    </div>
                {/if}
                {#if faction.eliminated}<div class="badge out">Out</div>{/if}
            </div>
        </div>
    {/each}
</div>

<style>
    .players {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .card {
        overflow: hidden;
        border-radius: 10px;
        background: var(--gn-panel);
        box-shadow: var(--gn-panel-shadow);
        border: 1px solid var(--gn-panel-edge);
        color: var(--gn-ink);
    }

    .card.turn {
        border-color: var(--gn-gold);
        box-shadow:
            0 0 0 1px var(--gn-gold),
            var(--gn-panel-shadow);
    }

    .card.out {
        opacity: 0.55;
    }

    .band {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 3px 10px;
        font-weight: 600;
    }

    .team {
        font-size: 11px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        opacity: 0.85;
    }

    .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .body {
        display: grid;
        grid-template-columns: max-content 1fr;
        align-items: center;
        gap: 4px 12px;
        padding: 6px 10px 8px;
    }

    .score .value {
        font-size: 26px;
        font-weight: 700;
        color: var(--gn-gold);
    }

    .score .of {
        margin-left: 3px;
        font-size: 13px;
        color: var(--gn-ink-quiet);
    }

    .facts {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
        font-size: 13px;
    }

    .stash {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
    }

    .pyr {
        display: inline-block;
        width: calc(var(--h) * 0.75);
        height: var(--h);
        /* Lifted a little, so black pyramids still show on the dark card. */
        background: color-mix(in srgb, var(--c), #efe6d0 22%);
        clip-path: polygon(50% 0, 100% 100%, 0 100%);
    }

    .count {
        margin-right: 6px;
        font-size: 12px;
    }

    .badge {
        grid-column: 1 / -1;
        justify-self: start;
        padding: 1px 8px;
        border-radius: 999px;
        font-size: 12px;
        background: rgb(255 182 72 / 0.18);
        color: var(--gn-target);
    }

    .badge.out {
        background: rgb(255 255 255 / 0.1);
        color: var(--gn-ink-quiet);
    }
</style>
