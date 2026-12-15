import { assert, type Visibility } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { GnosticaGameStateValidator, type GnosticaProjectedState } from '../model/gameState.js'
import { Sides } from './config.js'
import { GnosticaRuntime } from './runtime.js'
import { ActionType } from './actions.js'
import { actionBase, createGame, execute, playerIdsFor, startGame } from './tests/playthrough.js'

function perspectives(state: GnosticaProjectedState): Visibility.Perspective[] {
    return [
        { kind: 'spectator' },
        ...state.players.map((player) => ({ kind: 'player', playerId: player.playerId }) as const)
    ]
}

function project(state: GnosticaProjectedState, perspective: Visibility.Perspective, config = {}) {
    assert(GnosticaGameStateValidator.Check(state), 'The test game is canonical')
    return GnosticaRuntime.visibility.state.project(state, perspective, { config })
}

describe('what each Perspective sees', () => {
    it('shows each player only their own hands, and nobody the draw pile', () => {
        const { state } = startGame(createGame({ sides: Sides.TwoColours }))
        for (const perspective of perspectives(state)) {
            const view = project(state, perspective)
            for (const faction of view.factions) {
                const own =
                    perspective.kind === 'player' && perspective.playerId === faction.playerId
                expect(faction.hand !== undefined).toBe(own)
                expect(faction.handCount).toBe(6)
            }
            expect(view.deck.items).toEqual([])
            expect(view.deck.remaining).toBe(state.deck.remaining)
            expect(() => GnosticaRuntime.hydrator.hydrateState(view)).not.toThrow()
        }
    })

    it('keeps a bid secret until every colour has bid', () => {
        const created = createGame({}, playerIdsFor(3))
        const { game, state } = startGame(created)
        const first = state.factions[0]
        const cardId = first?.hand?.[0]
        assert(first !== undefined && cardId !== undefined, 'A colour holds cards')
        const bid = {
            ...actionBase(game, first.playerId),
            type: ActionType.Bid,
            factionId: first.id,
            cardId
        }
        const after = execute(game, state, bid)
        for (const perspective of perspectives(after)) {
            const own = perspective.kind === 'player' && perspective.playerId === first.playerId
            const view = project(after, perspective)
            expect(view.factions[0]?.bid !== undefined).toBe(own)
            expect(view.factions[0]?.hasBid).toBe(true)
            const seen = GnosticaRuntime.visibility.actions.project(bid, perspective, {
                config: game.config
            })
            expect('cardId' in seen && seen.cardId !== undefined).toBe(own)
        }
    })
})
