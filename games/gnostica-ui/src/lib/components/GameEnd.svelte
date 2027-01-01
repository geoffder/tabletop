<script lang="ts">
    import { EndReason, isEndTurn } from '@tabletop/gnostica'
    import { EndName, GameEnd } from '@tabletop/card-territory-ui'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // The game's end in Gnostica's own terms: the challenge won or failed, or the draws, which
    // name every player sharing them, for tournaments; the game itself calls a repetition drawn
    // and the others lost by all.
    const session = getGameSession()
    const game = $derived(session.gameState)
    // The End turn that ended the game: the challenger's last turn, won or failed.
    const ending = $derived(session.actions.findLast((action) => isEndTurn(action)))
    const challenger = $derived(isEndTurn(ending) ? game.faction(ending.factionId) : undefined)
    const score = $derived(isEndTurn(ending) ? ending.metadata?.score : undefined)
    const teamed = $derived(game.winningPlayerIds.length > 1)
    const headline = $derived(
        game.endReason === EndReason.Repetition
            ? 'Drawn'
            : game.endReason === EndReason.BiddingExhausted
              ? 'Nobody won'
              : game.endReason === EndReason.BoardEmptied
                ? 'Everyone was lost to the void'
                : undefined
    )
    // Whether there is anything to say below the winners.
    const explained = $derived(
        headline !== undefined ||
            (game.endReason === EndReason.Challenge && challenger && score !== undefined) ||
            (game.endReason === EndReason.LastStanding && challenger)
    )
</script>

<!-- The challenger by name, with the colour where they play two: "Alice (red)". -->
{#snippet challengerName(capitalized: boolean)}
    {#if challenger}<EndName
            playerId={challenger.playerId}
            {capitalized}
        />{#if game.factionsOf(challenger.playerId).length > 1}
            ({challenger.color}){/if}{/if}
{/snippet}

{#snippet detail()}
    {#if game.endReason === EndReason.Repetition}
        The same position came round a third time
    {:else if game.endReason === EndReason.BiddingExhausted}
        The bids tied with a hand left empty
    {:else if game.endReason === EndReason.BoardEmptied}
        The last territory was destroyed
    {:else if game.endReason === EndReason.Challenge && challenger && score !== undefined}
        {@render challengerName(true)} ended the challenge's last turn with {score} points,
        {session.pointsToWin} to win
    {:else if game.endReason === EndReason.LastStanding && challenger}
        The last {teamed ? 'team ' : ''}standing after {@render challengerName(false)} failed the challenge
    {/if}
{/snippet}

<GameEnd {headline} detail={explained ? detail : undefined} />
