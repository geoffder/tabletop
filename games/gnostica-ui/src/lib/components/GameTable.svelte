<script lang="ts">
    import { untrack } from 'svelte'
    import { GameSession } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type { GnosticaProjectedState, HydratedGnosticaGameState } from '@tabletop/gnostica'
    import { autoMinionsToggle, setTableSession, TableFrame } from '@tabletop/card-territory-ui'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import PowerGuide from './PowerGuide.svelte'
    import SwordTray from './SwordTray.svelte'
    import ActionPanel from './ActionPanel.svelte'
    import StarWheel from './StarWheel.svelte'
    import ChallengeNotice from './ChallengeNotice.svelte'
    import { GnosticaGameSession } from '$lib/model/session.svelte.js'
    import { getGameSession, setGameSession } from '$lib/model/sessionContext.svelte.js'
    import { useGnosticaCards } from '$lib/board/cardFaces.js'

    useGnosticaCards()

    let {
        gameSession
    }: { gameSession: GameSession<GnosticaProjectedState, HydratedGnosticaGameState> } = $props()
    const mounted = untrack(() => gameSession)
    assert(mounted instanceof GnosticaGameSession, 'Gnostica needs its own game session')
    setGameSession(mounted)
    setTableSession(mounted)
    const session = getGameSession()

    const extraToggles = [autoMinionsToggle(session)]
</script>

<TableFrame {extraToggles}>
    {#snippet guide()}<PowerGuide />{/snippet}
    {#snippet tray()}<SwordTray />{/snippet}
    {#snippet actionPanel()}<ActionPanel />{/snippet}
    {#snippet players(onopen)}<PlayersPanel {onopen} />{/snippet}
    {#snippet log()}<History />{/snippet}
    {#snippet onBoard()}
        <ChallengeNotice />
        {#if session.gameState.starWheel}
            <div class="wheel-room pointer-events-none absolute inset-0 z-10">
                <StarWheel interactive={session.canMoveZodiac} />
            </div>
        {/if}
    {/snippet}
</TableFrame>

<style>
    /* The board's own room, by whose height the open Star Wheel is sized. */
    .wheel-room {
        container-type: size;
    }
</style>
