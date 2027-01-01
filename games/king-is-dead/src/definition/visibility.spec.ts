import { describe, expect, it } from 'vitest'
import { assert, getPrng, type Visibility } from '@tabletop/common'
import { isResolveStruggle } from '../actions/resolveStruggle.js'
import { isCunningCard } from '../model/cards.js'
import { KingIsDeadGameStateValidator, type KingIsDeadProjectedState } from '../model/gameState.js'
import { KingIsDeadRuntime } from './runtime.js'
import { createGame, hydrate, playerIdsFor, playToEnd, startGame } from './tests/playthrough.js'

type Perspective = Visibility.Perspective

const spectator: Perspective = { kind: 'spectator' }
const player = (playerId: string): Perspective => ({ kind: 'player', playerId })

function project(state: KingIsDeadProjectedState, perspective: Perspective) {
    assert(KingIsDeadGameStateValidator.Check(state), 'The engine keeps canonical state')
    return KingIsDeadRuntime.visibility.state.project(state, perspective)
}

const advanced = () => startGame(createGame(playerIdsFor(4), { cunningActions: true }))

describe('what each player sees', () => {
    it('shows cunning actions to their owner alone, all through a game', () => {
        const { game, state } = advanced()
        let looked = 0
        playToEnd(game, state, 11, (next) => {
            looked++
            const perspectives = [
                spectator,
                ...next.players.map(({ playerId }) => player(playerId))
            ]
            for (const perspective of perspectives) {
                const view = project(next, perspective)
                expect(view).not.toHaveProperty('masterSeed')
                expect(view.protectedPrng).not.toEqual(next.protectedPrng)
                for (const [seat, seen] of view.players.entries()) {
                    const whole = next.players[seat]
                    const own =
                        perspective.kind === 'player' && perspective.playerId === seen.playerId
                    expect(seen.cunning).toEqual(own ? whole?.cunning : undefined)
                    expect({ ...seen, cunning: undefined }).toEqual({
                        ...whole,
                        cunning: undefined
                    })
                }
                const hydrated = KingIsDeadRuntime.hydrator.hydrateState(view)
                expect(hydrated.players.map((each) => each.cunningLeft())).toEqual(
                    hydrate(next).players.map((each) => each.cunningLeft())
                )
            }
        })
        expect(looked).toBeGreaterThan(20)
    })

    it('never guesses at another player’s cunning actions', () => {
        const { state } = advanced()
        const view = hydrate(project(state, player('p2')))
        expect(view.playableCards('p2').length).toBeGreaterThan(5)
        expect(() => view.playableCards('p1')).toThrow(/secret/)
    })

    it('lets everyone tell the winner once the game is over', () => {
        const { game, state } = advanced()
        const finished = playToEnd(game, state, 11)
        const view = hydrate(project(finished, spectator))
        expect(
            view.standing().winners.flatMap((team) => team.map(({ playerId }) => playerId))
        ).toEqual(finished.winningPlayerIds)
    })

    it('marks the last struggle as turning up hidden cards, where any are held', () => {
        for (const cunningActions of [true, false]) {
            const { game, state } = startGame(createGame(playerIdsFor(3), { cunningActions }))
            playToEnd(game, state, 5, (next, processed) => {
                for (const struggle of processed.filter(isResolveStruggle)) {
                    const last = next.result !== undefined && processed.at(-1) === struggle
                    const hidden = hydrate(next).players.some((each) => each.cunningLeft() > 0)
                    expect(struggle.revealsInfo === true).toBe(last && hidden)
                }
            })
        }
    })
})

describe('exploring from what a player sees', () => {
    it('deals the hidden hands anew and leaves the known ones alone', () => {
        const { game, state } = advanced()
        let looked = 0
        playToEnd(game, state, 23, (next) => {
            looked++
            if (next.result) return
            const perspective = player('p2')
            const explored = KingIsDeadRuntime.exploration.createFromProjectedState({
                game,
                state: project(next, perspective),
                actions: [],
                perspective,
                random: getPrng(looked)
            })
            assert(KingIsDeadGameStateValidator.Check(explored), 'Exploration is canonical')
            const cards = explored.players.flatMap((each) => [
                ...(each.cunning ?? []),
                ...each.played.filter(isCunningCard)
            ])
            expect(new Set(cards).size).toBe(12)
            const own = (from: KingIsDeadProjectedState) =>
                from.players.find(({ playerId }) => playerId === 'p2')?.cunning
            expect(own(explored)).toEqual(own(next))
            expect(explored.players.map((each) => each.cunning?.length)).toEqual(
                next.players.map((each) => each.cunning?.length)
            )
        })
        expect(looked).toBeGreaterThan(20)
    })
})
