<script lang="ts">
    import { untrack } from 'svelte'
    import { GameSession } from '@tabletop/frontend-components'
    import { assert } from '@tabletop/common'
    import type { HydratedZarkCityGameState, ZarkCityProjectedState } from '@tabletop/zark-city'
    import { setTableSession, TableFrame } from '@tabletop/card-territory-ui'
    import { ZarkCityGameSession } from '$lib/model/session.svelte.js'
    import { setGameSession } from '$lib/model/sessionContext.svelte.js'
    import { useZarkCityCards } from '$lib/board/cards.js'
    import ActionPanel from './ActionPanel.svelte'
    import Header from './Header.svelte'
    import History from './History.svelte'
    import PlayersPanel from './PlayersPanel.svelte'

    useZarkCityCards()

    let {
        gameSession
    }: { gameSession: GameSession<ZarkCityProjectedState, HydratedZarkCityGameState> } = $props()
    const mounted = untrack(() => gameSession)
    assert(mounted instanceof ZarkCityGameSession, 'Zark City needs its own game session')
    setGameSession(mounted)
    setTableSession(mounted)
</script>

<TableFrame>
    {#snippet header()}<Header />{/snippet}
    {#snippet actionPanel()}<ActionPanel />{/snippet}
    {#snippet players(onopen)}<PlayersPanel {onopen} />{/snippet}
    {#snippet log()}<History />{/snippet}
</TableFrame>
