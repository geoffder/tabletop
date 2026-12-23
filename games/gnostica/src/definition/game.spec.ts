import { describe, expect, it } from 'vitest'
import { assert, validateGameResult } from '@tabletop/common'
import { isMajor } from '../model/cards.js'
import { GnosticaGameStateValidator } from '../model/gameState.js'
import { Repetition, Sides } from './config.js'
import { MachineState } from './states.js'
import { createGame, hydrate, playerIdsFor, playout, startGame } from './tests/playthrough.js'

describe('Gnostica setup', () => {
    it('deals six cards to each colour and lays nine territories', () => {
        const { state } = startGame(createGame({}, playerIdsFor(3)))
        expect(state.machineState).toBe(MachineState.Bidding)
        expect(state.factions).toHaveLength(3)
        for (const faction of state.factions) expect(faction.hand).toHaveLength(6)
        expect(state.board.territories).toHaveLength(9)
        expect(state.deck.remaining).toBe(78 - 18 - 9)
        expect(state.activePlayerIds).toHaveLength(3)
    })

    it('gives each player two colours in the two-colour game', () => {
        const { state } = startGame(createGame({ sides: Sides.TwoColours }))
        expect(state.factions).toHaveLength(4)
        const hydrated = hydrate(state)
        for (const player of state.players)
            expect(hydrated.factionsOf(player.playerId)).toHaveLength(2)
    })

    it('lays only minor arcana as territories when majors are kept off the starting board', () => {
        for (let game = 0; game < 20; game++) {
            const { state } = startGame(createGame({ minorStartingBoard: true }, playerIdsFor(4)))
            const board = state.board.territories.map((territory) => territory.cardId)
            expect(board).toHaveLength(9)
            expect(board.filter(isMajor)).toEqual([])
            for (const faction of state.factions) expect(faction.hand).toHaveLength(6)
            const every = [...board, ...state.factions.flatMap((f) => f.hand), ...state.deck.items]
            expect(new Set(every).size).toBe(78)
            expect(state.deck.remaining).toBe(78 - 24 - 9)
        }
    })
})

const VARIANTS: { name: string; players: number; config: Record<string, string | boolean> }[] = [
    { name: 'two players', players: 2, config: {} },
    { name: 'three players', players: 3, config: {} },
    { name: 'two colours each', players: 2, config: { sides: Sides.TwoColours } },
    { name: 'teams of two', players: 4, config: { sides: Sides.Teams } },
    { name: 'teams of three', players: 6, config: { sides: Sides.Teams } },
    { name: 'Star Wheel', players: 3, config: { starWheel: true } },
    { name: 'no majors on the starting board', players: 3, config: { minorStartingBoard: true } },
    { name: 'refresh after a repeat', players: 2, config: { repetition: Repetition.Refresh } },
    { name: 'draw on the third repetition', players: 2, config: { repetition: Repetition.Draw } },
    { name: 'no repeats', players: 2, config: { repetition: Repetition.Superko } }
]

describe('random playouts', () => {
    for (const variant of VARIANTS) {
        it(`finish with a result: ${variant.name}`, () => {
            for (let seed = 1; seed <= 10; seed++) {
                const game = createGame(variant.config, playerIdsFor(variant.players))
                const { state } = playout(game, seed)
                expect(state.machineState, `seed ${seed}`).toBe(MachineState.EndOfGame)
                expect(state.result).toBeDefined()
                assert(GnosticaGameStateValidator.Check(state), 'A finished game is valid')
                expect(() => validateGameResult(state), `seed ${seed}`).not.toThrow()
            }
        }, 120_000)
    }
})
