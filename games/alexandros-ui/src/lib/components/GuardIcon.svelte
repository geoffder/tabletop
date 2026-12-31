<script lang="ts">
    import type { Emblem } from '@tabletop/alexandros'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Shield from './Shield.svelte'

    let {
        playerId,
        emblem,
        size = 24
    }: { playerId: string | undefined; emblem?: Emblem; size?: number } = $props()

    const session = getGameSession()
</script>

<svg viewBox="-32 -32 64 64" width={size} height={size} class="guard-icon" aria-hidden="true">
    <Shield
        color={session.colors.getPlayerBgColorValue(playerId)}
        ink={session.colors.getPlayerTextColorValue(playerId)}
        {emblem}
        radius={31}
    />
</svg>

<style>
    .guard-icon {
        display: inline-block;
        flex-shrink: 0;
        vertical-align: -0.32em;
    }
</style>
