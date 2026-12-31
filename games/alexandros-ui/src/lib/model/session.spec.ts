import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flushSync } from 'svelte'
import {
    assertExists,
    type Game,
    type GameState,
    GameStorage,
    type HydratedGameState
} from '@tabletop/common'
import {
    BridgedContext,
    createHarnessAppContext,
    DefaultColorizer,
    type GameUiDefinition
} from '@tabletop/frontend-components'
import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import {
    AlexandrosInfo,
    type AlexandrosProjectedState,
    AlexandrosRuntime,
    emblemOf,
    type HydratedAlexandrosGameState,
    MachineState
} from '@tabletop/alexandros'
import { AlexandrosGameSession } from './session.svelte.js'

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

const runtime: GameUIRuntime<AlexandrosProjectedState, HydratedAlexandrosGameState> = {
    ...AlexandrosRuntime,
    sessionClass: AlexandrosGameSession,
    colorizer: new DefaultColorizer(),
    gameUI
}

const definition = {
    info: { ...AlexandrosInfo, thumbnailUrl: '' },
    runtime: async () => runtime
} as unknown as GameUiDefinition<GameState, HydratedGameState>

// Built from this file's path: the client build Vitest runs turns new URL(..., import.meta.url)
// into an asset lookup.
const SCENARIOS = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios')

function open(name: string) {
    const scenario = JSON.parse(readFileSync(join(SCENARIOS, `${name}.json`), 'utf8'))
    const game: Game = {
        ...scenario.game,
        hotseat: false,
        storage: GameStorage.Local,
        players: scenario.game.players.map((player: { id: string }) => ({
            ...player,
            userId: player.id === ALICE ? HARNESS_USER : 'someone-else'
        }))
    }
    const state: AlexandrosProjectedState = scenario.state
    return { game, state, actions: scenario.actions }
}

// The client build's window is Node's global, which has no events; the session's preferences
// listen for focus.
vi.stubGlobal('addEventListener', () => {})
vi.stubGlobal('removeEventListener', () => {})

const disposals: (() => void)[] = []
afterEach(() => {
    for (const dispose of disposals.splice(0)) dispose()
})

let current: AlexandrosGameSession

async function openSession(name: string) {
    const { game, state, actions } = open(name)
    const app = createHarnessAppContext(definition)
    vi.spyOn(app.gameService, 'saveGameLocally').mockResolvedValue(undefined)
    const bridgedContext = new BridgedContext({
        authorizationService: app.authorizationService,
        gameService: app.gameService,
        chatService: app.chatService,
        gameId: game.id
    })
    const session = new AlexandrosGameSession({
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

// An action or Undo has landed once the session has shown the state it leads to and history has
// let go of the step, on a timer.
async function settled(change: Promise<unknown>) {
    await change
    await current.waitForVisibleTransitionSettled()
    await new Promise((resolve) => setTimeout(resolve))
}

function firstCard(session: AlexandrosGameSession): number {
    const card = session.gameState.market.find((cardId) => cardId !== null)
    assertExists(card, 'A card lies face up')
    return card
}

describe('planning a march', () => {
    it('goes from card to corner to way, and Undo steps back through them', async () => {
        const session = await openSession('midgame')
        const actions = session.gameState.actionCount
        session.chooseMarchCard(firstCard(session))
        expect(session.marchPoints.size).toBeGreaterThan(0)
        const far = [...session.marchPoints.keys()].find((point) => {
            session.choosePoint(point)
            if ((session.marchPlan?.otherPoints.length ?? 0) > 0) return true
            session.choosePoint(point)
            return false
        })
        assertExists(far, 'A corner with more than one way to it')
        const straight = session.marchPlan?.route
        const [via] = session.marchPlan?.otherPoints ?? []
        assertExists(via, 'Another way')
        session.chooseWayThrough(via)
        expect(session.marchPlan?.route).toContain(via)
        expect(session.marchPlan?.route.at(-1)).toBe(far)
        session.goAnotherWay()
        expect(session.marchPlan?.route.at(-1)).toBe(far)

        await session.undo()
        expect(session.marchPlan?.route).toEqual(straight)
        await session.undo()
        expect(session.marchPlan).toBeUndefined()
        expect(session.chosenCard).toBeDefined()
        await session.undo()
        expect(session.chosenCard).toBeUndefined()
        expect(session.gameState.actionCount).toBe(actions)
    })

    it('marches, clears the plan and goes on to the two actions', async () => {
        const session = await openSession('midgame')
        session.chooseMarchCard(firstCard(session))
        const [point] = session.marchPoints.keys()
        assertExists(point, 'Somewhere to stop')
        session.choosePoint(point)
        const walls = session.gameState.walls.length + (session.marchPlan?.built.length ?? 0)
        await settled(session.march())
        expect(session.gameState.alexander).toBe(point)
        expect(session.gameState.walls).toHaveLength(walls)
        expect(session.gameState.machineState).toBe(MachineState.Acting)
        expect(session.selection).toEqual({})
        expect(session.canMarch).toBe(false)
    })

    it('ignores choices while an action is still shown', async () => {
        const session = await openSession('midgame')
        session.updatingVisibleState = true
        session.chooseMarchCard(firstCard(session))
        expect(session.selection).toEqual({})
        session.updatingVisibleState = false
    })

    it('says when a card stands for any emblem', async () => {
        const session = await openSession('any-emblem')
        const lyre = session.gameState.market.find(
            (cardId) => cardId !== null && emblemOf(cardId) === 'lyre'
        )
        assertExists(lyre, 'A lyre lies face up')
        session.chooseMarchCard(lyre)
        expect(session.cardIsWild).toBe(true)
    })
})

describe('taking over a province', () => {
    async function contested() {
        const session = await openSession('take-over')
        const view = session.provinceViews.find(
            ({ garrison, open: takeable }) => garrison?.playerId === 'player-2' && takeable
        )
        assertExists(view, 'Bartholomew can be turned out')
        session.chooseProvince(view.province.id)
        return { session, province: view.province }
    }

    it('swaps the cards the loser keeps', async () => {
        const { session } = await contested()
        const chosen = session.chosenProvince
        assertExists(chosen?.plan, 'A plan')
        expect(chosen.given).toHaveLength(chosen.plan.owed)
        const [kept] = chosen.given
        assertExists(kept, 'A card given up')
        session.swapGiven(kept)
        expect(session.chosenProvince?.given).toHaveLength(chosen.plan.owed)
        expect(session.chosenProvince?.given).not.toContain(kept)
        await session.undo()
        expect(session.chosenProvince?.given).toEqual(chosen.given)
    })

    it('moves the guard, takes the province, and one Undo gives it back', async () => {
        const { session, province } = await contested()
        const before = session.gameState.actionCount
        const [post] = session.chosenProvince?.plan?.guards ?? []
        const other = province.emblemSpaces.find((space) => {
            if (space === post) return false
            session.pressGuardSpace(space)
            return session.chosenProvince?.plan?.guards[0] === space
        })
        assertExists(other, 'Another space for the guard')
        // Where it came from is offered in turn, and where it stands is not.
        expect(session.chosenProvince?.openSpaces).toContain(post)
        expect(session.chosenProvince?.openSpaces).not.toContain(other)
        await settled(session.occupy())
        const garrison = session.gameState.garrisonOf(session.provinces.provinceOf(other))
        expect(garrison?.playerId).toBe(ALICE)
        expect(garrison?.guards.map((guard) => guard.spaceId)).toContain(other)
        await settled(session.undo())
        expect(session.gameState.actionCount).toBe(before)
        expect(session.gameState.garrisonOf(session.provinces.provinceOf(other))?.playerId).toBe(
            'player-2'
        )
    })

    it('lets go of the province on a press anywhere else', async () => {
        const { session } = await contested()
        session.letGo()
        expect(session.chosenProvince).toBeUndefined()
    })
})

describe('levying taxes', () => {
    it('weighs everybody’s income first, then ends the game at a hundred', async () => {
        const session = await openSession('near-a-hundred')
        session.weighTaxes()
        expect(session.levying).toBe(true)
        const mine = session.incomes.find(({ playerId }) => playerId === ALICE)
        expect(mine?.amount).toBeGreaterThan(0)
        expect(session.cardInPlay).toBe(session.levyCard)
        session.putBack()
        expect(session.levying).toBe(false)
        session.weighTaxes()
        await settled(session.levyTaxes())
        expect(session.gameState.machineState).toBe(MachineState.EndOfGame)
        expect(session.acting).toBe(false)
    })

    it('is put aside by choosing a province, and the other way about', async () => {
        const session = await openSession('four-governors')
        session.weighTaxes()
        const view = session.provinceViews.find((candidate) => session.canChoose(candidate))
        assertExists(view, 'A province to look at')
        session.chooseProvince(view.province.id)
        expect(session.levying).toBe(false)
        session.weighTaxes()
        expect(session.chosenProvince).toBeUndefined()
        expect(session.levying).toBe(true)
    })
})

describe('Restart turn', () => {
    it('is offered once it would take back more than Undo, and never past a card turned up', async () => {
        const session = await openSession('take-over')
        expect(session.turnRestart).toBeUndefined()
        const view = session.provinceViews.find(({ open: takeable }) => takeable)
        assertExists(view, 'A province to take')
        session.chooseProvince(view.province.id)
        await settled(session.occupy())
        expect(session.turnRestart).toBeUndefined()
        const guard = session.gameState.getPlayerState(ALICE).guards[0]
        assertExists(guard, 'The guard just posted')
        await settled(session.recall(guard.id))
        // The turn passed with nothing turned up, so both actions can still be taken back.
        expect(session.turnRestart?.undoneCount).toBe(2)
        await settled(session.restartTurn())
        expect(session.gameState.actionCount).toBe(0)
    })
})
