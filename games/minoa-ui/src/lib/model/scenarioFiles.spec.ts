import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ActionSource, GameEngine, type Game } from '@tabletop/common'
import {
    ActionType,
    EndReason,
    HydratedMinoaGameState,
    LINES,
    MachineState,
    MinoaGameStateValidator,
    MinoaRuntime,
    POSTS,
    StickColor,
    lineAt,
    type MinoaGameState,
    type PlaceStick
} from '@tabletop/minoa'
import { postName } from '$lib/board/coordinates.js'

// Built from this file's path: the client build Vitest runs turns new URL(..., import.meta.url)
// into an asset lookup.
const FOLDER = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios')

const files = readdirSync(FOLDER).filter((name) => name.endsWith('.json'))
const engine = new GameEngine(MinoaRuntime)

function load(name: string): { game: Game; state: MinoaGameState } {
    return JSON.parse(readFileSync(join(FOLDER, `${name}.json`), 'utf8'))
}

function line(a: string, b: string): number {
    const at = (name: string) => {
        const coords = POSTS.find((post) => postName(post) === name)
        if (coords === undefined) throw Error(`No post ${name}`)
        return coords
    }
    const found = lineAt(at(a), at(b))
    if (found === undefined) throw Error(`No line joins ${a} and ${b}`)
    return found
}

let counter = 0
function place(game: Game, state: MinoaGameState, placed: number): MinoaGameState {
    counter += 1
    const [playerId] = state.activePlayerIds
    const action: PlaceStick = {
        id: `scenario-${counter}`,
        gameId: game.id,
        source: ActionSource.User,
        playerId,
        type: ActionType.PlaceStick,
        line: placed
    }
    return engine.executeCanonicalAction({ game, state, action }).updatedState
}

const hydrate = (state: MinoaGameState) => new HydratedMinoaGameState(state)
const anyOtherBlack = (state: MinoaGameState, except: number) => {
    const other = hydrate(state)
        .board.blackLines()
        .find((candidate) => candidate !== except)
    if (other === undefined) throw Error('Another black line is open')
    return other
}

describe('the scenarios the harness offers', () => {
    it.each(files)('%s is a position to start from, written by build-scenarios', (name) => {
        const { game, state } = JSON.parse(readFileSync(join(FOLDER, name), 'utf8'))
        expect(MinoaGameStateValidator.Check(state)).toBe(true)
        expect(game.id).toBe(`scenario-${name.replace(/\.json$/, '')}`)
        expect(state.gameId).toBe(game.id)
        expect(state.machineState).toBe(MachineState.TakingTurn)
    })

    it('Closing off: the ring round D5 takes no closing stick; the near corner closes', () => {
        const { game, state } = load('closing-off')
        const forbidden = new Set(
            LINES.filter((each) => !each.edge)
                .map((each) => each.index)
                .filter(
                    (each) =>
                        hydrate(state).board.isVacant(each) &&
                        !hydrate(state).board.blackLines().includes(each)
                )
        )
        expect(forbidden.has(line('C4', 'C5'))).toBe(true)
        expect(() => place(game, state, line('C4', 'C5'))).toThrow()
        const closed = place(game, state, line('A1', 'B2'))
        expect(hydrate(closed).board.regions()).toHaveLength(2)
    })

    it("Filling the edge: Alice's last stick fills the edge with Bob's, and play goes on", () => {
        const { game, state } = load('filling-the-edge')
        const filled = place(game, state, line('F9', 'E9'))
        expect(hydrate(filled).board.vacantEdgeLines()).toEqual([])
        expect(hydrate(filled).board.countOf(StickColor.Blue)).toBe(12)
        expect(filled.machineState).toBe(MachineState.TakingTurn)
        const black = place(game, state, anyOtherBlack(state, -1))
        expect(hydrate(black).board.countOf(StickColor.Blue)).toBe(0)
    })

    it('Last region: D4–E4 ends the game, Alice winning 55 to 41; another stick does not', () => {
        const { game, state } = load('last-region')
        const ended = place(game, state, line('D4', 'E4'))
        expect(ended.endReason).toBe(EndReason.AllAssigned)
        expect(ended.winningPlayerIds).toEqual(['player-1'])
        expect(MinoaRuntime.scoring?.finalScores(ended)).toEqual({
            'player-1': 55,
            'player-2': 41
        })
        const going = place(game, state, anyOtherBlack(state, line('D4', 'E4')))
        expect(going.machineState).toBe(MachineState.TakingTurn)
    })

    it("Partners: Carol's last stick on F9–E9 wins for red and yellow; elsewhere it does not", () => {
        const { game, state } = load('partners')
        expect(state.activePlayerIds).toEqual(['player-3'])
        const ended = place(game, state, line('F9', 'E9'))
        expect(ended.endReason).toBe(EndReason.AllAssigned)
        expect(ended.winningPlayerIds.toSorted()).toEqual(['player-1', 'player-3'])
        const going = place(game, state, anyOtherBlack(state, -1))
        expect(going.machineState).toBe(MachineState.TakingTurn)
    })

    it('Shared region: the region of blue and yellow gates is sealed and scores for no one', () => {
        const { game, state } = load('shared-region')
        const regions = hydrate(state).board.regions()
        expect(regions).toHaveLength(4)
        const shared = regions.filter((region) => region.owner === undefined)
        expect(shared).toHaveLength(1)
        for (const edge of shared[0].edgeLines)
            expect(hydrate(state).board.isVacant(edge)).toBe(false)
        let split = state
        for (const [a, b] of [
            ['A5', 'B5'],
            ['B5', 'C5'],
            ['C5', 'D5'],
            ['D5', 'E5']
        ])
            split = place(game, split, line(a, b))
        expect(
            hydrate(split)
                .board.regions()
                .every((region) => region.owner !== undefined)
        ).toBe(true)
        expect(split.machineState).toBe(MachineState.EndOfGame)
    })

    it("No move left: Bob's last black stick leaves Carol stuck, ending the game", () => {
        const { game, state } = load('no-move-left')
        expect(state.activePlayerIds).toEqual(['player-2'])
        const [last] = hydrate(state).board.blackLines()
        const ended = place(game, state, last)
        expect(ended.endReason).toBe(EndReason.NoMove)
        expect(ended.stuckPlayerId).toBe('player-3')
    })
})
