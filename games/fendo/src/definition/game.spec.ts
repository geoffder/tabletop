import { describe, expect, it } from 'vitest'
import { assert, Color, GameResult } from '@tabletop/common'
import { FendoRuntime } from './runtime.js'
import {
    orangePawnsFromConfig,
    sizeFromConfig,
    WhitePlayer,
    whitePawnsFromConfig,
    whitePlayerFromConfig
} from './config.js'
import { MachineState } from './states.js'
import { ActionType } from './actions.js'
import {
    FendoGameStateValidator,
    HydratedFendoGameState,
    type FendoGameState
} from '../model/gameState.js'
import { HydratedFendoBoard, pawnColor } from '../model/board.js'
import { EndReason } from '../model/ending.js'
import { geometryOf, SIDES } from '../model/geometry.js'
import type { BoardSize } from '../model/sets.js'
import type { MovePawn } from '../actions/movePawn.js'
import { isBuildFence, type BuildFence } from '../actions/buildFence.js'
import { isPlacePawn, type PlacePawn } from '../actions/placePawn.js'
import {
    actionBase as base,
    createGame as createTestGame,
    engine,
    execute,
    legalActions,
    MASTER_SEED,
    playToEnd,
    type FendoConfig,
    type FendoGame
} from './tests/playthrough.js'

const W = 'white'
const O = 'orange'
const geometry = geometryOf(7)
const sq = (name: string) => geometry.parseSquare(name)
const edge = (name: string) => geometry.parseEdge(name)

function createGame(
    config: FendoConfig = {},
    owner?: { ownerId: string; userIds: Record<string, string> }
) {
    return createTestGame(config, [W, O], owner)
}

function start(game: FendoGame): FendoGameState {
    return engine.startGame(game, { startingPositions: { playerIds: [W, O] } }).initialState
}

function moveAction(game: FendoGame, playerId: string, pawnId: number, to: number): MovePawn {
    return { ...base(game, playerId), type: ActionType.MovePawn, pawnId, to }
}

function fenceAction(game: FendoGame, playerId: string, pawnId: number, at: number): BuildFence {
    return { ...base(game, playerId), type: ActionType.BuildFence, pawnId, edge: at }
}

function placeAction(game: FendoGame, playerId: string, to: number): PlacePawn {
    return { ...base(game, playerId), type: ActionType.PlacePawn, to }
}

function idAt(state: FendoGameState, square: string): number {
    const pawn = state.board.pawns.find((candidate) => candidate.square === sq(square))
    assert(pawn !== undefined, `A pawn stands on ${square}`)
    return pawn.id
}

// Every groove between the squares listed and the rest of the board.
function wallsAround(squares: string[]): string[] {
    const inside = new Set(squares.map(sq))
    const walls = new Set<number>()
    for (const square of inside) {
        for (const side of SIDES) {
            const groove = geometry.edgeOn(square, side)
            if (groove === undefined) continue
            if (!inside.has(geometry.neighborAcross(square, groove))) walls.add(groove)
        }
    }
    return [...walls].map((groove) => geometry.edgeName(groove))
}

// The started game with White's pawns on `white`, Orange's on `orange`, fences in `fences`, and
// `toMove` to move.
function position(
    game: FendoGame,
    white: string[],
    orange: string[],
    fences: string[] = [],
    toMove: string = W
): FendoGameState {
    const state = start(game)
    state.board.pawns = [
        ...white.map((square, index) => ({ id: index, square: sq(square) })),
        ...orange.map((square, index) => ({ id: 7 + index, square: sq(square) }))
    ]
    state.board.fences = fences.map((name, id) => ({ id, edge: edge(name) }))
    const [turn] = state.turnManager.series
    state.turnManager.series = [{ ...turn, playerId: toMove }]
    state.activePlayerIds = [toMove]
    assert(FendoGameStateValidator.Check(state), 'The position is canonical')
    return state
}

const board = (state: FendoGameState) => new HydratedFendoBoard(state.board)
const names = (squares: number[]) => squares.map((square) => geometry.squareName(square)).sort()

describe('The board', () => {
    it('names squares A1 to G7, A1 at the bottom left as White sees it', () => {
        expect(geometry.squareName(0)).toBe('A1')
        expect(geometry.squareName(6)).toBe('G1')
        expect(geometry.squareName(48)).toBe('G7')
        expect(sq('D4')).toBe(24)
        for (const name of ['H1', 'A0', 'A8', 'a1', '']) expect(() => sq(name)).toThrow()
    })

    it('has a groove between every two neighbouring squares and none on the rim', () => {
        for (const size of [7, 9, 11] satisfies BoardSize[]) {
            expect(geometryOf(size).edges).toHaveLength(2 * size * (size - 1))
        }
        expect(geometry.edgeName(edge('D4-E4'))).toBe('D4-E4')
        expect(geometry.edgeName(edge('D5-D4'))).toBe('D4-D5')
        expect(geometry.edgeOn(sq('A1'), SIDES[2])).toBeUndefined()
        expect(() => edge('A1-C1')).toThrow()
    })

    it('starts each player with one pawn on the middle square of their side', () => {
        for (const [size, white, orange] of [
            ['7', 'D1', 'D7'],
            ['9', 'E1', 'E9'],
            ['11', 'F1', 'F11']
        ]) {
            const state = start(createGame({ size }))
            const sizeGeometry = geometryOf(sizeFromConfig({ size }))
            expect(
                state.board.pawns.map((pawn) => [
                    pawnColor(pawn.id),
                    sizeGeometry.squareName(pawn.square)
                ])
            ).toEqual([
                [Color.White, white],
                [Color.Orange, orange]
            ])
            expect(state.board.fences).toEqual([])
            expect(state.machineState).toBe(MachineState.TakingTurn)
            expect(state.activePlayerIds).toEqual([W])
        }
    })

    it('keeps the rest of each set in reserve, fewer under a handicap', () => {
        const full = new HydratedFendoGameState(start(createGame()))
        expect(full.reserveOf(W)).toEqual([1, 2, 3, 4, 5, 6])
        expect(full.reserveOf(O)).toEqual([8, 9, 10, 11, 12, 13])
        const handicapped = new HydratedFendoGameState(
            start(createGame({ whitePawns: '5', orangePawns: '6' }))
        )
        expect(handicapped.reserveOf(W)).toEqual([1, 2, 3, 4])
        expect(handicapped.reserveOf(O)).toEqual([8, 9, 10, 11, 12])
    })
})

describe('Moving a pawn', () => {
    it('moves any distance in a straight line, turning once at a right angle', () => {
        const state = position(createGame(), ['D4'], ['G7'])
        const reach = names(board(state).reachFrom(sq('D4')))
        // On an empty board, a pawn reaches every square but its own and G7.
        expect(reach).toHaveLength(47)
        expect(reach).not.toContain('D4')
    })

    it('stops before a pawn and never passes over one', () => {
        const state = position(createGame(), ['A1'], ['A3', 'B1'])
        expect(names(board(state).reachFrom(sq('A1')))).toEqual(
            names(['A2', 'B2', 'C2', 'D2', 'E2', 'F2', 'G2'].map(sq))
        )
    })

    it('never crosses a fence, and turns only once', () => {
        // A1 is walled in on the right; up the A file, then right along any row it reaches.
        const state = position(createGame(), ['A1'], ['G7'], ['A1-B1', 'A3-B3', 'A3-A4'])
        expect(names(board(state).reachFrom(sq('A1')))).toEqual(
            names([sq('A2'), sq('A3'), ...['B2', 'C2', 'D2', 'E2', 'F2', 'G2'].map(sq)])
        )
    })

    it('needs a fence it can build at the square it stops on', () => {
        // D4 joins the A–C columns, the E–G columns and the empty D file above and below it.
        // A pawn stopping there could fence none of its sides: each would close off an empty
        // part of the D file or leave several pawns on both sides.
        const line = [1, 2, 3, 5, 6, 7].flatMap((row) => [`C${row}-D${row}`, `D${row}-E${row}`])
        const game = createGame()
        const state = position(game, ['A4', 'A1', 'A7'], ['G1', 'G7'], line)
        const hydrated = new HydratedFendoGameState(state)
        const pawn = idAt(state, 'A4')
        expect(names(hydrated.board.reachFrom(sq('A4')))).toContain('D4')
        expect(names(hydrated.board.moveTargets(pawn))).not.toContain('D4')
        expect(() => execute(game, state, moveAction(game, W, pawn, sq('D4')))).toThrow()
    })

    it('refuses a pawn in a closed area', () => {
        const game = createGame()
        const state = position(game, ['A1', 'D4'], ['G7'], wallsAround(['A1']))
        expect(() =>
            execute(game, state, moveAction(game, W, idAt(state, 'A1'), sq('A2')))
        ).toThrow()
        expect(() =>
            execute(game, state, fenceAction(game, W, idAt(state, 'A1'), edge('A1-A2')))
        ).toThrow()
    })

    it("refuses the opponent's pawn", () => {
        const game = createGame()
        const state = start(game)
        expect(() =>
            execute(game, state, moveAction(game, W, idAt(state, 'D7'), sq('D6')))
        ).toThrow()
    })

    it('then builds with the pawn it moved, on a side of its new square', () => {
        const game = createGame()
        let state = start(game)
        state = execute(game, state, moveAction(game, W, idAt(state, 'D1'), sq('D3')))
        expect(state.machineState).toBe(MachineState.BuildingFence)
        expect(state.activePlayerIds).toEqual([W])
        expect(() => execute(game, state, fenceAction(game, W, 0, edge('D1-D2')))).toThrow()
        expect(() => execute(game, state, fenceAction(game, W, 7, edge('D6-D7')))).toThrow()
        expect(() => execute(game, state, moveAction(game, W, 0, sq('D4')))).toThrow()
        state = execute(game, state, fenceAction(game, W, 0, edge('D3-D4')))
        expect(state.board.fences).toEqual([{ id: 0, edge: edge('D3-D4') }])
        expect(state.machineState).toBe(MachineState.TakingTurn)
        expect(state.activePlayerIds).toEqual([O])
    })

    it('may build without moving', () => {
        const game = createGame()
        let state = start(game)
        state = execute(game, state, fenceAction(game, W, 0, edge('D1-E1')))
        expect(state.board.pawns.find((pawn) => pawn.id === 0)?.square).toBe(sq('D1'))
        expect(state.board.fences).toHaveLength(1)
        expect(state.activePlayerIds).toEqual([O])
    })
})

describe('Building a fence', () => {
    const fenceIsLegal = (state: FendoGameState, square: string, groove: string) =>
        board(state).legalFences(sq(square)).includes(edge(groove))

    it('may divide nothing', () => {
        expect(fenceIsLegal(start(createGame()), 'D1', 'D1-D2')).toBe(true)
    })

    it('may close off an area round exactly one pawn', () => {
        // A1 opens only onto B1: the groove between them closes White's corner pawn off alone.
        const state = position(createGame(), ['A1', 'D4'], ['G7'], ['A1-A2'])
        expect(fenceIsLegal(state, 'A1', 'A1-B1')).toBe(true)
    })

    it('may not close off an empty area', () => {
        const state = position(createGame(), ['A2', 'D4'], ['G7'], ['A1-B1'])
        expect(fenceIsLegal(state, 'A2', 'A1-A2')).toBe(false)
    })

    it('may not part the open area into two holding several pawns each', () => {
        // Every groove along the D/E line is fenced but D4-E4: fencing it parts A–D from E–G.
        const line = [1, 2, 3, 5, 6, 7].map((row) => `D${row}-E${row}`)
        const state = position(createGame(), ['A1', 'D4'], ['G7', 'G1'], line)
        expect(fenceIsLegal(state, 'D4', 'D4-E4')).toBe(false)
    })

    it('may close the last open area into two closed ones', () => {
        const line = [1, 2, 3, 5, 6, 7].map((row) => `D${row}-E${row}`)
        const state = position(createGame(), ['D4'], ['G7'], line)
        expect(fenceIsLegal(state, 'D4', 'D4-E4')).toBe(true)
    })

    it('goes only on an open side of the pawn’s own square', () => {
        const game = createGame()
        const state = position(game, ['D4'], ['G7'], ['D4-D5'])
        const pawn = idAt(state, 'D4')
        expect(() => execute(game, state, fenceAction(game, W, pawn, edge('D4-D5')))).toThrow()
        expect(() => execute(game, state, fenceAction(game, W, pawn, edge('E4-F4')))).toThrow()
    })

    it('records the areas it closes', () => {
        const game = createGame()
        const state = position(game, ['A1', 'D4'], ['G7'], ['A1-A2'])
        const next = engine.executeCanonicalAction({
            game,
            state,
            action: fenceAction(game, W, idAt(state, 'A1'), edge('A1-B1'))
        })
        const [action] = next.processedActions
        assert(isBuildFence(action), 'A fence was built')
        expect(action.metadata?.closed).toEqual([{ pawnId: idAt(state, 'A1'), squares: 1 }])
        const open = engine.executeCanonicalAction({
            game,
            state: start(game),
            action: fenceAction(game, W, 0, edge('D1-D2'))
        })
        const [opening] = open.processedActions
        assert(isBuildFence(opening), 'A fence was built')
        expect(opening.metadata?.closed).toEqual([])
    })
})

describe('Placing a pawn', () => {
    it('goes on an empty square one move from a pawn of yours in the open area', () => {
        const game = createGame()
        const state = position(game, ['A1', 'G4'], ['G7'], [...wallsAround(['A1']), 'G4-G5'])
        const hydrated = new HydratedFendoGameState(state)
        // A1 is closed, so only G4 counts: its rows and files, and one turn off them.
        expect(names(hydrated.placements(W))).toEqual(
            names(new HydratedFendoBoard(state.board).reachFrom(sq('G4')))
        )
    })

    it('takes the next pawn from the reserve and builds no fence', () => {
        const game = createGame()
        let state = start(game)
        const result = engine.executeCanonicalAction({
            game,
            state,
            action: placeAction(game, W, sq('A1'))
        })
        state = result.updatedState
        const [action] = result.processedActions
        assert(isPlacePawn(action), 'A pawn was placed')
        expect(action.metadata?.pawnId).toBe(1)
        expect(state.board.pawns).toContainEqual({ id: 1, square: sq('A1') })
        expect(state.board.fences).toEqual([])
        expect(state.activePlayerIds).toEqual([O])
    })

    it('is refused off the reach of your pawns, and once the reserve is empty', () => {
        const game = createGame({ whitePawns: '5' })
        const blocked = position(game, ['D1'], ['G7', 'G6'], wallsAround(['D1']))
        expect(new HydratedFendoGameState(blocked).placements(W)).toEqual([])
        expect(() => execute(game, blocked, placeAction(game, W, sq('A7')))).toThrow()
        const spent = position(game, ['A1', 'C1', 'E1', 'G1', 'A3'], ['G7'])
        expect(new HydratedFendoGameState(spent).placements(W)).toEqual([])
        expect(() => execute(game, spent, placeAction(game, W, sq('D4')))).toThrow()
    })
})

describe('Passing', () => {
    it('passes a player with no action, and records the pass on the turn before', () => {
        const game = createGame({ whitePawns: '5' })
        // White's only pawn in play is closed in, so White can neither build nor place.
        const state = position(game, ['A1'], ['D4', 'G7'], wallsAround(['A1', 'A2']), O)
        expect(new HydratedFendoGameState(state).canAct(W)).toBe(false)
        const result = engine.executeCanonicalAction({
            game,
            state,
            action: fenceAction(game, O, idAt(state, 'D4'), edge('D4-D5'))
        })
        const [action] = result.processedActions
        assert(isBuildFence(action), 'A fence was built')
        expect(action.metadata?.passedPlayerId).toBe(W)
        expect(result.updatedState.activePlayerIds).toEqual([O])
    })

    it('records no pass when the opponent can act', () => {
        const game = createGame()
        const result = engine.executeCanonicalAction({
            game,
            state: start(game),
            action: fenceAction(game, W, 0, edge('D1-D2'))
        })
        const [action] = result.processedActions
        assert(isBuildFence(action), 'A fence was built')
        expect(action.metadata?.passedPlayerId).toBeUndefined()
    })

    it('always leaves some pawn in an open area able to build', () => {
        // Random positions: whatever the fences, one of the open area's pawns can fence.
        for (let seed = 0; seed < 12; seed += 1) {
            const game = createGame()
            let state = start(game)
            let steps = 0
            while (state.machineState !== MachineState.EndOfGame && steps < 400) {
                const hydrated = new HydratedFendoGameState(state)
                const open = hydrated.board.openArea()
                assert(open !== undefined, 'The game goes on while an open area remains')
                expect(open.pawnIds.some((id) => hydrated.board.canBuildWith(id))).toBe(true)
                const actions = legalActions(game, state)
                state = execute(
                    game,
                    state,
                    actions[(seed * 7919 + steps * 104729) % actions.length]
                )
                steps += 1
            }
        }
    })
})

describe('The end of the game', () => {
    it('ends when the last fence closes the open area, the larger territory winning', () => {
        const game = createGame()
        // Two pawns, the board parted by the D/E line but for D4-E4.
        const line = [1, 2, 3, 5, 6, 7].map((row) => `D${row}-E${row}`)
        const state = position(game, ['D4'], ['G7'], line)
        const result = engine.executeCanonicalAction({
            game,
            state,
            action: fenceAction(game, W, idAt(state, 'D4'), edge('D4-E4'))
        })
        const end = new HydratedFendoGameState(result.updatedState)
        expect(end.machineState).toBe(MachineState.EndOfGame)
        expect(end.result).toBe(GameResult.Win)
        expect(end.winningPlayerIds).toEqual([W])
        expect(end.endReason()).toBe(EndReason.Enclosed)
        expect(end.activePlayerIds).toEqual([])
        expect(FendoRuntime.scoring?.finalScores(end)).toEqual({ [W]: 28, [O]: 21 })
        const [action] = result.processedActions
        assert(isBuildFence(action), 'A fence was built')
        expect(action.metadata?.ending).toEqual({
            reason: EndReason.Enclosed,
            winnerId: W,
            white: 28,
            orange: 21
        })
    })

    it('plays 7×7 on past a majority', () => {
        const game = createGame()
        // White closes off the A–D half (28 squares) while Orange still has two pawns in play.
        const line = [1, 2, 3, 5, 6, 7].map((row) => `D${row}-E${row}`)
        const state = position(game, ['D4'], ['G7', 'F5'], line)
        const next = execute(game, state, fenceAction(game, W, idAt(state, 'D4'), edge('D4-E4')))
        expect(next.machineState).toBe(MachineState.TakingTurn)
        expect(next.activePlayerIds).toEqual([O])
    })

    it('ends a 9×9 game as soon as a colour holds 41 squares', () => {
        const game = createGame({ size: '9' })
        const nine = geometryOf(9)
        const state = start(game)
        // White's pawn on E5; the E/F line fenced but for E5-F5. Closing it gives White the A–E
        // half, 45 squares, while Orange still has two pawns in the F–I half.
        state.board.pawns = [
            { id: 0, square: nine.parseSquare('E5') },
            { id: 7, square: nine.parseSquare('I9') },
            { id: 8, square: nine.parseSquare('G3') }
        ]
        state.board.fences = [1, 2, 3, 4, 6, 7, 8, 9].map((row, id) => ({
            id,
            edge: nine.parseEdge(`E${row}-F${row}`)
        }))
        const next = new HydratedFendoGameState(
            execute(game, state, fenceAction(game, W, 0, nine.parseEdge('E5-F5')))
        )
        expect(next.machineState).toBe(MachineState.EndOfGame)
        expect(next.endReason()).toBe(EndReason.Majority)
        expect(next.winningPlayerIds).toEqual([W])
        expect(FendoRuntime.scoring?.finalScores(next)).toEqual({ [W]: 45, [O]: 0 })
    })

    it('ends every random game of every size with a single winner', () => {
        for (const size of ['7', '9', '11']) {
            const games = size === '7' ? 12 : 4
            for (let seed = 0; seed < games; seed += 1) {
                const game = createGame({ size })
                const end = new HydratedFendoGameState(playToEnd(game, start(game), seed))
                assert(FendoGameStateValidator.Check(end.dehydrate()), 'The end is canonical')
                expect(end.result).toBe(GameResult.Win)
                expect(end.winningPlayerIds).toHaveLength(1)
                const scores = FendoRuntime.scoring?.finalScores(end) ?? {}
                const [winner] = end.winningPlayerIds
                expect(scores[winner]).toBeGreaterThan(scores[end.opponentOf(winner)])
                // Only each player's latest turns are kept.
                expect(end.turnManager.series.length).toBeLessThanOrEqual(3)
                if (end.endReason() === EndReason.Enclosed) {
                    expect(scores[W] + scores[O]).toBe(end.board.geometry.squareCount)
                }
            }
        }
    }, 120000)
})

describe('Submitted numbers', () => {
    it('refuses fractional and far-off squares and grooves', () => {
        const game = createGame()
        const state = start(game)
        for (const to of [0.5, -1, 49, 1e9, sq('D2') + 0.25]) {
            expect(() => execute(game, state, moveAction(game, W, 0, to))).toThrow()
            expect(() => execute(game, state, placeAction(game, W, to))).toThrow()
        }
        for (const at of [edge('D1-D2') + 0.5, -2, 2 * 6 + 0, 97, 1e9]) {
            expect(() => execute(game, state, fenceAction(game, W, 0, at))).toThrow()
        }
    })
})

describe('Configuration', () => {
    it('reads each option, defaulting a missing one and refusing an unknown one', () => {
        expect(sizeFromConfig({})).toBe(7)
        expect(sizeFromConfig({ size: '11' })).toBe(11)
        expect(() => sizeFromConfig({ size: '8' })).toThrow()
        expect(whitePlayerFromConfig({})).toBe(WhitePlayer.Random)
        expect(whitePlayerFromConfig({ whitePlayer: WhitePlayer.Opponent })).toBe(
            WhitePlayer.Opponent
        )
        expect(() => whitePlayerFromConfig({ whitePlayer: 'Nobody' })).toThrow()
        expect(whitePawnsFromConfig({})).toBe(7)
        expect(orangePawnsFromConfig({ orangePawns: '5' })).toBe(5)
        expect(() => whitePawnsFromConfig({ whitePawns: '4' })).toThrow()
        expect(() => orangePawnsFromConfig({ orangePawns: 6 })).toThrow()
    })

    it('gives White to the creator or the opponent when asked', () => {
        const owner = { ownerId: 'u2', userIds: { [W]: 'u1', [O]: 'u2' } }
        const whiteOf = (whitePlayer: WhitePlayer, seed: string) => {
            const game = createGame({ whitePlayer }, owner)
            const { initialState } = engine.startGame(game, { masterSeed: seed })
            return initialState.players.find((player) => player.color === Color.White)?.playerId
        }
        const seeds = Array.from({ length: 8 }, (_, index) => `${index + 1}`.padStart(32, '0'))
        for (const seed of seeds) {
            expect(whiteOf(WhitePlayer.Creator, seed)).toBe(O)
            expect(whiteOf(WhitePlayer.Opponent, seed)).toBe(W)
        }
        const drawn = new Set(seeds.map((seed) => whiteOf(WhitePlayer.Random, seed)))
        expect(drawn).toEqual(new Set([W, O]))
    })

    it('draws White at random when the creator does not play', () => {
        const owner = { ownerId: 'someone-else', userIds: { [W]: 'u1', [O]: 'u2' } }
        const seeds = Array.from({ length: 8 }, (_, index) => `${index + 1}`.padStart(32, '0'))
        const drawn = new Set(
            seeds.map((seed) => {
                const game = createGame({ whitePlayer: WhitePlayer.Creator }, owner)
                const { initialState } = engine.startGame(game, { masterSeed: seed })
                return initialState.turnManager.turnOrder[0]
            })
        )
        expect(drawn).toEqual(new Set([W, O]))
    })

    it('deals and plays the same game from the same seed', () => {
        const play = () => {
            const game = createGame()
            const { initialState } = engine.startGame(game, { masterSeed: MASTER_SEED })
            return playToEnd(game, initialState, 3)
        }
        const first = play()
        const second = play()
        expect(second.board).toEqual(first.board)
        expect(second.winningPlayerIds).toEqual(first.winningPlayerIds)
    })
})
