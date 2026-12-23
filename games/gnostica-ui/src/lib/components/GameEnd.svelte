<script lang="ts">
    import { CalledGameEnding, PlayerName } from '@tabletop/frontend-components'
    import { EndReason, isEndTurn, PyramidSize } from '@tabletop/gnostica'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { asPyramidColor } from '$lib/board/placement.js'
    import { PyramidGlyph } from '@tabletop/card-territory-ui'

    // The game's end in the action area: who won, each by their colours, and how, in the game's
    // own terms; or, for a game called or conceded, the host's account of it.
    const session = getGameSession()
    const game = $derived(session.gameState)
    const me = $derived(session.myPlayer?.id)
    // The winners, the viewer first, so "You" leads the list.
    const winners = $derived(
        game.winningPlayerIds.toSorted((a, b) => Number(b === me) - Number(a === me))
    )
    // The End turn that ended the game: the challenger's last turn, won or failed.
    const ending = $derived(session.actions.findLast((action) => isEndTurn(action)))
    const challenger = $derived(isEndTurn(ending) ? game.faction(ending.factionId) : undefined)
    const score = $derived(isEndTurn(ending) ? ending.metadata?.score : undefined)
    const teamed = $derived(winners.length > 1)

    // Between the names of a list: "A and B", or "A, B, and C".
    function separator(position: number, count: number): string {
        if (position >= count - 1) return ''
        if (count === 2) return ' and '
        return position === count - 2 ? ', and ' : ', '
    }
</script>

{#snippet name(playerId: string, capitalized: boolean)}<PlayerName
        {playerId}
        capitalization={capitalized ? 'capitalize' : 'none'}
        backgroundOpacity={0}
        additionalClasses="!px-0 !font-semibold"
    />{/snippet}

{#snippet colours(playerId: string)}
    {#each game.factionsOf(playerId) as faction (faction.id)}
        <span class="glyph"
            ><PyramidGlyph color={asPyramidColor(faction.color)} size={PyramidSize.Medium} /></span
        >
    {/each}
{/snippet}

<!-- The challenger by name, with the colour where they play two: "Alice (red)". -->
{#snippet challengerName(capitalized: boolean)}
    {#if challenger}{@render name(
            challenger.playerId,
            capitalized
        )}{#if game.factionsOf(challenger.playerId).length > 1}
            ({challenger.color}){/if}{/if}
{/snippet}

<div class="end">
    <!-- Both draws name every player sharing them, for tournaments; the game itself calls the
         one drawn and the other lost by all. -->
    {#if session.gameCall}
        <CalledGameEnding />
    {:else if game.endReason === EndReason.Repetition}
        <p class="headline">Drawn</p>
        <p class="detail">The same position came round a third time</p>
    {:else if game.endReason === EndReason.BiddingExhausted}
        <p class="headline">Nobody won</p>
        <p class="detail">The bids tied with a hand left empty</p>
    {:else if winners.length > 0}
        <p class="headline">
            {#each winners as playerId, position (playerId)}<span class="winner"
                    >{@render colours(playerId)}{@render name(playerId, position === 0)}</span
                >{separator(position, winners.length)}{/each}
            won
        </p>
        {#if game.endReason === EndReason.Challenge && challenger && score !== undefined}
            <p class="detail">
                {@render challengerName(true)} ended the challenge's last turn with {score} points,
                {game.target} to win
            </p>
        {:else if game.endReason === EndReason.LastStanding && challenger}
            <p class="detail">
                The last {teamed ? 'team ' : ''}standing after {@render challengerName(false)} failed
                the challenge
            </p>
        {/if}
    {:else}
        <p class="headline">The game is over</p>
    {/if}
</div>

<style>
    .end {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        text-align: center;
    }

    .headline {
        font-size: 19px;
        color: var(--ct-gold);
    }

    .winner {
        white-space: nowrap;
    }

    .glyph {
        display: inline-block;
        margin-right: 3px;
        vertical-align: -5px;
    }

    .detail {
        font-size: 15px;
        opacity: 0.85;
    }

    @media (max-width: 639px) {
        .headline {
            font-size: 16px;
        }

        .detail {
            font-size: 13px;
        }
    }
</style>
