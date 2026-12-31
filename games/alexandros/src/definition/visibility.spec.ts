import { describe, expect, it } from 'vitest'
import { assert, type GameAction, getPrng, type Visibility } from '@tabletop/common'
import { ALL_CARDS } from '../model/cards.js'
import { AlexandrosGameStateValidator, type AlexandrosProjectedState } from '../model/gameState.js'
import { isDrawCard } from '../actions/drawCard.js'
import { ActionType } from './actions.js'
import { AlexandrosRuntime } from './runtime.js'
import {
    createGame,
    everyCard,
    playerIdsFor,
    playToEnd,
    run,
    startGame,
    userAction
} from './tests/playthrough.js'
import { position } from './tests/position.js'
import { Emblem } from '../model/cards.js'

type Perspective = Visibility.Perspective

const spectator: Perspective = { kind: 'spectator' }
const player = (playerId: string): Perspective => ({ kind: 'player', playerId })

function project(state: AlexandrosProjectedState, perspective: Perspective) {
    assert(AlexandrosGameStateValidator.Check(state), 'The engine keeps canonical state')
    return AlexandrosRuntime.visibility.state.project(state, perspective)
}
const projectAction = (action: GameAction, perspective: Perspective) =>
    AlexandrosRuntime.visibility.actions.project(action, perspective)

function perspectives(state: AlexandrosProjectedState): Perspective[] {
    return [spectator, ...state.players.map(({ playerId }) => player(playerId))]
}

describe('what each player sees', () => {
    it('shows a hand to its owner alone and the deck to nobody, all through a game', () => {
        const { game, state } = startGame(createGame(playerIdsFor(4)))
        let looked = 0
        playToEnd(game, state, 11, (next) => {
            if (looked++ % 9 !== 0) return
            for (const perspective of perspectives(next)) {
                const view = project(next, perspective)
                expect(view.deck).toEqual({ items: [], remaining: next.deck.remaining })
                expect(view).not.toHaveProperty('masterSeed')
                expect(view.protectedPrng).not.toEqual(next.protectedPrng)
                expect(view.market).toEqual(next.market)
                expect(view.discard).toEqual(next.discard)
                for (const [seat, seen] of view.players.entries()) {
                    const whole = next.players[seat]
                    const own =
                        perspective.kind === 'player' && perspective.playerId === seen.playerId
                    expect(seen.hand).toEqual(own ? whole?.hand : undefined)
                    expect(seen.handCount).toBe(whole?.handCount)
                }
                expect(() => AlexandrosRuntime.hydrator.hydrateState(view)).not.toThrow()
            }
        })
        expect(looked).toBeGreaterThan(20)
    })

    it('names a drawn card to the player who drew it alone', () => {
        const { game, state } = position({ seats: [{}, {}, {}] })
        const { processedActions } = run(
            game,
            state,
            userAction(game, 'p1', { type: ActionType.DrawCard, revealsInfo: true })
        )
        const draw = processedActions.find(isDrawCard)
        assert(draw?.metadata, 'The draw is recorded')
        for (const perspective of perspectives(state)) {
            const own = perspective.kind === 'player' && perspective.playerId === 'p1'
            const view = projectAction(draw, perspective)
            if (own) expect(view).toHaveProperty('metadata.drawn', draw.metadata.drawn)
            else expect(view).not.toHaveProperty('metadata.drawn')
        }
    })

    it('shows everyone the cards taken face up', () => {
        const { game, state } = position({ seats: [{}, {}], market: [Emblem.Horse, Emblem.Lyre] })
        const cardId = state.market[0]
        const { processedActions } = run(
            game,
            state,
            userAction(game, 'p1', { type: ActionType.TakeCard, cardId })
        )
        const [take] = processedActions
        assert(take, 'The card is taken')
        expect(projectAction(take, spectator)).toHaveProperty('cardId', cardId)
    })
})

describe('exploring from what a player sees', () => {
    it('deals the unseen cards anew and leaves the known ones alone', () => {
        const { game, state } = startGame(createGame(playerIdsFor(4)))
        let looked = 0
        playToEnd(game, state, 23, (next) => {
            if (looked++ % 11 !== 0 || next.result) return
            const perspective = player('p2')
            const explored = AlexandrosRuntime.exploration.createFromProjectedState({
                game,
                state: project(next, perspective),
                actions: [],
                perspective,
                random: getPrng(looked)
            })
            assert(AlexandrosGameStateValidator.Check(explored), 'Exploration is canonical')
            expect(everyCard(explored)).toEqual(ALL_CARDS)
            expect(explored.players.find((p) => p.playerId === 'p2')?.hand).toEqual(
                next.players.find((p) => p.playerId === 'p2')?.hand
            )
            expect(explored.players.map((p) => p.hand?.length)).toEqual(
                next.players.map((p) => p.handCount)
            )
            expect(explored.market).toEqual(next.market)
        })
        expect(looked).toBeGreaterThan(20)
    })
})
