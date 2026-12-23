import { describe, expect, it } from 'vitest'
import { assert, assertExists, GameResult, type AxialCoordinates } from '@tabletop/common'
import { FirstPlayer, firstPlayerFromConfig } from './config.js'
import { MachineState } from './states.js'
import { ActionType } from './actions.js'
import {
    EndReason,
    HydratedMinoaGameState,
    MinoaGameStateValidator,
    type MinoaGameState
} from '../model/gameState.js'
import {
    EDGE_LINES,
    INNER_LINES,
    LINE_COUNT,
    LINES,
    lineAt,
    POST_COUNT,
    TRIANGLE_COUNT
} from '../model/geometry.js'
import { SEAT_COLORS, StickColor } from '../model/sticks.js'
import { MinoaRuntime } from './runtime.js'
import { isPlaceStick } from '../actions/placeStick.js'
import {
    actionBase as base,
    createGame,
    engine,
    execute,
    legalActions,
    MASTER_SEED,
    placeAction,
    playToEnd,
    type MinoaGame
} from './tests/playthrough.js'

const A = 'alice'
const B = 'bob'
const C = 'carol'
const D = 'dave'

type Coords = [number, number]
const at = ([q, r]: Coords): AxialCoordinates => ({ q, r })

function line(a: Coords, b: Coords): number {
    const found = lineAt(at(a), at(b))
    assertExists(found, `No line joins ${a} and ${b}`)
    return found
}

// The lines along a path of neighbouring posts.
function path(...posts: Coords[]): number[] {
    return posts.slice(1).map((post, index) => line(posts[index], post))
}

function start(game: MinoaGame): MinoaGameState {
    return engine.startGame(game, {
        masterSeed: MASTER_SEED,
        startingPositions: { playerIds: game.players.map((player) => player.id) }
    }).initialState
}

// The started game with only the given sticks on the board, in that order, and `toMove` to act.
// Seats follow the game's players: the first plays red, then blue, yellow and green.
function position(
    game: MinoaGame,
    sticks: { color: StickColor; lines: number[] }[],
    toMove: string = game.players[0].id
): MinoaGameState {
    const state = structuredClone(start(game))
    state.board.sticks = sticks
        .flatMap(({ color, lines }) => lines.map((line) => ({ color, line })))
        .map((stick, id) => ({ id, ...stick }))
    state.turnManager.series = [{ type: 'turn', playerId: toMove, start: 0 }]
    state.activePlayerIds = [toMove]
    assert(MinoaGameStateValidator.Check(state), 'A test position must be canonical')
    return state
}

function place(game: MinoaGame, state: MinoaGameState, playerId: string, line: number) {
    return execute(game, state, placeAction(game, playerId, line))
}

const hydrate = (state: MinoaGameState) => new HydratedMinoaGameState(state)

function lastMetadata(game: MinoaGame, state: MinoaGameState, playerId: string, line: number) {
    const { processedActions, updatedState } = engine.executeCanonicalAction({
        game,
        state,
        action: placeAction(game, playerId, line)
    })
    const action = processedActions[0]
    assert(isPlaceStick(action), 'A stick was placed')
    assertExists(action.metadata, 'A placed stick records what it did')
    return { metadata: action.metadata, state: updatedState }
}

// The board's six sides, each four edge lines, clockwise from the top.
const TOP = path([0, -4], [1, -4], [2, -4], [3, -4], [4, -4])
const UPPER_RIGHT = path([4, -4], [4, -3], [4, -2], [4, -1], [4, 0])
const LOWER_RIGHT = path([4, 0], [3, 1], [2, 2], [1, 3], [0, 4])
const BOTTOM = path([0, 4], [-1, 4], [-2, 4], [-3, 4], [-4, 4])
const LOWER_LEFT = path([-4, 4], [-4, 3], [-4, 2], [-4, 1], [-4, 0])
const UPPER_LEFT = path([-4, 0], [-3, -1], [-2, -2], [-1, -3], [0, -4])

// A wall of black sticks across the board from its west corner to its east corner, bending
// below the centre, so the half above holds more triangles than the half below.
const BENT_WALL = path(
    [-4, 0],
    [-3, 0],
    [-2, 0],
    [-1, 0],
    [0, 0],
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 0],
    [4, 0]
)
const STRAIGHT_WALL = path(
    [-4, 0],
    [-3, 0],
    [-2, 0],
    [-1, 0],
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0]
)
// Walls splitting each half of the bent wall's board into two regions of six edge lines.
const TOP_SPLIT = path([2, -4], [1, -3], [0, -2], [0, -1], [0, 0])
const BOTTOM_SPLIT = path([-2, 4], [-1, 3], [0, 2], [0, 1])

const UPPER = [...UPPER_LEFT, ...TOP, ...UPPER_RIGHT]
const LOWER = [...LOWER_RIGHT, ...BOTTOM, ...LOWER_LEFT]

// Whether a black stick on the line leaves every region with an edge line, found by placing it.
function closesNothing(state: MinoaGameState, line: number): boolean {
    const board = hydrate(structuredClone(state)).board
    if (!board.isVacant(line)) return false
    board.place(StickColor.Black, line)
    return board.regions().every((region) => region.edgeLines.length > 0)
}

const two = () => createGame([A, B])
const three = () => createGame([A, B, C])
const four = () => createGame([A, B, C, D])

describe('Minoa board', () => {
    it('has 61 posts, 156 lines of which 24 are edge lines, and 96 triangles', () => {
        expect(POST_COUNT).toBe(61)
        expect(LINE_COUNT).toBe(156)
        expect(EDGE_LINES).toHaveLength(24)
        expect(INNER_LINES).toHaveLength(132)
        expect(TRIANGLE_COUNT).toBe(96)
        expect(new Set([...UPPER, ...LOWER])).toEqual(new Set(EDGE_LINES))
    })

    it('has two triangles beside each inner line and one beside each edge line', () => {
        for (const each of LINES) {
            expect(each.triangles).toHaveLength(each.edge ? 1 : 2)
        }
    })

    it('finds no line off the board, between fractions or between posts apart', () => {
        expect(lineAt(at([0, 0]), at([0.5, 0]))).toBeUndefined()
        expect(lineAt(at([4, 0]), at([5, 0]))).toBeUndefined()
        expect(lineAt(at([0, 0]), at([2, 0]))).toBeUndefined()
        expect(lineAt(at([1e9, 0]), at([1e9 + 1, 0]))).toBeUndefined()
    })
})

describe('Minoa setup', () => {
    it.each([
        [[A, B], 12],
        [[A, B, C], 8],
        [[A, B, C, D], 6]
    ])('starts %j on an empty board with %i coloured sticks each, red first', (ids, each) => {
        const game = createGame(ids)
        const state = hydrate(start(game))
        expect(state.board.sticks).toEqual([])
        expect(state.activePlayerIds).toEqual([ids[0]])
        expect(state.players.map((player) => player.sticks)).toEqual(
            SEAT_COLORS.slice(0, ids.length)
        )
        for (const id of ids) expect(state.supplyOf(id)).toBe(each)
    })

    it('keeps only the latest turns', () => {
        const game = two()
        let state = start(game)
        for (let step = 0; step < 12; step++) {
            const actions = legalActions(game, state)
            state = execute(game, state, actions[(step * 37) % actions.length])
            expect(state.turnManager.series.length).toBeLessThanOrEqual(3)
        }
    })
})

describe('Minoa placing sticks', () => {
    it("puts the player's own colour on an edge line and black on an inner line", () => {
        const game = two()
        let state = start(game)
        state = place(game, state, A, TOP[0])
        state = place(game, state, B, STRAIGHT_WALL[4])
        expect(state.board.sticks).toEqual([
            { id: 0, color: StickColor.Red, line: TOP[0] },
            { id: 1, color: StickColor.Black, line: STRAIGHT_WALL[4] }
        ])
        expect(state.activePlayerIds).toEqual([A])
    })

    it('refuses a line that already holds a stick, an unknown line, or a stick out of turn', () => {
        const game = two()
        const state = place(game, start(game), A, TOP[0])
        expect(() => place(game, state, B, TOP[0])).toThrow()
        expect(() => place(game, state, A, TOP[1])).toThrow()
        for (const bad of [-1, 0.5, LINE_COUNT, 1e9]) {
            const action = { ...base(game, B), type: ActionType.PlaceStick, line: bad }
            expect(() => execute(game, state, action)).toThrow()
        }
    })

    it('offers no edge line to a player whose coloured sticks are all placed', () => {
        const game = three()
        const state = hydrate(
            position(game, [{ color: StickColor.Red, lines: TOP.concat(UPPER_RIGHT) }])
        )
        expect(state.supplyOf(A)).toBe(0)
        expect(state.placementsFor(A).some((each) => LINES[each].edge)).toBe(false)
        expect(state.placementsFor(A)).toEqual(INNER_LINES)
    })

    // The rules' third figure: the thin red lines would close a region inside the board.
    it('refuses a black stick that closes off a region touching no edge line', () => {
        const game = two()
        const centre = path([0, 0], [1, 0], [0, 1], [0, 0])
        const state = position(game, [{ color: StickColor.Black, lines: centre.slice(0, 2) }])
        expect(hydrate(state).board.blackLines()).not.toContain(centre[2])
        expect(() => place(game, state, A, centre[2])).toThrow()
    })

    it('allows a black stick that closes off a region with an edge line', () => {
        const game = two()
        const corner = path([0, -4], [0, -3], [1, -4])
        const state = place(
            game,
            position(game, [{ color: StickColor.Black, lines: [corner[0]] }]),
            A,
            corner[1]
        )
        expect(hydrate(state).board.regionOfTriangle(LINES[TOP[0]].triangles[0])).toMatchObject({
            triangles: [LINES[TOP[0]].triangles[0]],
            edgeLines: [TOP[0]]
        })
    })

    it('finds the same black lines as trying each line in turn, through random games', () => {
        for (let seed = 0; seed < 2; seed++) {
            const game = three()
            let state = start(game)
            let value = seed
            for (let step = 0; state.machineState !== MachineState.EndOfGame; step++) {
                const board = hydrate(state).board
                if (step % 3 === 0) {
                    expect(board.blackLines()).toEqual(
                        INNER_LINES.filter((l) => closesNothing(state, l))
                    )
                }
                const actions = legalActions(game, state)
                value = (value * 7919 + 17) % 104729
                state = execute(game, state, actions[value % actions.length])
            }
        }
    }, 30_000)

    it('allows a black stick that divides nothing', () => {
        const game = two()
        const state = place(game, start(game), A, STRAIGHT_WALL[4])
        expect(hydrate(state).board.regions()).toHaveLength(1)
    })
})

describe('Minoa regions', () => {
    it('scores a region once every edge line it touches holds one colour', () => {
        const game = two()
        const corner = path([0, -4], [0, -3], [1, -4])
        let state = position(game, [{ color: StickColor.Black, lines: corner }], A)
        expect(hydrate(state).scoreOf(A)).toBe(0)
        const placed = lastMetadata(game, state, A, TOP[0])
        state = placed.state
        expect(hydrate(state).scoreOf(A)).toBe(1)
        expect(placed.metadata.gains).toEqual([{ color: StickColor.Red, triangles: 1 }])
    })

    it('scores no region with an edge line still vacant', () => {
        const game = two()
        const state = position(game, [
            { color: StickColor.Black, lines: BENT_WALL },
            { color: StickColor.Red, lines: UPPER.slice(0, 11) }
        ])
        expect(hydrate(state).scoreOf(A)).toBe(0)
    })

    it('scores no region whose edge shows two colours, even partners in the four-player game', () => {
        const game = four()
        const state = hydrate(
            position(game, [
                { color: StickColor.Black, lines: STRAIGHT_WALL },
                { color: StickColor.Red, lines: UPPER.slice(0, 6) },
                { color: StickColor.Yellow, lines: UPPER.slice(6) },
                { color: StickColor.Blue, lines: LOWER.slice(0, 6) },
                { color: StickColor.Green, lines: LOWER.slice(6) }
            ])
        )
        expect(state.players.map((player) => state.sideScoreOf(player.playerId))).toEqual([
            0, 0, 0, 0
        ])
        expect(state.board.allAssigned()).toBe(false)
    })

    it('keeps a region scored when a black stick later divides it', () => {
        const game = two()
        let state = position(
            game,
            [
                { color: StickColor.Black, lines: [...BENT_WALL, ...TOP_SPLIT.slice(1)] },
                { color: StickColor.Red, lines: UPPER },
                { color: StickColor.Blue, lines: LOWER.slice(0, 11) }
            ],
            B
        )
        const before = hydrate(state).scoreOf(A)
        expect(before).toBeGreaterThan(48)
        state = place(game, state, B, TOP_SPLIT[0])
        expect(hydrate(state).scoreOf(A)).toBe(before)
        expect(
            hydrate(state)
                .board.regions()
                .filter((r) => r.owner === StickColor.Red)
        ).toHaveLength(2)
    })
})

describe('Minoa filling the edge', () => {
    it("places the other player's sticks on every vacant edge line once one player has placed all theirs", () => {
        const game = two()
        const state = position(game, [{ color: StickColor.Red, lines: UPPER.slice(0, 11) }])
        const { metadata, state: after } = lastMetadata(game, state, A, UPPER[11])
        expect(metadata.filledPlayerId).toBe(B)
        expect(metadata.filledStickIds).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23])
        const board = hydrate(after).board
        expect(board.vacantEdgeLines()).toEqual([])
        expect(board.countOf(StickColor.Blue)).toBe(12)
        expect(after.activePlayerIds).toEqual([B])
    })

    it('fills the edge when only one other player of three still holds coloured sticks', () => {
        const game = three()
        const state = position(game, [
            { color: StickColor.Red, lines: EDGE_LINES.slice(0, 7) },
            { color: StickColor.Blue, lines: EDGE_LINES.slice(7, 15) }
        ])
        const { metadata } = lastMetadata(game, state, A, EDGE_LINES[15])
        expect(metadata.filledPlayerId).toBe(C)
        expect(metadata.filledStickIds).toHaveLength(8)
    })

    it('waits while two other players still hold coloured sticks', () => {
        const game = three()
        const state = position(game, [
            { color: StickColor.Red, lines: EDGE_LINES.slice(0, 7) },
            { color: StickColor.Blue, lines: EDGE_LINES.slice(7, 14) }
        ])
        const { metadata, state: after } = lastMetadata(game, state, A, EDGE_LINES[14])
        expect(metadata.filledPlayerId).toBeUndefined()
        expect(hydrate(after).board.vacantEdgeLines()).toHaveLength(9)
    })

    it('fills nothing when a black stick is placed', () => {
        const game = two()
        const state = position(game, [{ color: StickColor.Red, lines: UPPER }], A)
        const { metadata } = lastMetadata(game, state, A, STRAIGHT_WALL[0])
        expect(metadata.filledPlayerId).toBeUndefined()
    })
})

describe('Minoa end of game', () => {
    it('ends when every region is assigned, the larger side winning', () => {
        const game = two()
        const state = position(game, [
            { color: StickColor.Black, lines: BENT_WALL },
            { color: StickColor.Red, lines: UPPER.slice(0, 11) },
            { color: StickColor.Blue, lines: LOWER }
        ])
        const after = place(game, state, A, UPPER[11])
        const ended = hydrate(after)
        expect(after.machineState).toBe(MachineState.EndOfGame)
        expect(after.endReason).toBe(EndReason.AllAssigned)
        expect(after.result).toBe(GameResult.Win)
        expect(after.winningPlayerIds).toEqual([A])
        expect(ended.scoreOf(A) + ended.scoreOf(B)).toBe(96)
        expect(MinoaRuntime.scoring?.finalScores(after)).toEqual({
            [A]: ended.scoreOf(A),
            [B]: ended.scoreOf(B)
        })
        expect(after.activePlayerIds).toEqual([])
    })

    it('ends when the last coloured sticks fill the edge and assign every region', () => {
        const game = two()
        const state = position(game, [
            { color: StickColor.Black, lines: BENT_WALL },
            { color: StickColor.Red, lines: LOWER.slice(0, 11) }
        ])
        const after = place(game, state, A, LOWER[11])
        expect(after.endReason).toBe(EndReason.AllAssigned)
        expect(after.winningPlayerIds).toEqual([B])
    })

    it('is a draw when the sides tie', () => {
        const game = two()
        const state = position(game, [
            { color: StickColor.Black, lines: STRAIGHT_WALL },
            { color: StickColor.Red, lines: UPPER.slice(0, 11) },
            { color: StickColor.Blue, lines: LOWER }
        ])
        const after = place(game, state, A, UPPER[11])
        expect(after.result).toBe(GameResult.Draw)
        expect(after.winningPlayerIds).toEqual([A, B])
        expect(MinoaRuntime.scoring?.finalScores(after)).toEqual({ [A]: 48, [B]: 48 })
    })

    it('shares a draw among the players tied at the top of three', () => {
        const game = three()
        const state = hydrate(start(game))
        state.board.place(StickColor.Black, STRAIGHT_WALL[0])
        state.declareResult(EndReason.NoMove, A)
        expect(state.result).toBe(GameResult.Draw)
        expect(state.winningPlayerIds).toEqual([A, B, C])
    })

    it('gives partners their side total and the win together in the four-player game', () => {
        const game = four()
        const state = position(game, [
            { color: StickColor.Black, lines: [...BENT_WALL, ...TOP_SPLIT, ...BOTTOM_SPLIT] },
            { color: StickColor.Red, lines: [...UPPER_LEFT, ...TOP.slice(0, 1)] },
            { color: StickColor.Blue, lines: [...LOWER_LEFT, ...BOTTOM.slice(2)] },
            { color: StickColor.Yellow, lines: [...TOP.slice(2), ...UPPER_RIGHT] },
            { color: StickColor.Green, lines: [...LOWER_RIGHT, ...BOTTOM.slice(0, 2)] }
        ])
        const after = place(game, state, A, TOP[1])
        const ended = hydrate(after)
        expect(after.endReason).toBe(EndReason.AllAssigned)
        expect(after.result).toBe(GameResult.Win)
        expect(after.winningPlayerIds).toEqual([A, C])
        const red = ended.scoreOf(A) + ended.scoreOf(C)
        const blue = ended.scoreOf(B) + ended.scoreOf(D)
        expect(red + blue).toBe(96)
        expect(red).toBeGreaterThan(blue)
        expect(MinoaRuntime.scoring?.finalScores(after)).toEqual({
            [A]: red,
            [B]: blue,
            [C]: red,
            [D]: blue
        })
    })

    // Only possible with three or four: with two, the last coloured sticks fill the edge.
    it('ends when the player to move has no stick they can place', () => {
        const game = three()
        const state = position(game, noMoveBoard(game), B)
        const last = noMoveLastLine(game)
        expect(hydrate(state).board.blackLines()).toContain(last)
        expect(hydrate(state).supplyOf(C)).toBe(0)
        const after = place(game, state, B, last)
        expect(after.machineState).toBe(MachineState.EndOfGame)
        expect(after.endReason).toBe(EndReason.NoMove)
        expect(after.stuckPlayerId).toBe(C)
        expect(hydrate(after).board.vacantEdgeLines()).toHaveLength(4)
    })
})

// Yellow's sticks all placed, red and blue each with two left, then black sticks on inner lines
// until none takes one, less the last.
function noMoveBoard(game: MinoaGame): { color: StickColor; lines: number[] }[] {
    const [colored, black] = filledNoMoveBoard(game)
    return [...colored, { color: StickColor.Black, lines: black.slice(0, -1) }]
}

function noMoveLastLine(game: MinoaGame): number {
    const black = filledNoMoveBoard(game)[1]
    return black[black.length - 1]
}

function filledNoMoveBoard(game: MinoaGame): [{ color: StickColor; lines: number[] }[], number[]] {
    const colored = [
        { color: StickColor.Yellow, lines: EDGE_LINES.slice(0, 8) },
        { color: StickColor.Red, lines: EDGE_LINES.slice(8, 14) },
        { color: StickColor.Blue, lines: EDGE_LINES.slice(14, 20) }
    ]
    const state = hydrate(position(game, colored))
    const black: number[] = []
    while (state.board.hasBlackLine()) {
        const [next] = state.board.blackLines()
        black.push(next)
        state.board.place(StickColor.Black, next)
    }
    return [colored, black]
}

describe('Minoa first player', () => {
    const owner = { ownerId: 'owner', userIds: { [A]: 'owner', [B]: 'guest', [C]: 'guest2' } }

    it('gives red to the game creator or their opponent when asked', () => {
        for (const ids of [
            [A, B],
            [B, A]
        ]) {
            const creator = createGame(ids, { firstPlayer: FirstPlayer.Creator, ...owner })
            expect(
                engine.startGame(creator, { masterSeed: MASTER_SEED }).initialState.activePlayerIds
            ).toEqual([A])
            const opponent = createGame(ids, { firstPlayer: FirstPlayer.Opponent, ...owner })
            expect(
                engine.startGame(opponent, { masterSeed: MASTER_SEED }).initialState.activePlayerIds
            ).toEqual([B])
        }
    })

    it('gives red to someone other than the creator of three when asked for the opponent', () => {
        for (let seed = 1; seed <= 8; seed++) {
            const game = createGame([A, B, C], { firstPlayer: FirstPlayer.Opponent, ...owner })
            const first = engine.startGame(game, { masterSeed: `${MASTER_SEED.slice(1)}${seed}` })
                .initialState.activePlayerIds[0]
            expect(first).not.toBe(A)
        }
    })

    it('draws red by lot, for creator and opponent alike', () => {
        const firsts = new Set<string>()
        for (let seed = 1; seed <= 8; seed++) {
            const game = createGame([A, B], owner)
            firsts.add(
                engine.startGame(game, { masterSeed: `${MASTER_SEED.slice(1)}${seed}` })
                    .initialState.activePlayerIds[0]
            )
        }
        expect(firsts).toEqual(new Set([A, B]))
    })

    it('leaves red to the draw when the creator does not play', () => {
        const firsts = new Set<string>()
        for (let seed = 1; seed <= 8; seed++) {
            const game = createGame([B, C], { firstPlayer: FirstPlayer.Creator, ...owner })
            firsts.add(
                engine.startGame(game, { masterSeed: `${MASTER_SEED.slice(1)}${seed}` })
                    .initialState.activePlayerIds[0]
            )
        }
        expect(firsts).toEqual(new Set([B, C]))
    })

    it('reads a missing choice as Random and refuses an unknown one', () => {
        expect(firstPlayerFromConfig({})).toBe(FirstPlayer.Random)
        expect(firstPlayerFromConfig({ firstPlayer: FirstPlayer.Creator })).toBe(
            FirstPlayer.Creator
        )
        expect(() => firstPlayerFromConfig({ firstPlayer: 'Nobody' })).toThrow(/Unknown/)
    })
})

describe('Minoa playouts', () => {
    it.each([2, 3, 4])('ends every random game of %i players with a valid result', (count) => {
        const ids = [A, B, C, D].slice(0, count)
        const reasons = new Set<EndReason>()
        for (let seed = 0; seed < 15; seed++) {
            const game = createGame(ids)
            const finished = playToEnd(game, start(game), seed)
            assert(MinoaGameStateValidator.Check(finished), 'A finished game must be canonical')
            expect(finished.machineState).toBe(MachineState.EndOfGame)
            expect(finished.winningPlayerIds.length).toBeGreaterThan(0)
            expect(finished.turnManager.series.length).toBeLessThanOrEqual(count + 1)
            assertExists(finished.endReason, 'A finished game says why it ended')
            reasons.add(finished.endReason)
            const state = hydrate(finished)
            expect(state.board.countOf(StickColor.Black)).toBeLessThanOrEqual(60)
            const total = state.sides().reduce((sum, side) => sum + state.sideScoreOf(side[0]), 0)
            expect(total).toBeLessThanOrEqual(96)
        }
        expect(reasons.size).toBeGreaterThan(0)
    })

    it('deals and plays the same game from the same seed', () => {
        const game = createGame([A, B, C])
        const first = playToEnd(game, start(game), 3)
        const again = playToEnd(game, start(game), 3)
        expect(again.board).toEqual(first.board)
    })

    it('offers every legal line and nothing else', () => {
        const game = two()
        const state = start(game)
        const actions = legalActions(game, state)
        expect(actions).toHaveLength(LINE_COUNT)
        expect(new Set(actions.map((action) => action.line)).size).toBe(LINE_COUNT)
    })
})
