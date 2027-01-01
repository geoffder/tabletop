import { describe, expect, it } from 'vitest'
import { assertExists, validateGameResult } from '@tabletop/common'
import { type CunningCard, isCunningCard } from '../model/cards.js'
import { followersFor } from '../model/factions.js'
import type { KingIsDeadProjectedState } from '../model/gameState.js'
import { REGIONS } from '../model/map.js'
import { EndReason } from '../model/standing.js'
import { createGame, hydrate, playerIdsFor, playToEnd, startGame } from './tests/playthrough.js'

const tables = [2, 3, 4].flatMap((players) =>
    [false, true].map((cunningActions) => ({ players, cunningActions }))
)

function everyFollower(state: KingIsDeadProjectedState): number[] {
    return [
        ...REGIONS.flatMap((region) => state.followers[region]),
        ...state.players.flatMap(({ court }) => court),
        ...hydrate(state).supply()
    ].toSorted((a, b) => a - b)
}

describe('whole games', () => {
    const reasons = new Set<EndReason | undefined>()
    const cunning = new Set<CunningCard>()

    it.each(tables)('of $players, cunning actions $cunningActions, come to an end', (table) => {
        const followers = followersFor(table.players)
        for (let seed = 1; seed <= 12; seed++) {
            const { game, state } = startGame(
                createGame(playerIdsFor(table.players), { cunningActions: table.cunningActions }),
                String(seed).padStart(32, '0')
            )
            const finished = playToEnd(game, state, seed, (next) => {
                expect(everyFollower(next)).toEqual(followers)
                expect(next.turnManager.series.length).toBeLessThanOrEqual(table.players + 1)
                expect(next.undecided.length + next.struggles.length).toBe(REGIONS.length)
                expect(next.negotiated.every((region) => next.undecided.includes(region))).toBe(
                    true
                )
                for (const player of hydrate(next).players) {
                    expect(player.cunning).toHaveLength(player.cunningLeft())
                }
            })
            expect(() => validateGameResult(finished)).not.toThrow()
            expect(finished.activePlayerIds).toEqual([])
            reasons.add(hydrate(finished).endReason())
            for (const { played } of finished.players) {
                for (const card of played.filter(isCunningCard)) cunning.add(card)
            }
        }
    })

    it('end both ways the rules name, and try every cunning action', () => {
        expect(reasons).toEqual(new Set([EndReason.Invasion, EndReason.Coronation]))
        expect(cunning.size).toBe(11)
    })

    it('play the same from the same seed', () => {
        const play = () => {
            const { game, state } = startGame(createGame())
            return playToEnd(game, state, 3)
        }
        const [first, second] = [play(), play()]
        assertExists(first.result, 'The game is over')
        expect(first.struggles).toEqual(second.struggles)
        expect(first.players).toEqual(second.players)
    })
})
