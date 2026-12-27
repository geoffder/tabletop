import {
    assert,
    type GameAction,
    playerUndoRestriction,
    Prng,
    PlayerUndoRestriction,
    type Visibility
} from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import { GnosticaGameStateValidator, type GnosticaProjectedState } from '../model/gameState.js'
import { Sides } from './config.js'
import { GnosticaRuntime } from './runtime.js'
import { ActionType } from './actions.js'
import { isRollZodiac } from '../actions/rollZodiac.js'
import { isDrawCards } from '../actions/drawCards.js'
import {
    actionBase,
    chooseAction,
    createGame,
    engine,
    execute,
    type GnosticaGame,
    MASTER_SEED,
    playerIdsFor,
    startGame
} from './tests/playthrough.js'
import { pyramid, SPOT, Table } from './tests/position.js'
import { ALL_CARDS, Major, Suit } from '../model/cards.js'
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

it('no player may turn the bids up before every bid is in', () => {
    const { game, state } = startGame(createGame({}, playerIdsFor(3)))
    const [first, second] = state.factions
    assert(first !== undefined && second !== undefined, 'Colours to bid')
    const bid = {
        ...actionBase(game, first.playerId),
        type: ActionType.Bid,
        factionId: first.id,
        cardId: first.hand?.[0]
    }
    const reveal = {
        ...actionBase(game, second.playerId),
        type: ActionType.RevealBids,
        revealsInfo: true
    }
    const after = execute(game, state, bid)
    expect(() => execute(game, after, reveal)).toThrow()
})

// Every card of a populated hypothetical game, wherever it lies.
function everyCard(state: GnosticaProjectedState): number[] {
    return [
        ...state.board.territories.map((territory) => territory.cardId),
        ...state.discard,
        ...state.bidPool,
        ...state.deck.items,
        ...state.factions.flatMap((faction) => [
            ...(faction.hand ?? []),
            ...(faction.bid === undefined ? [] : [faction.bid])
        ])
    ]
}

// What every Perspective of `state` must hold to: its own hands and bids alone, no draw pile, no
// seeds; a view that hydrates, and that a hypothetical game fills in to a canonical whole.
function expectSecretsKept(game: GnosticaGame, state: GnosticaProjectedState) {
    for (const perspective of perspectives(state)) {
        const view = project(state, perspective, game.config)
        for (const faction of view.factions) {
            const own = perspective.kind === 'player' && perspective.playerId === faction.playerId
            expect(faction.hand !== undefined).toBe(own)
            if (!own) expect(faction.bid).toBeUndefined()
        }
        expect(view).not.toHaveProperty('masterSeed')
        expect(view.protectedPrng).toEqual({ seed: 0, invocations: 0 })
        expect(view.deck.items).toEqual([])
        expect(view.deck.remaining).toBe(state.deck.remaining)
        expect(() => GnosticaRuntime.hydrator.hydrateState(view)).not.toThrow()

        const explored = GnosticaRuntime.exploration.createFromProjectedState({
            game,
            state: view,
            actions: [],
            perspective,
            random: new Prng({ seed: 7, invocations: 0 }).random
        })
        assert(GnosticaGameStateValidator.Check(explored), 'A hypothetical game is canonical')
        expect(explored.deck.items).toHaveLength(state.deck.remaining)
        expect(explored.deck.remaining).toBe(state.deck.remaining)
        expect(everyCard(explored).toSorted((a, b) => a - b)).toEqual(ALL_CARDS)
        for (const faction of explored.factions) {
            expect(faction.hand).toHaveLength(faction.handCount)
        }
    }
}

function projectAction(
    game: GnosticaGame,
    action: GameAction,
    perspective: Visibility.Perspective
) {
    return GnosticaRuntime.visibility.actions.project(action, perspective, { config: game.config })
}

describe('secrets in each Perspective', () => {
    it('hide the seeds and the hands, and fill in a hypothetical game mid-bid', () => {
        const { game, state } = startGame(createGame({}, playerIdsFor(3)))
        expectSecretsKept(game, state)
        const first = state.factions[0]
        const cardId = first?.hand?.[0]
        assert(first !== undefined && cardId !== undefined, 'A colour holds cards')
        const bid = {
            ...actionBase(game, first.playerId),
            type: ActionType.Bid,
            factionId: first.id,
            cardId
        }
        expectSecretsKept(game, execute(game, state, bid))
    })

    it('show only the hands each player now holds after a trade', () => {
        const table = Table.at({
            territories: [{ x: 0, y: 0, cardId: Major.Justice }],
            pyramids: [pyramid(10, 0, 0, Facing.East), pyramid(20, 1, 0)],
            hands: [[SPOT(Suit.Cups)], [SPOT(Suit.Rods), SPOT(Suit.Swords)]]
        })
        table.activate(0, 0).use({ kind: UseKind.Trade, minionId: 10, pieceId: 20 })
        expect(table.state.factions[0]?.hand).toEqual([SPOT(Suit.Rods), SPOT(Suit.Swords)])
        expectSecretsKept(table.game, table.state)
    })

    it('show the cards drawn only to the player who drew them', () => {
        const table = Table.at({ pyramids: [pyramid(0, 0, 0)], hands: [[SPOT(Suit.Cups)]] })
        table.draw([], 3)
        const draw = table.actions.find((action) => isDrawCards(action))
        assert(isDrawCards(draw) && draw.metadata !== undefined, 'The draw was recorded')
        expect(draw.metadata.drawn).toHaveLength(3)
        for (const perspective of perspectives(table.state)) {
            const actor = perspective.kind === 'player' && perspective.playerId === draw.playerId
            const seen = projectAction(table.game, draw, perspective)
            assert(isDrawCards(seen), 'Still a draw')
            expect(seen.metadata?.drawn).toEqual(actor ? draw.metadata.drawn : undefined)
            expect(seen.metadata?.drawnCount).toBe(3)
        }
    })

    it('show nobody the cards a Star Wheel roll draws', () => {
        const created = createGame({ starWheel: true }, playerIdsFor(3))
        const { game, state: start } = startGame(created, MASTER_SEED)
        const random = new Prng({ seed: 3, invocations: 0 }).random
        let state = start
        let roll: GameAction | undefined
        for (let step = 0; step < 4000 && roll === undefined; step++) {
            const action = chooseAction(game, state, random)
            assert(action !== undefined, `An action in ${state.machineState}`)
            const result = engine.executeCanonicalAction({ game, state, action })
            roll = result.processedActions.find(
                (processed) => isRollZodiac(processed) && (processed.metadata?.drawnCount ?? 0) > 0
            )
            state = result.updatedState
        }
        assert(isRollZodiac(roll) && roll.metadata !== undefined, 'A roll drew cards')
        for (const perspective of perspectives(state)) {
            const seen = projectAction(game, roll, perspective)
            assert(isRollZodiac(seen), 'Still a roll')
            expect(seen.metadata?.drawn).toBeUndefined()
            expect(seen.metadata?.drawnCount).toBe(roll.metadata.drawnCount)
            expect(seen.metadata?.roll).toBe(roll.metadata.roll)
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
