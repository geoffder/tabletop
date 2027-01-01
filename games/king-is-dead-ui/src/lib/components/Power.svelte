<script lang="ts">
    import { INSTABILITY_LIMIT } from '@tabletop/king-is-dead'
    import { FACTION_PEOPLES } from '$lib/model/describe.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import RegionBanner from './RegionBanner.svelte'

    // How the factions stand, strongest first, and how near the French are.
    const session = getGameSession()
    const unstable = $derived(session.gameState.unstableCount())
</script>

<div class="power">
    {#each session.ranking as { faction, regions }, index (faction)}
        <span class="faction" class:none={regions === 0}>
            <RegionBanner outcome={faction} size={34} />
            <span
                ><b
                    >{regions}{#if index === 0 && regions > 0}<svg
                            viewBox="0 0 24 16"
                            role="img"
                            aria-label="Strongest faction"
                            ><path d="M2 14L1 3L7 8L12 1L17 8L23 3L22 14Z"></path></svg
                        >{/if}</b
                >
                <small>{FACTION_PEOPLES[faction]}</small></span
            >
        </span>
    {/each}
    <span class="faction" class:none={unstable === 0} title="The French invade at three">
        <RegionBanner outcome="unstable" size={34} />
        <span><b>{unstable}</b> <small>unrest, of {INSTABILITY_LIMIT}</small></span>
    </span>
</div>

<style>
    .power {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px 14px;
        margin: auto 14px 0;
        padding-top: 12px;
        border-top: 1px solid var(--kd-rule);
        color: var(--kd-pale);
    }

    .faction {
        display: flex;
        align-items: center;
        gap: 9px;
        line-height: 1.05;
    }

    .none {
        opacity: 0.55;
    }

    b {
        display: block;
        font-family: var(--kd-gothic);
        font-size: 24px;
        font-weight: 400;
    }

    b svg {
        display: inline-block;
        width: 20px;
        height: 14px;
        margin: -3px 0 0 7px;
        fill: #e3ab2c;
        stroke: #5f3c1f;
        stroke-width: 1.4;
        stroke-linejoin: round;
    }

    small {
        font-size: 14px;
    }
</style>
