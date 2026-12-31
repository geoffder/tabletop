import { describe, expect, it } from 'vitest'
import { assert, assertExists, GameResult } from '@tabletop/common'
import { isFillMarket } from '../actions/fillMarket.js'
import { isLevyTaxes } from '../actions/levyTaxes.js'
import { isMarch } from '../actions/march.js'
import { isOccupy } from '../actions/occupy.js'
import { cardsOf, Emblem, EMBLEMS } from '../model/cards.js'
import {
    distanceBetween,
    EMBLEM_SPACES,
    emblemAt,
    lineOf,
    LINES,
    POINTS,
    spaceOf,
    SPACES,
    START_POINT
} from '../model/geometry.js'
import {
    type AlexandrosProjectedState,
    DARK_WALLS,
    EndReason,
    WALL_COUNT
} from '../model/gameState.js'
import { cheapestShortestRoute, pointsOnShortestRoutes } from '../model/march.js'
import { ActionType } from './actions.js'
import { MachineState } from './states.js'
import {
    type AlexandrosGame,
    createGame,
    hydrate,
    legalActions,
    marchFields,
    playerIdsFor,
    run,
    startGame,
    userAction
} from './tests/playthrough.js'
import { at, position, strip, wallsRound } from './tests/position.js'

const { Temple, Horse, Lyre, Helmet } = Emblem

function play(
    game: AlexandrosGame,
    state: AlexandrosProjectedState,
    fields: { type: ActionType } & Record<string, unknown>
) {
    const [playerId] = state.activePlayerIds
    assertExists(playerId, 'Someone is to act')
    return run(game, state, userAction(game, playerId, fields))
}

function handOf(state: AlexandrosProjectedState, seat = 0): number[] {
    const hand = state.players[seat]?.hand
    assertExists(hand, 'The tests see every hand')
    return hand
}

function cardIn(cards: readonly (number | null)[], emblem: Emblem): number {
    const [card] = cardsOf(
        cards.filter((cardId) => cardId !== null),
        emblem
    )
    assertExists(card, `There is a ${emblem} card`)
    return card
}

// A province of five open spaces, a temple and a helmet.
const TEMPLE = at(6, 1)
const HELMET_TEMPLE_LAND = strip(1, 0, 6)
const HELMET = at(0, 1)

describe('the map', () => {
    it('has fifteen spaces of each emblem, none beside another', () => {
        for (const emblem of EMBLEMS) {
            expect(EMBLEM_SPACES.filter((space) => space.emblem === emblem)).toHaveLength(15)
        }
        for (const line of LINES) {
            expect(line.spaces.filter((space) => emblemAt(space)).length).toBeLessThanOrEqual(1)
        }
    })

    it('is one land, so Alexander can reach every point of it', () => {
        for (const point of POINTS) {
            expect(distanceBetween(START_POINT, point.id)).toBeLessThan(30)
        }
        expect(new Set(SPACES.map((space) => space.id)).size).toBe(200)
        expect(hydrate(startGame(createGame()).state).provinceMap().provinces).toHaveLength(1)
    })
})

describe('setup', () => {
    it.each([2, 3, 4])('deals %i players a card each and turns two up', (players) => {
        const { state } = startGame(createGame(playerIdsFor(players)))
        expect(state.players.map((player) => player.handCount)).toEqual(Array(players).fill(1))
        expect(state.market.every((cardId) => cardId !== null)).toBe(true)
        expect(state.deck.remaining).toBe(55 - players - 2)
        expect(state.alexander).toBe(START_POINT)
        expect(state.machineState).toBe(MachineState.Marching)
    })
})

describe('Alexander’s march', () => {
    it('goes to the nearest free space of the card’s emblem, to any of its corners', () => {
        const { game, state } = position({
            seats: [{}, {}],
            market: [Horse, Lyre],
            acting: false
        })
        const cardId = cardIn(state.market, Horse)
        // The horse beside the starting space touches Alexander's corner.
        const [target, ...others] = hydrate(state).targetsFor(cardId)
        assertExists(target, 'There is a horse to march to')
        expect(others).toHaveLength(0)
        expect(target.spaceId).toBe(at(3, 2))
        expect(target.points).toHaveLength(3)
        for (const point of target.points) {
            const { updatedState, processedActions } = play(
                game,
                state,
                marchFields(hydrate(state), cardId, target.spaceId, point)
            )
            const march = processedActions.find(isMarch)
            expect(march?.metadata?.built).toHaveLength(distanceBetween(START_POINT, point))
            expect(updatedState.walls).toEqual(march?.metadata?.built)
            expect(updatedState.alexander).toBe(point)
            expect(updatedState.machineState).toBe(MachineState.Acting)
        }
    })

    it('never goes to a space Alexander already stands at a corner of', () => {
        const { state } = position({ seats: [{}, {}], market: [Horse, Lyre], acting: false })
        const horse = spaceOf(at(1, 0))
        expect(horse.emblem).toBe(Horse)
        expect(horse.points).toContain(state.alexander)
        const targets = hydrate(state).targetsFor(cardIn(state.market, Horse))
        expect(targets.map((target) => target.spaceId)).not.toContain(horse.id)
    })

    it('passes over spaces with a wall on a side or a guard on them', () => {
        const nearest = at(3, 2)
        const walled = position({
            seats: [{}, {}],
            market: [Horse, Lyre],
            walls: [spaceOf(nearest).lines[0]],
            acting: false
        })
        const guarded = position({
            seats: [{}, { guards: [nearest] }],
            market: [Horse, Lyre],
            acting: false
        })
        for (const { state } of [walled, guarded]) {
            const targets = hydrate(state).targetsFor(cardIn(state.market, Horse))
            expect(targets.length).toBeGreaterThan(0)
            expect(targets.map((target) => target.spaceId)).not.toContain(nearest)
        }
    })

    it('lets the player choose among equal spaces and among the shortest routes only', () => {
        const { game, state } = position({
            seats: [{}, {}],
            market: [Temple, Temple],
            alexander: at(10, 7),
            acting: false
        })
        const cardId = cardIn(state.market, Temple)
        const targets = hydrate(state).targetsFor(cardId)
        const target = targets[0]
        assertExists(target, 'There is a temple to march to')
        const [end] = target.points
        assertExists(end, 'It has a corner')
        const shortest = marchFields(hydrate(state), cardId, target.spaceId, end)
        const detour = POINTS.find(
            (point) =>
                distanceBetween(state.alexander, point.id) === 1 &&
                distanceBetween(point.id, end) === distanceBetween(state.alexander, end)
        )
        assertExists(detour, 'A point off the shortest routes')
        const { route } = cheapestShortestRoute(detour.id, end, () => 0)
        expect(() => play(game, state, shortest)).not.toThrow()
        expect(() =>
            play(game, state, { ...shortest, route: [state.alexander, ...route] })
        ).toThrow()
        expect(() => play(game, state, { ...shortest, route: [state.alexander, end] })).toThrow()
        for (const point of shortest.route) {
            expect(pointsOnShortestRoutes(state.alexander, end)).toContain(point)
        }
    })

    it('adds no second wall where one stands', () => {
        const { game, state } = position({
            seats: [{}, {}],
            market: [Horse, Lyre],
            acting: false
        })
        const cardId = cardIn(state.market, Horse)
        const target = hydrate(state).targetsFor(cardId)[0]
        const end = target?.points.find((point) => distanceBetween(START_POINT, point) === 2)
        assert(target && end !== undefined, 'A corner two lines off')
        const fields = marchFields(hydrate(state), cardId, target.spaceId, end)
        const first = hydrate(state).newWallsOf(fields.route)?.[0]
        assertExists(first, 'The first line of the way')
        const { updatedState } = play(game, { ...state, walls: [first] }, fields)
        expect(updatedState.walls).toHaveLength(2)
        expect(updatedState.walls.filter((line) => line === first)).toHaveLength(1)
    })

    it('with a face-up card takes it to the hand and turns up another, for good', () => {
        const { game, state } = position({
            seats: [{}, {}],
            market: [Horse, Lyre],
            acting: false
        })
        const cardId = cardIn(state.market, Horse)
        const target = hydrate(state).targetsFor(cardId)[0]
        assertExists(target?.points[0], 'Somewhere to go')
        const fields = marchFields(hydrate(state), cardId, target.spaceId, target.points[0])
        const { updatedState, processedActions } = play(game, state, fields)
        expect(handOf(updatedState)).toEqual([cardId])
        expect(updatedState.market).not.toContain(cardId)
        expect(updatedState.market).not.toContain(null)
        const march = processedActions.find(isMarch)
        expect(march?.revealsInfo).toBe(true)
        expect(march?.metadata).toMatchObject({
            fromHand: false,
            turnedUp: updatedState.market[state.market.indexOf(cardId)]
        })
        expect(() => play(game, state, { ...fields, revealsInfo: undefined })).toThrow()
    })

    it('with a card from the hand spends it and takes none', () => {
        const { game, state } = position({
            seats: [{ hand: [Horse] }, {}],
            market: [Lyre, Temple],
            acting: false
        })
        const [cardId] = handOf(state)
        assertExists(cardId, 'A card to play')
        const target = hydrate(state).targetsFor(cardId)[0]
        assertExists(target?.points[0], 'Somewhere to go')
        const { updatedState, processedActions } = play(
            game,
            state,
            marchFields(hydrate(state), cardId, target.spaceId, target.points[0])
        )
        expect(handOf(updatedState)).toEqual([])
        expect(updatedState.discard).toContain(cardId)
        expect(updatedState.market).toEqual(state.market)
        expect(processedActions.find(isMarch)?.metadata?.fromHand).toBe(true)
    })

    it('takes a face-up card for any emblem once no space of its own is free, but no hand card', () => {
        const guards = EMBLEM_SPACES.filter((space) => space.emblem === Lyre)
        // A wall on one side of every lyre space leaves none free.
        const { state } = position({
            seats: [{ hand: [Lyre] }, {}],
            market: [Lyre, Temple],
            walls: guards.map((space) => space.lines[0]),
            alexander: at(10, 7),
            acting: false
        })
        const hydrated = hydrate(state)
        const others = EMBLEMS.filter((emblem) => emblem !== Lyre)
        expect(hydrated.emblemsLedToBy(cardIn(state.market, Lyre))).toEqual(others)
        // Each emblem still leads to its own nearest spaces.
        const expected = others.flatMap((emblem) => hydrated.marchTargets(emblem))
        expect(hydrated.targetsFor(cardIn(state.market, Lyre))).toEqual(expected)
        expect(hydrated.targetsFor(cardIn(handOf(state), Lyre))).toEqual([])
    })

    it('uses red walls only when the dark ones run out, which makes the turn the last', () => {
        const far = LINES.filter((line) =>
            line.spaces.every((space) => spaceOf(space).y >= 6 && emblemAt(space) === undefined)
        )
        const filler = LINES.filter((line) =>
            lineOf(line.id).spaces.every((s) => spaceOf(s).y >= 5)
        )
        const walls = [...new Set([...far, ...filler].map((line) => line.id))].slice(
            0,
            DARK_WALLS - 1
        )
        expect(walls).toHaveLength(DARK_WALLS - 1)
        const { game, state } = position({
            seats: [{ score: 3 }, { score: 9 }],
            market: [Horse, Lyre],
            walls,
            acting: false
        })
        const cardId = cardIn(state.market, Horse)
        const target = hydrate(state).targetsFor(cardId)[0]
        const end = target?.points.find((point) => distanceBetween(START_POINT, point) === 2)
        assert(target && end !== undefined, 'A corner two lines off')
        const marched = play(
            game,
            state,
            marchFields(hydrate(state), cardId, target.spaceId, end)
        ).updatedState
        expect(hydrate(marched).usedRedWalls()).toBe(true)
        expect(marched.machineState).toBe(MachineState.Acting)

        const drawn = play(game, marched, { type: ActionType.DrawCard, revealsInfo: true })
        expect(drawn.updatedState.machineState).toBe(MachineState.Acting)
        const { updatedState } = play(game, drawn.updatedState, {
            type: ActionType.DrawCard,
            revealsInfo: true
        })
        expect(updatedState.machineState).toBe(MachineState.EndOfGame)
        expect(updatedState.winningPlayerIds).toEqual(['p2'])
        expect(hydrate(updatedState).endReason()).toBe(EndReason.RedWalls)
    })

    it('stops where the walls left still reach, and a card they cannot serve stands for any emblem', () => {
        const near = new Set(
            POINTS.filter((point) => distanceBetween(START_POINT, point.id) <= 4).map(
                ({ id }) => id
            )
        )
        const far = LINES.filter((line) => !near.has(line.from) && !near.has(line.to))
        const withWallsLeft = (left: number) =>
            position({
                seats: [{}, {}],
                market: [Horse, Lyre],
                walls: far.slice(0, WALL_COUNT - left).map((line) => line.id),
                acting: false
            }).state
        const horse = spaceOf(at(3, 2))

        const two = withWallsLeft(2)
        expect(hydrate(two).targetsFor(cardIn(two.market, Horse))).toEqual([
            {
                spaceId: horse.id,
                points: horse.points.filter((point) => distanceBetween(START_POINT, point) === 2)
            }
        ])

        const one = withWallsLeft(1)
        const targets = hydrate(one).targetsFor(cardIn(one.market, Horse))
        expect(targets.map((target) => target.spaceId)).toEqual([HELMET])
        expect(targets[0]?.points.map((p) => distanceBetween(START_POINT, p))).toEqual([1, 1])
    })

    it('ends the game when Alexander has nowhere left to go', () => {
        const { game, state } = position({
            seats: [{ score: 4 }, { score: 4 }],
            market: [Horse, Lyre],
            walls: EMBLEM_SPACES.map((space) => space.lines[0]).slice(0, 63),
            actionsLeft: 1
        })
        const blocked = {
            ...state,
            players: state.players.map((player, seat) => ({
                ...player,
                guards: EMBLEM_SPACES.slice(63)
                    .filter((space) => !space.points.includes(state.alexander))
                    .filter((_, index) => index % 2 === seat)
                    .slice(0, 4)
                    .map((space, id) => ({ id, spaceId: space.id }))
            }))
        }
        const free = EMBLEM_SPACES.slice(63).filter(
            (space) =>
                !blocked.players.some((p) => p.guards.some((guard) => guard.spaceId === space.id))
        )
        // Four spaces more than guards and walls can close: closed here past what play could.
        const closed = { ...blocked, walls: [...blocked.walls, ...free.map((s) => s.lines[0])] }
        expect(hydrate(closed).canMarch('p2')).toBe(false)
        const { updatedState } = play(
            game,
            { ...closed, walls: closed.walls.slice(0) },
            {
                type: ActionType.EndTurn
            }
        )
        expect(updatedState.machineState).toBe(MachineState.EndOfGame)
        expect(updatedState.result).toBe(GameResult.Draw)
        expect(updatedState.winningPlayerIds).toEqual(['p1', 'p2'])
    })
})

describe('taking cards', () => {
    it('leaves a face-up card’s place empty until the turn ends', () => {
        const { game, state } = position({ seats: [{}, {}], market: [Horse, Lyre] })
        const horse = cardIn(state.market, Horse)
        const first = play(game, state, { type: ActionType.TakeCard, cardId: horse })
        expect(first.updatedState.market).toEqual([null, state.market[1]])
        expect(first.processedActions.some(isFillMarket)).toBe(false)
        const lyre = cardIn(first.updatedState.market, Lyre)
        const second = play(game, first.updatedState, { type: ActionType.TakeCard, cardId: lyre })
        const fill = second.processedActions.find(isFillMarket)
        expect(fill?.metadata?.turnedUp).toEqual(second.updatedState.market)
        expect(fill?.revealsInfo).toBe(true)
        expect(handOf(second.updatedState)).toEqual([horse, lyre])
        expect(second.updatedState.activePlayerIds).toEqual(['p2'])
        expect(second.updatedState.machineState).toBe(MachineState.Marching)
    })

    it('shuffles the discards into a new deck when the old one has run out', () => {
        const { game, state } = position({ seats: [{}, {}], discarded: { deckKeeps: 0 } })
        expect(state.deck.remaining).toBe(0)
        const { updatedState } = play(game, state, { type: ActionType.DrawCard, revealsInfo: true })
        expect(updatedState.discard).toEqual([])
        expect(updatedState.deck.remaining).toBe(state.discard.length - 1)
        expect(handOf(updatedState)).toHaveLength(1)
    })

    it('ends the turn after two actions, or sooner if the player likes', () => {
        const { game, state } = position({ seats: [{}, {}, {}] })
        const one = play(game, state, { type: ActionType.DrawCard, revealsInfo: true }).updatedState
        expect(one.activePlayerIds).toEqual(['p1'])
        expect(one.actionsLeft).toBe(1)
        const two = play(game, one, { type: ActionType.DrawCard, revealsInfo: true }).updatedState
        expect(two.activePlayerIds).toEqual(['p2'])
        const early = play(game, state, { type: ActionType.EndTurn }).updatedState
        expect(early.activePlayerIds).toEqual(['p2'])
        expect(early.actionsLeft).toBe(2)
    })
})

describe('occupying', () => {
    const walls = wallsRound(HELMET_TEMPLE_LAND)

    it('takes one guard and a card for every other emblem space', () => {
        const { game, state } = position({ seats: [{ hand: [Temple, Horse] }, {}], walls })
        const temple = cardIn(handOf(state), Temple)
        const { updatedState, processedActions } = play(game, state, {
            type: ActionType.Occupy,
            guardSpaceIds: [HELMET],
            cardIds: [temple],
            compensation: []
        })
        expect(updatedState.players[0]?.guards).toEqual([{ id: 0, spaceId: HELMET }])
        expect(updatedState.discard).toEqual([temple])
        expect(processedActions.find(isOccupy)?.metadata).toMatchObject({ value: 5 })
        const horse = cardIn(handOf(state), Horse)
        for (const cardIds of [[], [horse], [temple, horse], [temple, temple]]) {
            expect(() =>
                play(game, state, {
                    type: ActionType.Occupy,
                    guardSpaceIds: [HELMET],
                    cardIds,
                    compensation: []
                })
            ).toThrow()
        }
    })

    it('may use more guards in place of cards, but one at least', () => {
        const { game, state } = position({ seats: [{ hand: [Temple, Helmet] }, {}], walls })
        const { updatedState } = play(game, state, {
            type: ActionType.Occupy,
            guardSpaceIds: [HELMET, TEMPLE],
            cardIds: [],
            compensation: []
        })
        expect(updatedState.players[0]?.guards).toHaveLength(2)
        expect(hydrate(updatedState).incomeOf('p1')).toBe(0)
        expect(() =>
            play(game, state, {
                type: ActionType.Occupy,
                guardSpaceIds: [],
                cardIds: handOf(state),
                compensation: []
            })
        ).toThrow()
    })

    it('is closed to guards on open spaces, off the map, twice over or in two provinces', () => {
        const { game, state } = position({ seats: [{ hand: [Temple, Helmet] }, {}], walls })
        for (const guardSpaceIds of [
            [at(3, 1)],
            [1000],
            [HELMET, HELMET],
            [HELMET, TEMPLE, at(1, 0)]
        ]) {
            expect(() =>
                play(game, state, {
                    type: ActionType.Occupy,
                    guardSpaceIds,
                    cardIds: [],
                    compensation: []
                })
            ).toThrow()
        }
    })

    it('needs a guard in the supply', () => {
        const spread = [at(9, 1), at(1, 2), at(3, 2), at(5, 2)]
        const { game, state } = position({
            seats: [{ hand: [Temple], guards: spread }, {}],
            walls
        })
        expect(() =>
            play(game, state, {
                type: ActionType.Occupy,
                guardSpaceIds: [HELMET],
                cardIds: handOf(state),
                compensation: []
            })
        ).toThrow()
    })

    it('of another’s province costs two cards a guard more, and half go to them', () => {
        const { game, state } = position({
            seats: [{ hand: [Temple, Temple, Temple, Horse] }, { guards: [TEMPLE] }, {}],
            walls
        })
        const temples = cardsOf(handOf(state), Temple)
        // Two temples turn the guard out and one pays for its space: three cards, two given up.
        const fields = {
            type: ActionType.Occupy,
            guardSpaceIds: [HELMET],
            cardIds: temples,
            compensation: temples.slice(0, 2)
        }
        const { updatedState, processedActions } = play(game, state, fields)
        expect(updatedState.players[0]?.guards).toEqual([{ id: 0, spaceId: HELMET }])
        expect(updatedState.players[1]?.guards).toEqual([])
        expect(handOf(updatedState, 1)).toEqual(temples.slice(0, 2))
        expect(updatedState.discard).toEqual(temples.slice(2))
        expect(updatedState.actionsLeft).toBe(1)
        expect(processedActions.find(isOccupy)?.metadata?.ousted).toEqual({
            playerId: 'p2',
            guards: [{ id: 0, spaceId: TEMPLE }]
        })
        for (const compensation of [[], temples, [temples[0], temples[0]], [temples[0], 54]]) {
            expect(() => play(game, state, { ...fields, compensation })).toThrow()
        }
    })

    it('gives up no cards when two play', () => {
        const { game, state } = position({
            seats: [{ hand: [Temple, Temple, Temple] }, { guards: [TEMPLE] }],
            walls
        })
        const { updatedState } = play(game, state, {
            type: ActionType.Occupy,
            guardSpaceIds: [HELMET],
            cardIds: handOf(state),
            compensation: []
        })
        expect(updatedState.players[1]?.handCount).toBe(0)
        expect(updatedState.discard).toHaveLength(3)
    })

    it('is not for a province the player already holds', () => {
        const { game, state } = position({
            seats: [{ hand: [Temple], guards: [TEMPLE] }, {}],
            walls
        })
        expect(() =>
            play(game, state, {
                type: ActionType.Occupy,
                guardSpaceIds: [HELMET],
                cardIds: handOf(state),
                compensation: []
            })
        ).toThrow()
    })

    it('holds only the part with a guard once a wall divides the province', () => {
        const { state } = position({ seats: [{ guards: [TEMPLE] }, {}], walls })
        expect(hydrate(state).incomeOf('p1')).toBe(5)
        const between = LINES.find(
            (line) => line.spaces.includes(at(3, 1)) && line.spaces.includes(at(4, 1))
        )
        assertExists(between, 'A line across the province')
        const divided = hydrate({ ...state, walls: [...state.walls, between.id] })
        expect(divided.incomeOf('p1')).toBe(2)
        const map = divided.provinceMap()
        expect(divided.garrisonOf(map.provinceOf(HELMET))).toBeUndefined()
        expect(map.provinceOf(HELMET).value).toBe(3)
    })
})

describe('levying taxes', () => {
    const walls = [...wallsRound(HELMET_TEMPLE_LAND), ...wallsRound(strip(3, 6, 11))]

    it('pays every player for their provinces with a single guard', () => {
        const { game, state } = position({
            seats: [{ hand: [Temple, Lyre], guards: [TEMPLE] }, { guards: [at(7, 3)] }, {}],
            walls
        })
        const { updatedState, processedActions } = play(game, state, {
            type: ActionType.LevyTaxes,
            cardId: cardIn(handOf(state), Temple)
        })
        expect(updatedState.players.map((player) => player.score)).toEqual([5, 4, 0])
        const levy = processedActions.find(isLevyTaxes)
        expect(levy?.metadata?.incomes.map(({ playerId, amount }) => [playerId, amount])).toEqual([
            ['p1', 5],
            ['p2', 4],
            ['p3', 0]
        ])
        expect(() =>
            play(game, state, { type: ActionType.LevyTaxes, cardId: cardIn(handOf(state), Lyre) })
        ).toThrow()
    })

    it('may be done once in a turn', () => {
        const { game, state } = position({
            seats: [{ hand: [Temple, Temple], guards: [TEMPLE] }, {}],
            walls
        })
        const [first, second] = handOf(state)
        const levied = play(game, state, { type: ActionType.LevyTaxes, cardId: first }).updatedState
        expect(() => play(game, levied, { type: ActionType.LevyTaxes, cardId: second })).toThrow()
        const next = play(game, levied, { type: ActionType.EndTurn }).updatedState
        expect(next.hasLevied).toBe(false)
    })

    it('takes the emblem under any guard, even in a province two guards keep from paying', () => {
        const { game, state } = position({
            seats: [{ hand: [Helmet], guards: [TEMPLE, HELMET, at(7, 3)] }, {}],
            walls
        })
        const { updatedState } = play(game, state, {
            type: ActionType.LevyTaxes,
            cardId: cardIn(handOf(state), Helmet)
        })
        expect(updatedState.players[0]?.score).toBe(4)
    })

    it('ends the game at once when anyone reaches a hundred', () => {
        const { game, state } = position({
            seats: [
                { hand: [Temple], guards: [TEMPLE], score: 90 },
                { guards: [at(7, 3)], score: 96 }
            ],
            walls
        })
        const { updatedState } = play(game, state, {
            type: ActionType.LevyTaxes,
            cardId: cardIn(handOf(state), Temple)
        })
        expect(updatedState.machineState).toBe(MachineState.EndOfGame)
        expect(updatedState.players.map((player) => player.score)).toEqual([95, 100])
        expect(updatedState.winningPlayerIds).toEqual(['p2'])
        expect(updatedState.result).toBe(GameResult.Win)
        expect(hydrate(updatedState).endReason()).toBe(EndReason.Score)
        expect(updatedState.activePlayerIds).toEqual([])
    })
})

describe('recalling a guard', () => {
    it('frees the province, or lets one with two guards pay again, for an action', () => {
        const walls = wallsRound(HELMET_TEMPLE_LAND)
        const { game, state } = position({
            seats: [{ guards: [TEMPLE, HELMET] }, {}],
            walls
        })
        expect(hydrate(state).incomeOf('p1')).toBe(0)
        const one = play(game, state, { type: ActionType.RecallGuard, guardId: 0 }).updatedState
        expect(one.players[0]?.guards).toEqual([{ id: 1, spaceId: HELMET }])
        expect(hydrate(one).incomeOf('p1')).toBe(5)
        expect(one.actionsLeft).toBe(1)
        const none = play(game, one, { type: ActionType.RecallGuard, guardId: 1 }).updatedState
        const free = hydrate(none)
        expect(free.garrisonOf(free.provinceMap().provinceOf(HELMET))).toBeUndefined()
        expect(() => play(game, one, { type: ActionType.RecallGuard, guardId: 0 })).toThrow()
    })
})

describe('what the server is sent', () => {
    it('is refused when it is not whole numbers on the map', () => {
        const { game, state } = position({ seats: [{}, {}], market: [Horse, Lyre], acting: false })
        const [march] = legalActions(game, state)
        assert(isMarch(march), 'A march to spoil')
        for (const spoilt of [
            { route: march.route.map((point) => point + 0.5) },
            { route: [march.route[0], 999] },
            { spaceId: 1023 },
            { cardId: 54.5 }
        ]) {
            expect(() => run(game, state, Object.assign(structuredClone(march), spoilt))).toThrow()
        }
    })

    it('cannot turn up the market’s cards for a player', () => {
        const { game, state } = position({ seats: [{}, {}], market: [Horse, Lyre] })
        const taken = play(game, state, {
            type: ActionType.TakeCard,
            cardId: cardIn(state.market, Horse)
        }).updatedState
        expect(() =>
            play(game, taken, { type: ActionType.FillMarket, revealsInfo: true })
        ).toThrow()
    })
})
