import { describe, expect, it } from 'vitest'
import { assert, validateGameResult } from '@tabletop/common'
import { AlexandrosGameStateValidator, EndReason } from '../model/gameState.js'
import { ALL_CARDS } from '../model/cards.js'
import {
    createGame,
    everyCard,
    hydrate,
    playerIdsFor,
    playToEnd,
    startGame
} from './tests/playthrough.js'

describe('whole games', () => {
    const reasons = new Set<EndReason>()

    it.each([2, 3, 4])('of %i players come to an end with every card accounted for', (players) => {
        for (let seed = 1; seed <= 12; seed++) {
            const { game, state } = startGame(
                createGame(playerIdsFor(players)),
                String(seed).padStart(32, '0')
            )
            const finished = playToEnd(game, state, seed, (next) => {
                expect(everyCard(next)).toEqual(ALL_CARDS)
                expect(next.turnManager.series.length).toBeLessThanOrEqual(players + 1)
                for (const player of next.players) {
                    expect(player.handCount).toBe(player.hand?.length)
                }
            })
            assert(AlexandrosGameStateValidator.Check(finished), 'The ending is canonical')
            expect(() => validateGameResult(finished)).not.toThrow()
            reasons.add(hydrate(finished).endReason())
        }
    })

    it('end both ways the rules name', () => {
        expect(reasons).toContain(EndReason.RedWalls)
        expect(reasons).toContain(EndReason.Score)
    })

    it('play the same from the same seed', () => {
        const play = () => {
            const { game, state } = startGame(createGame())
            return playToEnd(game, state, 3)
        }
        const [first, second] = [play(), play()]
        expect(first.walls).toEqual(second.walls)
        expect(first.players).toEqual(second.players)
    })
})
