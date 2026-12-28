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
    AlienCityRuntime,
    Guild,
    parseLot,
    StructureKind,
    type AlienCityGameState,
    type HydratedAlienCityGameState
} from '@tabletop/alien-city'
import { AlienCityGameColorizer } from '$lib/definitions/colorizer.js'
import { UiDefinition } from '$lib/definitions/definition.js'
import { AlienCityGameSession, structureKey } from './session.svelte.js'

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

const runtime: GameUIRuntime<AlienCityGameState, HydratedAlienCityGameState> = {
    ...AlienCityRuntime,
    sessionClass: AlienCityGameSession,
    colorizer: new AlienCityGameColorizer(),
    gameUI
}

const definition: GameUiDefinition<GameState, HydratedGameState> = {
    info: UiDefinition.info,
    async runtime() {
        return {
            ...AlienCityRuntime,
            sessionClass: GameSession,
            colorizer: runtime.colorizer,
            gameUI
        }
    }
}

// Built from this file's path: the client build Vitest runs turns new URL(..., import.meta.url)
// into an asset lookup.
const SCENARIOS = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios')

// The harness's Last build: Alice (Black, the harness user) to build. A green dome on G9 ends the
// game; one on H10 does not.
function lastBuild() {
    const scenario = JSON.parse(readFileSync(join(SCENARIOS, 'last-build.json'), 'utf8'))
    const game: Game = {
        ...scenario.game,
        storage: GameStorage.Local,
        players: scenario.game.players.map((player: { id: string }) => ({
            ...player,
            userId: player.id === ALICE ? HARNESS_USER : 'someone-else'
        }))
    }
    const state: AlienCityGameState = scenario.state
    return { game, state, actions: [] }
}

const G9 = parseLot('G9')
const H10 = parseLot('H10')
const GREEN_DOME = structureKey(StructureKind.Dome, Guild.Green)

// The client build's window is Node's global, which has no events; the session's preferences
// listen for focus.
vi.stubGlobal('addEventListener', () => {})
vi.stubGlobal('removeEventListener', () => {})

const disposals: (() => void)[] = []
afterEach(() => {
    for (const dispose of disposals.splice(0)) dispose()
})

let current: AlienCityGameSession

async function aliceSession({ hotseat = false } = {}) {
    const prepared = lastBuild()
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
    const session = new AlienCityGameSession({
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
    it('shows a touched lot as it would stand, and builds on a second touch', async () => {
        const session = await aliceSession()
        session.chooseStructure(GREEN_DOME)
        expect(session.chosen?.key).toBe(GREEN_DOME)
        expect(session.legalLots.has(H10)).toBe(true)
        await session.chooseLot(H10, true)
        expect(session.stagedLot).toBe(H10)
        expect(session.preview?.lot).toBe(H10)
        expect(session.preview?.kind).toBe(StructureKind.Dome)
        expect(session.gameState.actionCount).toBe(0)
        await settled(session.chooseLot(H10, true))
        expect(session.gameState.actionCount).toBe(1)
        expect(session.gameState.board.occupantOf(H10)).toBeDefined()
        expect(session.selection).toEqual({})
    })

    it('builds at once on a click, which the pointer has already weighed', async () => {
        const session = await aliceSession()
        session.chooseStructure(GREEN_DOME)
        session.hoverLot(H10)
        expect(session.preview?.lot).toBe(H10)
        await settled(session.chooseLot(H10, false))
        expect(session.gameState.actionCount).toBe(1)
        expect(session.preview).toBeUndefined()
    })

    it('ends the game on the last build, with no cap offered', async () => {
        const session = await aliceSession()
        session.chooseStructure(GREEN_DOME)
        await settled(session.chooseLot(G9, false))
        expect(session.gameState.result).toBeDefined()
        expect(session.canCap).toBe(false)
        expect(session.canBuild).toBe(false)
    })

    it('lets go of a touched lot on a tap elsewhere', async () => {
        const session = await aliceSession()
        session.chooseStructure(GREEN_DOME)
        await session.chooseLot(H10, true)
        session.letGo()
        expect(session.stagedLot).toBeUndefined()
        expect(session.chosen?.key).toBe(GREEN_DOME)
    })
})

describe('Undo of a build', () => {
    it('takes the build back with its structure chosen again', async () => {
        const session = await aliceSession()
        session.chooseStructure(GREEN_DOME)
        await settled(session.chooseLot(H10, false))

        await settled(session.undo())
        expect(session.gameState.actionCount).toBe(0)
        expect(session.gameState.board.isEmpty(H10)).toBe(true)
        expect(session.chosen?.key).toBe(GREEN_DOME)
        expect(session.hasLocalSelection).toBe(true)
    })

    it('then lets the structure go without undoing any action', async () => {
        const session = await aliceSession()
        session.chooseStructure(GREEN_DOME)
        await settled(session.chooseLot(H10, false))
        await settled(session.undo())

        await settled(session.undo())
        expect(session.hasLocalSelection).toBe(false)
        expect(session.gameState.actionCount).toBe(0)
    })

    it('chooses nothing when history steps back over the build', async () => {
        const session = await aliceSession()
        session.chooseStructure(GREEN_DOME)
        await settled(session.chooseLot(H10, false))

        await settled(session.history.goToPreviousAction())
        expect(session.isViewingHistory).toBe(true)
        expect(session.chosen).toBeUndefined()
        expect(session.choices).toEqual([])
        expect(session.legalLots.size).toBe(0)
    })
})

describe('A build playing', () => {
    it('ignores taps on its choices until the new state lands', async () => {
        const session = await aliceSession()
        session.updatingVisibleState = true
        session.chooseStructure(GREEN_DOME)
        expect(session.hasLocalSelection).toBe(false)
        expect(session.preview).toBeUndefined()

        session.updatingVisibleState = false
        session.chooseStructure(GREEN_DOME)
        await session.chooseLot(H10, true)
        session.updatingVisibleState = true
        session.letGo()
        session.updatingVisibleState = false
        expect(session.stagedLot).toBe(H10)
    })
})

describe('A choice belongs to its maker', () => {
    it("keeps a player's chosen structure from anyone else viewing, and back for them", async () => {
        const session = await aliceSession({ hotseat: true })
        session.chooseStructure(GREEN_DOME)
        expect(session.hasLocalSelection).toBe(true)

        session.setViewingAsNonActivePlayer(true)
        expect(session.myPlayer?.id).not.toBe(ALICE)
        expect(session.hasLocalSelection).toBe(false)

        session.setViewingAsNonActivePlayer(false)
        expect(session.chosen?.key).toBe(GREEN_DOME)
    })

    it('restages only the build the Undo takes back, and only for its maker', async () => {
        const session = await aliceSession({ hotseat: true })
        session.chooseStructure(GREEN_DOME)
        await settled(session.chooseLot(H10, false))
        const [build] = session.actions
        session.willUndo(build)
        expect(session.restagedBuild({ actionCount: 0 })).toBeDefined()
        expect(session.restagedBuild({ actionCount: 1 })).toBeUndefined()

        session.setViewingAsNonActivePlayer(true)
        expect(session.restagedBuild({ actionCount: 0 })).toBeUndefined()
    })
})

describe('The preferences', () => {
    it('toggle the coordinates, both kinds of street, the values, the spotlight, the emblems and the top-down view', async () => {
        const session = await aliceSession()
        const {
            showCoordinates,
            showLockedStreets,
            showPlannedStreets,
            showValues,
            spotlight,
            looneyEmblems,
            flatBoard
        } = session
        session.toggleCoordinates()
        session.toggleLockedStreets()
        session.togglePlannedStreets()
        session.toggleValues()
        session.toggleSpotlight()
        session.toggleLooneyEmblems()
        session.toggleFlatBoard()
        expect([
            session.showCoordinates,
            session.showLockedStreets,
            session.showPlannedStreets,
            session.showValues,
            session.spotlight,
            session.looneyEmblems,
            session.flatBoard
        ]).toEqual([
            !showCoordinates,
            !showLockedStreets,
            !showPlannedStreets,
            !showValues,
            !spotlight,
            !looneyEmblems,
            !flatBoard
        ])
    })
})
