<script lang="ts">
    import { untrack } from 'svelte'
    import { GameSession } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type { GnosticaProjectedState, HydratedGnosticaGameState } from '@tabletop/gnostica'
    import { setTableSession, TableFrame, type ViewToggle } from '@tabletop/card-territory-ui'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'
    import Header from './Header.svelte'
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

    const extraToggles: ViewToggle[] = [
        {
            label: 'Auto-pick minions',
            icon: 'auto',
            pressed: () => session.autoMinions,
            onToggle: () => session.toggleAutoMinions()
        }
    ]
</script>

<TableFrame {extraToggles}>
    {#snippet header()}<Header />{/snippet}
    {#snippet actionPanel()}<ActionPanel />{/snippet}
    {#snippet players()}<PlayersPanel />{/snippet}
    {#snippet log()}<History />{/snippet}
    {#snippet onBoard()}
        <ChallengeNotice />
        {#if session.gameState.starWheel}
            <div class="pointer-events-none absolute top-0 left-0 z-10">
                <StarWheel interactive={session.canMoveZodiac} />
            </div>
        {/if}
    {/snippet}
</TableFrame>
