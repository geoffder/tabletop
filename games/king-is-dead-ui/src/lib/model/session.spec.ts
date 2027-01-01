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
    ActionCard,
    type Card,
    CunningCard,
    factionOf,
    KingIsDeadInfo,
    type KingIsDeadProjectedState,
    KingIsDeadRuntime,
    type HydratedKingIsDeadGameState,
    MachineState,
    Region
} from '@tabletop/king-is-dead'
import { KingIsDeadGameSession } from './session.svelte.js'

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

const runtime: GameUIRuntime<KingIsDeadProjectedState, HydratedKingIsDeadGameState> = {
    ...KingIsDeadRuntime,
    sessionClass: KingIsDeadGameSession,
    colorizer: new DefaultColorizer(),
    gameUI
}

const definition = {
    info: { ...KingIsDeadInfo, thumbnailUrl: '' },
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
    const state: KingIsDeadProjectedState = scenario.state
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

let current: KingIsDeadGameSession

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
    const session = new KingIsDeadGameSession({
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

const pressRegion = (session: KingIsDeadGameSession, region: Region) => session.chooseRegion(region)

async function pressFollower(session: KingIsDeadGameSession, region: Region, faction: string) {
    const id = session.arrangement.followers[region].findLast(
        (each) => factionOf(each) === faction && !session.lifted.has(each)
    )
    assertExists(id, `A ${faction} follower is in ${region}`)
    await session.chooseFollower(region, id)
}

const offered = (session: KingIsDeadGameSession) => [...session.choices.keys()]
const crowd = (session: KingIsDeadGameSession, region: Region) =>
    session.arrangement.followers[region].map(factionOf).toSorted()
const played = (session: KingIsDeadGameSession): readonly Card[] =>
    session.gameState.getPlayerState(ALICE).played

describe('playing a card', () => {
    it('places Assemble’s followers one at a time, and Undo lifts them one at a time', async () => {
        const session = await openSession('invasion-looms')
        const actions = session.gameState.actionCount
        session.chooseCard(ActionCard.Assemble)
        const before = crowd(session, Region.Devon)
        await pressRegion(session, Region.Devon)
        expect(crowd(session, Region.Devon)).toHaveLength(before.length + 1)
        await pressRegion(session, Region.Warwick)
        expect(session.picks).toHaveLength(2)
        await session.undo()
        await session.undo()
        expect(crowd(session, Region.Devon)).toEqual(before)
        expect(session.chosenCard).toBe(ActionCard.Assemble)
        await session.undo()
        expect(session.chosenCard).toBeUndefined()
        expect(session.gameState.actionCount).toBe(actions)
    })

    it('plays with the last press, then asks for a follower and passes the turn', async () => {
        const session = await openSession('invasion-looms')
        session.chooseCard(ActionCard.Manoeuvre)
        await pressFollower(session, Region.Warwick, 'welsh')
        expect(session.lifted.size).toBe(1)
        await settled(pressFollower(session, Region.Strathclyde, 'scottish'))
        expect(played(session)).toContain(ActionCard.Manoeuvre)
        expect(session.selection).toEqual({})
        expect(session.gameState.machineState).toBe(MachineState.Summoning)
        expect(crowd(session, Region.Warwick)).toEqual(['scottish', 'scottish'])
        expect(session.turnRestart).toBeUndefined()

        await settled(pressFollower(session, Region.Devon, 'english'))
        expect(session.gameState.getPlayerState(ALICE).court).toHaveLength(4)
        expect(session.acting).toBe(false)
        expect(session.turnRestart?.undoneCount).toBe(2)
        await settled(session.restartTurn())
        expect(session.gameState.actionCount).toBe(0)
    })

    it('takes back an action at a time once they are played', async () => {
        const session = await openSession('no-effect')
        session.chooseCard(ActionCard.WelshSupport)
        const [first] = offered(session)
        assertExists(first, 'A region in reach')
        const region = Object.values(Region).find((each) => first.endsWith(each))
        assertExists(region, 'The choice names a region')
        await settled(pressRegion(session, region))
        await settled(session.undo())
        expect(session.gameState.actionCount).toBe(0)
        expect(session.hand?.some(({ card }) => card === ActionCard.WelshSupport)).toBe(true)
    })

    it('lets go of the last press on a tap elsewhere, and of the card on a second press', async () => {
        const session = await openSession('invasion-looms')
        session.chooseCard(ActionCard.Assemble)
        await pressRegion(session, Region.Devon)
        session.letGo()
        expect(session.picks).toEqual([])
        expect(session.chosenCard).toBe(ActionCard.Assemble)
        session.letGo()
        expect(session.chosenCard).toBe(ActionCard.Assemble)
        session.chooseCard(ActionCard.Assemble)
        expect(session.chosenCard).toBeUndefined()
    })

    it('trades places in the order before fixing one of them', async () => {
        const session = await openSession('a-swap-to-undo')
        session.chooseCard(ActionCard.Negotiate)
        expect(offered(session)).not.toContain(`place:${Region.Essex}`)
        await pressRegion(session, Region.Moray)
        await pressRegion(session, Region.Warwick)
        expect(session.arrangement.undecided.slice(0, 4)).toEqual([
            Region.Warwick,
            Region.Devon,
            Region.Essex,
            Region.Moray
        ])
        expect(offered(session).toSorted()).toEqual(['place:moray', 'place:warwick'])
        await settled(pressRegion(session, Region.Warwick))
        expect(session.gameState.negotiated).toEqual([Region.Essex, Region.Warwick])
    })

    it('does not offer to put back what another player has just swapped', async () => {
        const session = await openSession('a-swap-to-undo')
        session.chooseCard(ActionCard.Manoeuvre)
        await pressFollower(session, Region.Moray, 'welsh')
        expect(offered(session)).not.toContain('follower:gwynedd:scottish')
        expect(offered(session)).toContain('follower:gwynedd:english')
        expect(offered(session)).toContain('follower:devon:scottish')
    })

    it('says when a card can do nothing, and plays it for the summons alone', async () => {
        const session = await openSession('no-effect')
        session.chooseCard(ActionCard.ScottishSupport)
        expect(session.isIdle).toBe(true)
        await settled(session.playIdly())
        expect(played(session)).toEqual([ActionCard.ScottishSupport])
        expect(session.gameState.machineState).toBe(MachineState.Summoning)
    })

    it('leaves a card on its way alone when Undo is pressed before it lands', async () => {
        const session = await openSession('invasion-looms')
        session.chooseCard(ActionCard.Manoeuvre)
        await pressFollower(session, Region.Warwick, 'welsh')
        const play = pressFollower(session, Region.Strathclyde, 'scottish')
        const undo = session.undo()
        await settled(Promise.all([play, undo]))
        expect(session.gameState.actionCount).toBe(1)
        await settled(session.undo())
        expect(session.gameState.actionCount).toBe(0)
    })

    it('ignores presses while an action is still shown', async () => {
        const session = await openSession('no-effect')
        session.chooseCard(ActionCard.Assemble)
        session.updatingVisibleState = true
        await pressRegion(session, Region.Devon)
        session.chooseCard(ActionCard.Manoeuvre)
        session.letGo()
        expect(session.picks).toEqual([])
        expect(session.choices.size).toBe(0)
        session.updatingVisibleState = false
        expect(session.chosenCard).toBe(ActionCard.Assemble)
    })
})

describe('cunning actions', () => {
    it('asks a spy whose card to copy, then does what that card does', async () => {
        const session = await openSession('cunning-spy-ambush-march')
        session.chooseCard(CunningCard.Spy)
        expect(session.choosingSpied).toBe(true)
        expect(session.choices.size).toBe(0)
        session.chooseSpied('player-3')
        expect(session.effectCard).toBe(ActionCard.Assemble)
        await pressRegion(session, Region.Devon)
        await pressRegion(session, Region.Devon)
        await settled(pressRegion(session, Region.Devon))
        expect(played(session)).toEqual([CunningCard.Spy])
        expect(crowd(session, Region.Devon)).toHaveLength(6)
    })

    it('shows who Ambush brings before asking who is sent away', async () => {
        const session = await openSession('cunning-spy-ambush-march')
        session.chooseCard(CunningCard.Ambush)
        await pressRegion(session, Region.Lancaster)
        expect(crowd(session, Region.Lancaster).filter((each) => each === 'scottish')).toHaveLength(
            3
        )
        expect(offered(session).toSorted()).toEqual([
            'follower:lancaster:scottish',
            'follower:lancaster:welsh'
        ])
        await settled(pressFollower(session, Region.Lancaster, 'welsh'))
        expect(crowd(session, Region.Lancaster)).toEqual([
            'scottish',
            'scottish',
            'scottish',
            'welsh'
        ])
    })

    it('reads the Plot but never plays it', async () => {
        const session = await openSession('cunning-muster-suppress-plot')
        session.chooseCard(CunningCard.Plot)
        expect(session.chosenCard).toBeUndefined()
        expect(session.cardRead).toBe(CunningCard.Plot)
        session.chooseCard(CunningCard.Muster)
        expect(session.cardRead).toBeUndefined()
        expect(session.chosenCard).toBe(CunningCard.Muster)
    })
})

describe('passing', () => {
    it('knows when one more pass decides a region, and ends the game on the third unstable', async () => {
        const session = await openSession('invasion-looms')
        expect(session.passDecides).toBe(true)
        await settled(session.pass())
        expect(session.gameState.machineState).toBe(MachineState.EndOfGame)
        expect(session.gameState.winningPlayerIds).toEqual([ALICE])
    })

    it('goes on to the next player otherwise', async () => {
        const session = await openSession('last-struggle')
        expect(session.passDecides).toBe(false)
        await settled(session.pass())
        expect(session.gameState.passedPlayerIds).toEqual([ALICE])
        expect(session.canPass).toBe(false)
    })
})
