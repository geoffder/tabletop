import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flushSync } from 'svelte'
import { GameStorage, type Game, type GameState, type HydratedGameState } from '@tabletop/common'
import {
    BridgedContext,
    GameSession,
    createHarnessAppContext,
    type GameUiDefinition
} from '@tabletop/frontend-components'
import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import {
    geometryOf,
    FendoRuntime,
    type HydratedFendoGameState,
    type FendoGameState
} from '@tabletop/fendo'
import { FendoGameColorizer } from '$lib/definitions/colorizer.js'
import { UiDefinition } from '$lib/definitions/definition.js'
import { FendoGameSession } from './session.svelte.js'

const HARNESS_USER = 'harness-user'
const ALICE = 'player-1'

const gameUI = {
    load: async () => {
        throw Error('The session spec does not render a table')
    },
    mount: () => {
        throw Error('The session spec does not render a table')
    }
}

const runtime: GameUIRuntime<FendoGameState, HydratedFendoGameState> = {
    ...FendoRuntime,
    sessionClass: FendoGameSession,
    colorizer: new FendoGameColorizer(),
    gameUI
}

const definition: GameUiDefinition<GameState, HydratedGameState> = {
    info: UiDefinition.info,
    async runtime() {
        return {
            ...FendoRuntime,
            sessionClass: GameSession,
            colorizer: runtime.colorizer,
            gameUI
        }
    }
}

// Built from this file's path: the client build Vitest runs turns new URL(..., import.meta.url)
// into an asset lookup.
const SCENARIOS = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios')

// The harness's Closing off: Alice (White, the harness user) to move, her pawns on B2, walled
// into a corner but for B2|C2, and on D4 in the open.
function closingOff() {
    const scenario = JSON.parse(readFileSync(join(SCENARIOS, 'closing-off.json'), 'utf8'))
    const game: Game = {
        ...scenario.game,
        storage: GameStorage.Local,
        players: scenario.game.players.map((player: { id: string }) => ({
            ...player,
            userId: player.id === ALICE ? HARNESS_USER : 'someone-else'
        }))
    }
    const state: FendoGameState = scenario.state
    return { game, state, actions: [] }
}

const geometry = geometryOf(7)
const sq = (name: string) => geometry.parseSquare(name)
const edge = (name: string) => geometry.parseEdge(name)
const B2 = sq('B2')
const D4 = sq('D4')
const D5 = sq('D5')
const OPEN_PAWN = 1

// The client build's window is Node's global, which has no events; the session's preferences
// listen for focus.
vi.stubGlobal('addEventListener', () => {})
vi.stubGlobal('removeEventListener', () => {})

const disposals: (() => void)[] = []
afterEach(() => {
    for (const dispose of disposals.splice(0)) dispose()
})

let current: FendoGameSession

async function aliceSession({ hotseat = false } = {}) {
    const prepared = closingOff()
    const { state, actions } = prepared
    const game = { ...prepared.game, hotseat }
    const app = createHarnessAppContext(definition)
    vi.spyOn(app.gameService, 'saveGameLocally').mockResolvedValue(undefined)
    const bridgedContext = new BridgedContext({
        authorizationService: app.authorizationService,
        gameService: app.gameService,
        chatService: app.chatService,
        gameId: game.id
    })
    const session = new FendoGameSession({
        gameService: app.gameService,
        bridgedContext,
        notificationService: app.notificationService,
        chatService: app.chatService,
        api: app.api,
        runtime,
        game,
        state,
        actions
    })
    disposals.push(() => {
        session.dispose()
        bridgedContext.dispose()
    })
    flushSync()
    current = session
    // The session presents its first state before it takes any action.
    await session.waitForVisibleTransitionSettled()
    return session
}

// A move or Undo has landed once the session has shown the state it leads to and history has let
// go of the step, on a timer.
async function settled(change: Promise<unknown>) {
    await change
    await current.waitForVisibleTransitionSettled()
    await new Promise((resolve) => setTimeout(resolve))
}

describe('A turn', () => {
    it('chooses a pawn, moves it, and fences beside where it stops', async () => {
        const session = await aliceSession()
        await session.chooseSquare(D4)
        expect(session.chosen?.id).toBe(OPEN_PAWN)
        expect(session.destinations.has(D5)).toBe(true)
        await settled(session.chooseSquare(D5))
        expect(session.gameState.actionCount).toBe(1)
        expect(session.selection).toEqual({})
        expect(session.builder?.square).toBe(D5)
        expect(session.grooves.has(edge('D5-D6'))).toBe(true)
        await settled(session.chooseGroove(edge('D5-D6')))
        expect(session.gameState.actionCount).toBe(2)
        expect(session.gameState.activePlayerIds).toEqual(['player-2'])
    })

    it('fences beside a pawn without moving it, offering only the legal grooves', async () => {
        const session = await aliceSession()
        await session.chooseSquare(B2)
        expect([...session.grooves]).toEqual([edge('B2-C2')])
        await settled(session.chooseGroove(edge('B2-C2')))
        expect(session.gameState.territory()).toMatchObject({ white: 4 })
    })

    it('places a pawn from the reserve on a square one move from a pawn in the open area', async () => {
        const session = await aliceSession()
        session.togglePlacing()
        expect(session.placing).toBe(true)
        expect(session.placements.has(sq('E4'))).toBe(true)
        await settled(session.chooseSquare(sq('E4')))
        expect(session.gameState.board.pawnAt(sq('E4'))?.id).toBe(2)
        expect(session.gameState.activePlayerIds).toEqual(['player-2'])
    })

    it('lets go of the chosen pawn on a tap elsewhere, or on a second tap', async () => {
        const session = await aliceSession()
        await session.chooseSquare(D4)
        await session.chooseSquare(sq('G1'))
        expect(session.chosen).toBeUndefined()
        await session.chooseSquare(D4)
        await session.chooseSquare(D4)
        expect(session.chosen).toBeUndefined()
        await session.chooseSquare(D4)
        session.letGo()
        expect(session.chosen).toBeUndefined()
        session.togglePlacing()
        session.letGo()
        expect(session.placing).toBe(false)
    })
})

describe('Undo of a move', () => {
    it('takes the move back with its pawn chosen again', async () => {
        const session = await aliceSession()
        await session.chooseSquare(D4)
        await settled(session.chooseSquare(D5))

        await settled(session.undo())
        expect(session.gameState.actionCount).toBe(0)
        expect(session.gameState.board.pawn(OPEN_PAWN).square).toBe(D4)
        expect(session.chosen?.id).toBe(OPEN_PAWN)
        expect(session.destinations.has(D5)).toBe(true)
        expect(session.hasLocalSelection).toBe(true)
    })

    it('then lets it go without undoing any action', async () => {
        const session = await aliceSession()
        await session.chooseSquare(D4)
        await settled(session.chooseSquare(D5))
        await settled(session.undo())

        await settled(session.undo())
        expect(session.chosen).toBeUndefined()
        expect(session.gameState.actionCount).toBe(0)
        expect(session.hasLocalSelection).toBe(false)
    })

    it('chooses nothing when history steps back over the move', async () => {
        const session = await aliceSession()
        await session.chooseSquare(D4)
        await settled(session.chooseSquare(D5))

        await settled(session.history.goToPreviousAction())
        expect(session.isViewingHistory).toBe(true)
        expect(session.chosen).toBeUndefined()
        expect(session.choosable).toEqual([])
        expect(session.grooves.size).toBe(0)
    })
})

describe('A move playing', () => {
    it('ignores taps on its choices until the new state lands', async () => {
        const session = await aliceSession()
        session.updatingVisibleState = true
        await session.chooseSquare(D4)
        expect(session.chosen).toBeUndefined()
        expect(session.hasLocalSelection).toBe(false)

        session.updatingVisibleState = false
        await session.chooseSquare(D4)
        expect(session.chosen?.id).toBe(OPEN_PAWN)
        session.updatingVisibleState = true
        session.letGo()
        expect(session.chosen?.id).toBe(OPEN_PAWN)
    })
})

describe('A choice belongs to its maker', () => {
    it("keeps a player's chosen pawn from anyone else viewing, and back for them", async () => {
        const session = await aliceSession({ hotseat: true })
        await session.chooseSquare(D4)
        expect(session.hasLocalSelection).toBe(true)

        session.setViewingAsNonActivePlayer(true)
        expect(session.myPlayer?.id).not.toBe(ALICE)
        expect(session.hasLocalSelection).toBe(false)
        expect(session.chosen).toBeUndefined()

        session.setViewingAsNonActivePlayer(false)
        expect(session.chosen?.id).toBe(OPEN_PAWN)
    })

    it('restages only the move the Undo takes back, and only for its maker', async () => {
        const session = await aliceSession({ hotseat: true })
        await session.chooseSquare(D4)
        await settled(session.chooseSquare(D5))
        const [move] = session.actions
        session.willUndo(move)
        expect(session.restagedMove({ actionCount: 0 })).toBeDefined()
        // An Undo landing on another count takes back some other action.
        expect(session.restagedMove({ actionCount: 1 })).toBeUndefined()

        session.setViewingAsNonActivePlayer(true)
        expect(session.restagedMove({ actionCount: 0 })).toBeUndefined()
    })
})

describe('The preferences', () => {
    it('turn the board a quarter at a time and toggle the closed areas', async () => {
        const session = await aliceSession()
        expect(session.quarterTurns).toBe(0)
        for (const turns of [1, 2, 3, 0]) {
            session.turnBoard()
            expect(session.quarterTurns).toBe(turns)
        }
        for (const turns of [3, 2, 1, 0]) {
            session.turnBoard(-1)
            expect(session.quarterTurns).toBe(turns)
        }
        const { showAreas, showCoordinates, flatBoard } = session
        session.toggleAreas()
        session.toggleCoordinates()
        session.toggleFlatBoard()
        expect([session.showAreas, session.showCoordinates, session.flatBoard]).toEqual([
            !showAreas,
            !showCoordinates,
            !flatBoard
        ])
    })
})
