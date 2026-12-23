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
    LINES,
    MinoaRuntime,
    POSTS,
    StickColor,
    lineAt,
    type HydratedMinoaGameState,
    type MinoaGameState
} from '@tabletop/minoa'
import { postName } from '$lib/board/coordinates.js'
import { MinoaGameColorizer } from '$lib/definitions/colorizer.js'
import { UiDefinition } from '$lib/definitions/definition.js'
import { MinoaGameSession } from './session.svelte.js'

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

const runtime: GameUIRuntime<MinoaGameState, HydratedMinoaGameState> = {
    ...MinoaRuntime,
    sessionClass: MinoaGameSession,
    colorizer: new MinoaGameColorizer(),
    gameUI
}

const definition: GameUiDefinition<GameState, HydratedGameState> = {
    info: UiDefinition.info,
    async runtime() {
        return { ...MinoaRuntime, sessionClass: GameSession, colorizer: runtime.colorizer, gameUI }
    }
}

// Built from this file's path: the client build Vitest runs turns new URL(..., import.meta.url)
// into an asset lookup.
const SCENARIOS = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios')

// A harness scenario with Alice (the harness user, red) in the first seat.
function scenario(name: string) {
    const file = JSON.parse(readFileSync(join(SCENARIOS, `${name}.json`), 'utf8'))
    const game: Game = {
        ...file.game,
        storage: GameStorage.Local,
        players: file.game.players.map((player: { id: string }) => ({
            ...player,
            userId: player.id === ALICE ? HARNESS_USER : 'someone-else'
        }))
    }
    return { game, state: file.state as MinoaGameState, actions: [] }
}

// The client build's window is Node's global, which has no events; the session's preferences
// listen for focus.
vi.stubGlobal('addEventListener', () => {})
vi.stubGlobal('removeEventListener', () => {})

const disposals: (() => void)[] = []
afterEach(() => {
    for (const dispose of disposals.splice(0)) dispose()
})

let current: MinoaGameSession

async function aliceSession(name: string, { hotseat = false } = {}) {
    const prepared = scenario(name)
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
    const session = new MinoaGameSession({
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

describe('Placing sticks', () => {
    it('offers every free line, and none of those a black stick may not take', async () => {
        const session = await aliceSession('closing-off')
        expect(session.canPlace).toBe(true)
        expect(session.forbidden).toContain(line('C4', 'C5'))
        expect(session.placements).not.toContain(line('C4', 'C5'))
        const vacant = LINES.filter((each) => session.gameState.board.isVacant(each.index))
        expect(session.placements.length + session.forbidden.length).toBe(vacant.length)
    })

    it("places a black stick inside and the player's own on the edge", async () => {
        const session = await aliceSession('closing-off', { hotseat: true })
        await settled(session.place(line('A1', 'B2')))
        expect(session.gameState.board.stickOn(line('A1', 'B2'))?.color).toBe(StickColor.Black)
        expect(session.lastMove).toEqual({ mover: StickColor.Red, line: line('A1', 'B2') })
    })

    it('ignores a line it does not offer', async () => {
        const session = await aliceSession('closing-off')
        await session.place(line('C4', 'C5'))
        expect(session.gameState.actionCount).toBe(0)
    })

    it('ignores a tap while a move is still being shown', async () => {
        const session = await aliceSession('closing-off')
        session.updatingVisibleState = true
        await session.place(line('A1', 'B2'))
        session.updatingVisibleState = false
        expect(session.gameState.actionCount).toBe(0)
    })

    it('offers nothing to a player waiting for their turn', async () => {
        const session = await aliceSession('no-move-left')
        expect(session.canPlace).toBe(false)
        expect(session.placements).toEqual([])
        expect(session.forbidden).toEqual([])
    })
})

describe('The last move', () => {
    it('marks the edge filled by the last coloured sticks, and Undo takes it back', async () => {
        const session = await aliceSession('filling-the-edge', { hotseat: true })
        await settled(session.place(line('E9', 'F9')))
        const filled = session.lastMove?.filled
        expect(filled?.color).toBe(StickColor.Blue)
        expect(filled?.lines).toHaveLength(12)
        expect(session.lastEntry?.kind).toBe('place')
        await settled(session.undo())
        expect(session.gameState.actionCount).toBe(0)
        expect(session.lastMove).toBeUndefined()
    })
})

describe('View preferences', () => {
    it('turns the board and hides the coordinates', async () => {
        const session = await aliceSession('closing-off')
        expect(session.view.turned).toBe(false)
        session.toggleTurned()
        flushSync()
        expect(session.view.turned).toBe(true)
        session.toggleCoordinates()
        flushSync()
        expect(session.showCoordinates).toBe(false)
    })
})
