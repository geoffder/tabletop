import {
    assert,
    playerUndoRestriction,
    PlayerUndoRestriction,
    type Visibility
} from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { GnosticaGameStateValidator, type GnosticaProjectedState } from '../model/gameState.js'
import { Sides } from './config.js'
import { GnosticaRuntime } from './runtime.js'
import { ActionType } from './actions.js'
import { actionBase, createGame, execute, playerIdsFor, startGame } from './tests/playthrough.js'
import { pyramid, SPOT, Table } from './tests/position.js'
import { Major, Suit } from '../model/cards.js'
import { Facing } from '../model/pyramids.js'
import { legalUses } from '../model/candidates.js'
import { type PowerUse, UseKind } from '../model/uses.js'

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

describe('what Undo cannot take back', () => {
    // Why Undo refuses to take back everything from the last action the table took.
    function undoAfter(table: Table, from: number) {
        const undone = table.actions.slice(from)
        const target = undone[0]
        assert(target !== undefined, 'An action was taken')
        return playerUndoRestriction(undone, target, target.playerId ?? '')
    }

    function refusesWithout(table: Table, fields: { type: ActionType; [key: string]: unknown }) {
        expect(() => table.act(fields)).toThrow()
        const from = table.actions.length
        table.act({ ...fields, revealsInfo: true })
        return undoAfter(table, from)
    }

    it('a draw', () => {
        const table = Table.at({ pyramids: [pyramid(0, 0, 0)], hands: [[SPOT(Suit.Cups)]] })
        const draw = { type: ActionType.DrawCards, discards: [], drawCount: 3 }
        expect(refusesWithout(table, draw)).toBe(PlayerUndoRestriction.RevealsInformation)
    })

    it('but not a pass, which draws nothing', () => {
        const table = Table.at({ pyramids: [pyramid(0, 0, 0)], hands: [[SPOT(Suit.Cups)]] })
        const from = table.actions.length
        table.draw([], 0)
        expect(undoAfter(table, from)).toBeUndefined()
    })

    it('a hand traded for', () => {
        const table = Table.at({
            territories: [{ x: 0, y: 0, cardId: Major.Justice }],
            pyramids: [pyramid(10, 0, 0, Facing.East), pyramid(20, 1, 0)],
            hands: [[SPOT(Suit.Cups)], [SPOT(Suit.Rods)]]
        })
        table.activate(0, 0)
        const trade = { kind: UseKind.Trade, minionId: 10, pieceId: 20 }
        expect(refusesWithout(table, { type: ActionType.UsePower, use: trade })).toBe(
            PlayerUndoRestriction.RevealsInformation
        )
    })

    it('a territory the Wheel of Fortune turns over from the draw pile', () => {
        const table = Table.at({
            territories: [{ x: 0, y: 0, cardId: Major.WheelOfFortune }],
            pyramids: [pyramid(10, 0, 0, Facing.East)]
        })
        table.activate(0, 0)
        const use = legalUses(table.hydrated).find(
            (candidate: PowerUse) =>
                candidate.kind === UseKind.CreateTerritory && candidate.fromDrawPile === true
        )
        assert(use !== undefined, 'The Wheel of Fortune can turn over a card')
        expect(refusesWithout(table, { type: ActionType.UsePower, use })).toBe(
            PlayerUndoRestriction.RevealsInformation
        )
    })
})
