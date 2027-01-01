import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flushSync } from 'svelte'
import {
    GameStorage,
    type Game,
    type GameAction,
    type GameState,
    type HydratedGameState
} from '@tabletop/common'
import {
    BridgedContext,
    GameSession,
    createHarnessAppContext,
    type GameUiDefinition
} from '@tabletop/frontend-components'
import type { GameUIRuntime } from '@tabletop/frontend-components/definition/gameUiDefinition'
import {
    ActionType,
    cardName,
    Facing,
    GnosticaRuntime,
    HydratedGnosticaGameState,
    isCardFrame,
    KING,
    Major,
    minorCard,
    PAGE,
    pieceFaction,
    positionKey,
    Repetition,
    Suit,
    UseKind,
    MachineState,
    type GnosticaProjectedState
} from '@tabletop/gnostica'
import { PyramidColorizer } from '@tabletop/card-territory-ui'
import { UiDefinition } from '$lib/definitions/definition.js'
import { GnosticaGameSession } from './session.svelte.js'
import { inPlayOf } from './inPlay.js'

const HARNESS_USER = 'harness-user'

const gameUI = {
    load: async () => {
        throw Error('The session spec does not render a table')
    },
    mount: () => {
        throw Error('The session spec does not render a table')
    }
}

const runtime: GameUIRuntime<GnosticaProjectedState, HydratedGnosticaGameState> = {
    ...GnosticaRuntime,
    sessionClass: GnosticaGameSession,
    colorizer: new PyramidColorizer(),
    gameUI
}

const definition: GameUiDefinition<GameState, HydratedGameState> = {
    info: UiDefinition.info,
    async runtime() {
        return {
            ...GnosticaRuntime,
            sessionClass: GameSession,
            colorizer: runtime.colorizer,
            gameUI
        }
    }
}

const SCENARIOS = join(dirname(fileURLToPath(import.meta.url)), '../../scenarios')

type Prepared = { game: Game; state: GnosticaProjectedState; actions: GameAction[] }

// A harness scenario, played by the player whose turn it is.
function scenario(name: string): Prepared {
    const prepared = JSON.parse(readFileSync(join(SCENARIOS, `${name}.json`), 'utf8'))
    const turn = prepared.state.turn.factionId
    const mover = prepared.state.factions.find((faction: { id: number }) => faction.id === turn)
    return {
        game: {
            ...prepared.game,
            storage: GameStorage.Local,
            players: prepared.game.players.map((player: { id: string }) => ({
                ...player,
                userId: player.id === mover.playerId ? HARNESS_USER : 'someone-else'
            }))
        },
        state: prepared.state,
        actions: prepared.actions
    }
}

vi.stubGlobal('addEventListener', () => {})
vi.stubGlobal('removeEventListener', () => {})
// The harness keeps preferences in local storage, which the test environment lacks.
const stored = new Map<string, string>()
vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
    clear: () => stored.clear()
})

const disposals: (() => void)[] = []
afterEach(() => {
    for (const dispose of disposals.splice(0)) dispose()
    stored.clear()
})

let current: GnosticaGameSession

async function sessionFor({ game, state, actions }: Prepared) {
    const app = createHarnessAppContext(definition)
    vi.spyOn(app.gameService, 'saveGameLocally').mockResolvedValue(undefined)
    const bridgedContext = new BridgedContext({
        authorizationService: app.authorizationService,
        gameService: app.gameService,
        chatService: app.chatService,
        gameId: game.id
    })
    const session = new GnosticaGameSession({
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
    await session.waitForVisibleTransitionSettled()
    return session
}

// With Auto-pick minions on: every minion's targets offered at once.
async function autoPicking(prepared: Prepared) {
    const session = await sessionFor(prepared)
    expect(await session.preferences.save({ autoMinions: true })).toBe(true)
    flushSync()
    expect(session.autoMinions).toBe(true)
    return session
}

async function settled(change?: Promise<unknown>) {
    await change
    await current.waitForVisibleTransitionSettled()
    await new Promise((resolve) => setTimeout(resolve))
}

async function landed(session: GnosticaGameSession, count: number) {
    await vi.waitFor(() => expect(session.gameState.actionCount).toBe(count))
    await settled()
}

// A card of the hand tapped to play: staged, nothing sent until the first thing done with it,
// which carries it.
async function staged(session: GnosticaGameSession, cardId: number) {
    session.tapHandCard(cardId)
    flushSync()
    expect(session.stagedCard).toBe(cardId)
    await settled()
}

describe('staging a card to play', () => {
    async function withHand() {
        const session = await sessionFor(scenario('middle-game'))
        const [first, second] = session.actingFaction?.hand ?? []
        if (first === undefined || second === undefined) throw Error('A hand to play from')
        return { session, first, second }
    }

    it('sends nothing until the first thing done with the card, which carries it', async () => {
        const { session, first } = await withHand()
        await staged(session, first)
        expect(session.gameState.actionCount).toBe(0)
        expect(session.gameState.faction(0).holds(first)).toBe(true)
        expect(session.playedFromHand).toBe(first)
        expect(session.turnState.machineState).toBe(MachineState.UsingPowers)
        expect(session.canSkip).toBe(true)
        session.skipPower()
        await landed(session, 1)
        const sent = session.actions.at(-1)
        expect(sent?.type).toBe(ActionType.SkipPower)
        expect(sent && 'play' in sent ? sent.play : undefined).toBe(first)
        expect(session.stagedCard).toBeUndefined()
        expect(session.gameState.discard).toContain(first)
    })

    it('stages another card tapped in place of the one out, sending nothing', async () => {
        const { session, first, second } = await withHand()
        await staged(session, first)
        await staged(session, second)
        expect(session.playedFromHand).toBe(second)
        expect(session.turnState.faction(0).holds(first)).toBe(true)
        expect(session.gameState.actionCount).toBe(0)
    })

    it('puts the staged card back on Undo, and on a tap off', async () => {
        const { session, first } = await withHand()
        await staged(session, first)
        expect(session.canTakeBackPlay).toBe(true)
        await settled(session.undo())
        expect(session.stagedCard).toBeUndefined()
        expect(session.playedFromHand).toBeUndefined()
        await staged(session, first)
        session.letGo()
        flushSync()
        expect(session.stagedCard).toBeUndefined()
        expect(session.gameState.actionCount).toBe(0)
    })

    it('takes back what was done with the card on Undo, leaving it staged, then the card', async () => {
        const { session, first } = await withHand()
        await staged(session, first)
        session.skipPower()
        await landed(session, 1)
        await settled(session.undo())
        await landed(session, 0)
        expect(session.gameState.faction(0).holds(first)).toBe(true)
        expect(session.stagedCard).toBe(first)
        expect(session.playedFromHand).toBe(first)
        expect(session.turnState.machineState).toBe(MachineState.UsingPowers)
        await settled(session.undo())
        expect(session.stagedCard).toBeUndefined()
        expect(session.turnState.machineState).toBe(MachineState.ChoosingOption)
    })

    it('keeps the card out through a reconciliation of the position it was staged in', async () => {
        const { session, first } = await withHand()
        await staged(session, first)
        const out = (kind: string) => {
            const shown = session.handTarget(kind, session.gameState, session.actions)
            return inPlayOf(shown.state, shown.actions).played
        }
        expect(out('reconciliation')).toBe(first)
        expect(out('other-action')).toBeUndefined()
        expect(out('history')).toBeUndefined()
    })

    it('puts the card down on a tap off once something was done with it', async () => {
        const { session, first } = await withHand()
        await staged(session, first)
        session.skipPower()
        await landed(session, 1)
        session.letGo()
        await landed(session, 0)
        expect(session.stagedCard).toBeUndefined()
        expect(session.gameState.faction(0).holds(first)).toBe(true)
    })
})

describe('choosing an option', () => {
    it('activates the card under a pyramid picked to turn', async () => {
        const session = await sessionFor(scenario('middle-game'))
        session.tapPiece(11)
        flushSync()
        expect(session.facingFor?.pieceId).toBe(11)
        expect(session.selectedPieceCard).toBeDefined()
        session.activateUnderSelected()
        await landed(session, 1)
        expect(session.turnState.machineState).toBe(MachineState.UsingPowers)
    })

    it('lets go of a pyramid picked on a tap off', async () => {
        const session = await sessionFor(scenario('middle-game'))
        session.tapPiece(11)
        flushSync()
        expect(session.facingFor?.pieceId).toBe(11)
        session.letGo()
        flushSync()
        expect(session.facingFor).toBeUndefined()
        expect(session.selectedPiece).toBeUndefined()
    })

    it('closes the draw and its picks on a tap off', async () => {
        const session = await sessionFor(scenario('middle-game'))
        session.openDraw()
        const first = session.shownHandFaction?.hand?.[0] ?? -1
        session.tapHandCard(first)
        flushSync()
        expect(session.picks).toEqual([first])
        session.letGo()
        flushSync()
        expect(session.picks).toEqual([])
        expect(session.drawing).toBe(false)
    })

    it('turns a pyramid with the facing picked', async () => {
        const session = await sessionFor(scenario('middle-game'))
        session.tapPiece(11)
        session.chooseFacing(Facing.West)
        await landed(session, 1)
        expect(session.turnState.board.pyramid(11)?.facing).toBe(Facing.West)
        expect(session.turnState.machineState).toBe(MachineState.FinishingTurn)
    })
})

describe('using a power', () => {
    it('moves a minion to the space tapped, then asks which way it points', async () => {
        const session = await sessionFor(scenario('middle-game'))
        session.tapPiece(11)
        session.activateUnderSelected()
        await landed(session, 1)
        // Asked for even as the only minion, with Auto-pick minions off.
        expect(session.selectedMinion).toBeUndefined()
        expect(session.minionChoices).toEqual([11])
        session.tapPiece(11)
        flushSync()
        expect(session.selectedMinion).toBe(11)
        // It can only move itself, so it is its own target with no second tap.
        expect(session.selectedTarget).toBe('piece:11')
        expect(session.destinationChoices.has('0,-2')).toBe(true)
        session.tapSpace({ x: 0, y: -2 })
        flushSync()
        expect(session.facingFor?.required).toBe(false)
        session.chooseFacing(undefined)
        await landed(session, 2)
        expect(session.turnState.board.pyramid(11)).toMatchObject({ x: 0, y: -2 })
    })

    it('offers what the Hermit can send at once, its minion only lending its reach', async () => {
        const session = await autoPicking(scenario('major-arcana'))
        await staged(session, Major.Hermit)
        // No minion to choose: the minions and what they target are marked together.
        expect(session.minionChoices).toEqual([])
        expect([...session.targetChoices]).toEqual(
            expect.arrayContaining(['piece:0', 'piece:5', 'piece:10', 'piece:20'])
        )
        session.tapPiece(20)
        flushSync()
        expect(session.destinationChoices.has('2,0')).toBe(true)
        session.tapSpace({ x: 2, y: 0 })
        flushSync()
        if (session.facingFor) session.chooseFacing(undefined)
        await landed(session, 1)
        // Sent by the one minion targeting it.
        const sent = session.actions.at(-1)
        expect(sent && 'use' in sent ? sent.use : undefined).toMatchObject({
            kind: UseKind.RelocatePyramid,
            minionId: 10,
            pieceId: 20
        })
        expect(session.turnState.board.pyramid(20)).toMatchObject({ x: 2, y: 0 })
    })

    it('sends what was tapped, a pyramid or the card under it, where either could go', async () => {
        const ownOnTheCard = () => {
            const prepared = scenario('major-09-hermit')
            const pyramids = prepared.state.board.pyramids
            prepared.state.board.pyramids = pyramids.map((pyramid) =>
                pyramid.id === 25 ? { ...pyramid, id: 1 } : pyramid
            )
            return prepared
        }
        const sentAfter = async (tap: (session: GnosticaGameSession) => void) => {
            const session = await sessionFor(ownOnTheCard())
            session.tapPiece(5)
            session.activateUnderSelected()
            await landed(session, 1)
            session.tapPiece(5)
            flushSync()
            tap(session)
            flushSync()
            session.tapSpace({ x: 2, y: 0 })
            flushSync()
            if (session.facingFor) session.chooseFacing(undefined)
            await landed(session, 2)
            const sent = session.actions.at(-1)
            return sent && 'use' in sent ? sent.use : undefined
        }
        expect(await sentAfter((session) => session.tapPiece(1))).toMatchObject({
            kind: UseKind.RelocatePyramid,
            pieceId: 1
        })
        expect(await sentAfter((session) => session.tapSpace({ x: 0, y: -1 }))).toMatchObject({
            kind: UseKind.RelocateTerritory
        })
    })

    it('takes back cards for Judgement with its strongest minion, none chosen', async () => {
        const session = await autoPicking(scenario('more-major-arcana'))
        await staged(session, Major.Judgement)
        expect(session.minionChoices).toEqual([])
        // The large pyramid's three pips, held to the two the hand has room for.
        expect(session.recallLimit).toBe(2)
        const [first, second] = session.turnState.discard
        if (first === undefined || second === undefined) throw Error('Cards discarded')
        session.tapDiscard(first)
        session.tapDiscard(second)
        flushSync()
        session.recall()
        await landed(session, 1)
        const taken = session.actions.at(-1)
        expect(taken && 'use' in taken ? taken.use : undefined).toMatchObject({
            kind: UseKind.Recall,
            minionId: 10,
            cardIds: [first, second]
        })
    })

    it('asks for the minion first with Auto-pick minions off', async () => {
        const session = await sessionFor(scenario('major-arcana'))
        await staged(session, Major.Hermit)
        flushSync()
        expect(session.autoMinions).toBe(false)
        expect(session.minionChoices.length).toBeGreaterThan(1)
        expect(session.targetChoices.size).toBe(0)
        session.tapPiece(10)
        flushSync()
        expect(session.selectedMinion).toBe(10)
        expect(session.targetChoices.has('piece:20')).toBe(true)
        session.tapPiece(20)
        flushSync()
        session.tapSpace({ x: 2, y: 0 })
        flushSync()
        if (session.facingFor) session.chooseFacing(undefined)
        await landed(session, 1)
        const sent = session.actions.at(-1)
        expect(sent && 'use' in sent ? sent.use : undefined).toMatchObject({
            kind: UseKind.RelocatePyramid,
            minionId: 10,
            pieceId: 20
        })
    })

    it('takes back cards for Judgement with the minion chosen, auto-picking off', async () => {
        const session = await sessionFor(scenario('more-major-arcana'))
        await staged(session, Major.Judgement)
        flushSync()
        expect(session.minionChoices.toSorted((a, b) => a - b)).toEqual([0, 5, 10])
        expect(session.recallLimit).toBe(0)
        // The small pyramid's one pip.
        session.tapPiece(0)
        flushSync()
        expect(session.recallLimit).toBe(1)
        const [first] = session.turnState.discard
        if (first === undefined) throw Error('Cards discarded')
        session.tapDiscard(first)
        flushSync()
        session.recall()
        await landed(session, 1)
        const taken = session.actions.at(-1)
        expect(taken && 'use' in taken ? taken.use : undefined).toMatchObject({
            kind: UseKind.Recall,
            minionId: 0,
            cardIds: [first]
        })
    })

    it('takes back the stages one Undo at a time before the action', async () => {
        const session = await sessionFor(scenario('middle-game'))
        session.tapPiece(11)
        session.activateUnderSelected()
        await landed(session, 1)
        session.tapPiece(11)
        session.tapSpace({ x: 0, y: -2 })
        flushSync()
        expect(session.facingFor).toBeDefined()
        void session.undo()
        flushSync()
        expect(session.facingFor).toBeUndefined()
        // Chosen with the minion, the target takes no Undo of its own.
        expect(session.selectedTarget).toBe('piece:11')
        void session.undo()
        flushSync()
        expect(session.selectedMinion).toBeUndefined()
        await settled(session.undo())
        expect(session.turnState.machineState).toBe(MachineState.ChoosingOption)
    })

    it('puts the card down on a tap off, after one of its powers is used', async () => {
        const session = await sessionFor(scenario('middle-game'))
        session.tapPiece(11)
        session.activateUnderSelected()
        await landed(session, 1)
        session.tapPiece(11)
        session.tapSpace({ x: 0, y: -2 })
        session.chooseFacing(undefined)
        await landed(session, 2)
        expect(session.turnState.machineState).toBe(MachineState.UsingPowers)
        session.letGo()
        await landed(session, 0)
        expect(session.turnState.machineState).toBe(MachineState.ChoosingOption)
        expect(session.turnState.board.pyramid(11)).not.toMatchObject({ x: 0, y: -2 })
    })
})

describe('drawing', () => {
    it('discards the cards tapped and draws back to six', async () => {
        const session = await sessionFor(scenario('middle-game'))
        session.openDraw()
        flushSync()
        const [first, second] = session.actingFaction?.hand ?? []
        if (first === undefined || second === undefined) throw Error('A hand to discard from')
        session.tapHandCard(first)
        session.tapHandCard(second)
        flushSync()
        expect(session.picks).toEqual([first, second])
        expect(session.drawRoom).toBe(2)
        expect(session.deckAction).toBe('draw')
        session.tapDeck()
        await landed(session, 1)
        expect(session.turnState.discard).toEqual(expect.arrayContaining([first, second]))
        expect(session.turnState.machineState).toBe(MachineState.FinishingTurn)
    })

    it('draws fewer than would fill the hand, or none, once told to', async () => {
        const session = await sessionFor(scenario('middle-game'))
        session.openDraw()
        flushSync()
        const [first, second] = session.actingFaction?.hand ?? []
        if (first === undefined || second === undefined) throw Error('A hand to discard from')
        session.tapHandCard(first)
        flushSync()
        session.drawFewer()
        flushSync()
        expect(session.drawRoom).toBe(0)
        expect(session.canDrawFewer).toBe(false)
        expect(session.deckAction).toBeUndefined()
        // Another discard makes room for more, and starts the count again.
        session.tapHandCard(second)
        flushSync()
        expect(session.drawRoom).toBe(2)
        expect(session.canDrawMore).toBe(false)
        session.drawFewer()
        flushSync()
        expect(session.drawRoom).toBe(1)
        session.tapDeck()
        await landed(session, 1)
        expect(session.actions.at(-1)).toMatchObject({
            discards: [first, second],
            drawCount: 1,
            revealsInfo: true
        })
    })

    it('may discard without drawing, which Undo can take back', async () => {
        const session = await sessionFor(scenario('middle-game'))
        session.openDraw()
        flushSync()
        const [first] = session.actingFaction?.hand ?? []
        if (first === undefined) throw Error('A hand to discard from')
        session.tapHandCard(first)
        flushSync()
        session.drawFewer()
        flushSync()
        session.draw(session.drawRoom)
        await landed(session, 1)
        expect(session.actions.at(-1)).toMatchObject({
            discards: [first],
            drawCount: 0,
            revealsInfo: false
        })
        expect(session.turnState.machineState).toBe(MachineState.FinishingTurn)
    })

    it('waits for a tap on the deck to turn over a card for the Fool', async () => {
        const session = await sessionFor(scenario('major-arcana'))
        await staged(session, Major.Fool)
        expect(session.deckAction).toBe('turnOver')
        expect(session.turnState.activePlayerIds).toHaveLength(1)
        session.tapDeck()
        await landed(session, 1)
        const turned = session.actions.at(-1)
        expect(turned?.type).toBe(ActionType.TurnOverCard)
    })

    it('stacks the cards the Fool turns over on it until the last is spent', async () => {
        const session = await sessionFor(scenario('major-arcana'))
        await staged(session, Major.Fool)
        session.tapDeck()
        await landed(session, 1)
        const first = session.turnState.currentFrame()
        if (!first || !isCardFrame(first)) throw Error('A card turned over')
        expect(session.cardsInPlay).toEqual([Major.Fool, first.cardId])
        // The first card spent, power by power, it stays on the Fool, which stays in play.
        let count = 1
        while (session.deckAction !== 'turnOver') {
            session.skipPower()
            await landed(session, ++count)
        }
        expect(session.cardsInPlay).toEqual([Major.Fool, first.cardId])
        session.tapDeck()
        await landed(session, ++count)
        const second = session.turnState.currentFrame()
        if (!second || !isCardFrame(second)) throw Error('A second card turned over')
        expect(session.cardsInPlay).toEqual([Major.Fool, first.cardId, second.cardId])
        expect(session.playedFromHand).toBe(Major.Fool)
        expect(session.shownDiscard).not.toContain(first.cardId)
        // All go to the discard pile together once the last is spent.
        while (session.turnState.currentFrame() !== undefined) {
            session.skipPower()
            await landed(session, ++count)
        }
        expect(session.cardsInPlay).toEqual([])
        expect(session.shownDiscard).toEqual(
            expect.arrayContaining([Major.Fool, first.cardId, second.cardId])
        )
    })
})

type Placed = { id: number; x: number; y: number; facing: Facing }

// The middle game rewritten: the colour to move holds `hand`, with these pyramids and cards.
function arranged(
    pyramids: Placed[],
    hand: number[],
    territories?: { x: number; y: number; cardId: number }[]
): Prepared {
    const prepared = scenario('middle-game')
    const state = structuredClone(prepared.state)
    state.board.pyramids = pyramids
    if (territories) state.board.territories = territories
    const mover = state.factions.find((faction) => faction.id === state.turn?.factionId)
    if (!mover) throw Error('A colour to move')
    mover.hand = hand
    mover.handCount = hand.length
    return { ...prepared, state }
}

const at = (id: number, x: number, y: number, facing = Facing.Up): Placed => ({ id, x, y, facing })
// Colour 1's five small pyramids, all on the board, so none is left to shrink to.
const enemySmalls = [at(15, -1, -1), at(16, 1, -1), at(17, -1, 1), at(18, 1, 1), at(19, 1, 0)]

describe('cards from the hand a use takes', () => {
    const coin = minorCard(Suit.Coins, 2)
    const page = minorCard(Suit.Cups, PAGE)
    const king = minorCard(Suit.Swords, KING)
    const spot = minorCard(Suit.Rods, 3)

    it('grows the territory the minion targets into the card tapped in the hand', async () => {
        const session = await sessionFor(
            arranged(
                [at(0, 0, 0, Facing.East)],
                [coin, page, king, spot],
                [
                    { x: 0, y: 0, cardId: minorCard(Suit.Cups, 4) },
                    { x: 1, y: 0, cardId: minorCard(Suit.Rods, 5) }
                ]
            )
        )
        await staged(session, coin)
        session.tapPiece(0)
        flushSync()
        // The minion chosen, its one territory goes unchosen: the cards are offered with it.
        expect(session.selectedTarget).toBeUndefined()
        expect([...session.handChoices.keys()].toSorted()).toEqual([page, king].toSorted())
        expect(session.playableCards.has(king)).toBe(true)
        // The territory the cards go to is marked, unlettered as the only one.
        expect(session.spaceTargets.has('1,0')).toBe(true)
        expect(session.cardSpaces.get('1,0')).toBe('')
        expect(session.cardLetter(king)).toBeUndefined()
        expect(session.pieceTargets.has(0)).toBe(true)
        session.tapHandCard(king)
        await landed(session, 1)
        expect(session.turnState.board.territoryAt({ x: 1, y: 0 })?.cardId).toBe(king)
    })

    it('offers the cards the Star may grow a territory into from the discards', async () => {
        const knight = minorCard(Suit.Cups, KING - 2)
        const prepared = arranged(
            [at(0, 0, 0, Facing.East)],
            [Major.Star, page],
            [
                { x: 0, y: 0, cardId: minorCard(Suit.Cups, 4) },
                { x: 1, y: 0, cardId: minorCard(Suit.Rods, 5) }
            ]
        )
        prepared.state.discard = [spot, knight]
        const session = await sessionFor(prepared)
        await staged(session, Major.Star)
        session.tapPiece(0)
        flushSync()
        // Its first power turns the minion: the minion is its own target, with no second tap,
        // and the picker's tick leaves it as it points, skipping the power.
        expect(session.facingFor?.pieceId).toBe(0)
        expect(session.facingOptional).toBe(true)
        session.chooseFacing(undefined)
        await landed(session, 1)
        // Each power asks for its minion.
        session.tapPiece(0)
        flushSync()
        expect([...session.handChoices.keys()]).toEqual([page])
        expect([...session.discardChoices.keys()]).toEqual([knight])
        expect(session.spaceTargets.has('1,0')).toBe(true)
        session.tapDiscard(knight)
        await landed(session, 2)
        expect(session.turnState.board.territoryAt({ x: 1, y: 0 })?.cardId).toBe(knight)
    })

    it('has the board show the wasteland a cup may lay a card on', async () => {
        const cup = minorCard(Suit.Cups, 2)
        const session = await sessionFor(
            arranged(
                [at(0, 0, 0, Facing.East)],
                [cup, page],
                [{ x: 0, y: 0, cardId: minorCard(Suit.Cups, 4) }]
            )
        )
        await staged(session, cup)
        session.tapPiece(0)
        flushSync()
        expect(session.markedSpaces).toContainEqual({ x: 1, y: 0 })
    })

    it('letters the territories the cards go to, and each card as its territory', async () => {
        const session = await autoPicking(
            arranged(
                [at(0, 0, 0, Facing.East), at(1, 0, 0, Facing.North)],
                [coin, page, king, Major.Star],
                [
                    { x: 0, y: 0, cardId: minorCard(Suit.Cups, 4) },
                    { x: 1, y: 0, cardId: minorCard(Suit.Rods, 5) },
                    { x: 0, y: -1, cardId: minorCard(Suit.Swords, PAGE) }
                ]
            )
        )
        await staged(session, coin)
        flushSync()
        // A court card grows the Five of Rods, a major arcana the Page of Swords: lettered top to
        // bottom.
        expect(Object.fromEntries(session.cardSpaces)).toEqual({ '0,-1': 'A', '1,0': 'B' })
        expect(session.cardLetter(Major.Star)).toBe('A')
        expect(session.cardLetter(king)).toBe('B')
        expect(session.cardLetter(page)).toBe('B')
        // Tapping a lettered territory leaves only its cards, and no letters.
        session.tapSpace({ x: 1, y: 0 })
        flushSync()
        expect(session.selectedTarget).toBe('space:1,0')
        expect(session.cardSpaces.size).toBe(0)
        expect([...session.handChoices.keys()].toSorted()).toEqual([page, king].toSorted())
    })

    it('narrows the board to the territories a card picked first could go to', async () => {
        const session = await autoPicking(
            arranged(
                [at(0, 0, 0, Facing.East), at(1, 0, 0, Facing.North)],
                [coin, page, king, spot],
                [
                    { x: 0, y: 0, cardId: minorCard(Suit.Cups, 4) },
                    { x: 1, y: 0, cardId: minorCard(Suit.Rods, 5) },
                    { x: 0, y: -1, cardId: minorCard(Suit.Swords, 2) }
                ]
            )
        )
        await staged(session, coin)
        flushSync()
        // Either court card grows either pip territory: offered, unlettered, and no card a tap uses.
        expect(session.handChoices.size).toBe(0)
        expect([...session.offeredHand].toSorted()).toEqual([page, king].toSorted())
        expect(session.cardLetter(king)).toBeUndefined()
        expect(session.cardPrompt).toBe('grow a territory into a card from hand')
        session.tapHandCard(king)
        flushSync()
        expect(session.pickedCard).toBe(king)
        expect(session.pieceTargets.size).toBe(0)
        expect([...session.spaceTargets].toSorted()).toEqual(['0,-1', '1,0'])
        expect(session.pickedPrompt).toBe('grow which territory into the King of Swords?')
        // A second tap lets it go; Undo takes back a pick.
        session.tapHandCard(king)
        flushSync()
        expect(session.pickedCard).toBeUndefined()
        expect(session.pieceTargets.size).toBeGreaterThan(0)
        session.tapHandCard(page)
        flushSync()
        expect(session.pickedCard).toBe(page)
        await session.undo()
        flushSync()
        expect(session.pickedCard).toBeUndefined()
        session.tapHandCard(king)
        flushSync()
        session.tapSpace({ x: 0, y: -1 })
        await landed(session, 1)
        expect(session.turnState.board.territoryAt({ x: 0, y: -1 })?.cardId).toBe(king)
    })

    it('keeps a territory a target while it has more to choose than a card', async () => {
        const sword = minorCard(Suit.Swords, 2)
        const session = await sessionFor(
            arranged(
                [at(5, 0, 0, Facing.East)],
                [sword, spot, king],
                [
                    { x: 0, y: 0, cardId: minorCard(Suit.Cups, 4) },
                    { x: 1, y: 0, cardId: page }
                ]
            )
        )
        await staged(session, sword)
        session.tapPiece(5)
        flushSync()
        expect([...session.handChoices.keys()]).toEqual([spot])
        expect(session.spaceTargets.has('1,0')).toBe(true)
        session.tapSpace({ x: 1, y: 0 })
        flushSync()
        expect(session.listedChoices.map((choice) => choice.label)).toEqual([
            'Destroy the Page of Cups'
        ])
        expect([...session.handChoices.keys()]).toEqual([spot])
        session.tapHandCard(spot)
        await landed(session, 1)
        expect(session.turnState.board.territoryAt({ x: 1, y: 0 })?.cardId).toBe(spot)
    })
})

describe('laying a territory from the deck', () => {
    it('lays it by a tap on the pile rather than a listed choice', async () => {
        const session = await sessionFor(
            arranged(
                [at(0, 0, 0, Facing.East)],
                [Major.WheelOfFortune],
                [{ x: 0, y: 0, cardId: 25 }]
            )
        )
        await staged(session, Major.WheelOfFortune)
        session.tapPiece(0)
        session.tapSpace({ x: 1, y: 0 })
        flushSync()
        expect(session.listedChoices.map((choice) => choice.label)).toEqual([
            `Add a small ${session.turnState.faction(session.turnState.currentTurn().factionId).color} pyramid`
        ])
        expect(session.selectedChoice).toBeUndefined()
        expect(session.deckAction).toBe('lay')
        session.tapDeck()
        await landed(session, 1)
        expect(session.turnState.board.territoryAt({ x: 1, y: 0 })).toBeDefined()
    })
})

describe('a trade of hands under no repeats', () => {
    // The Hanged Man activated and its rod skipped, by hands of one size; trading them leaves the
    // position `seen` before, or not.
    async function toTrade(seen: boolean) {
        const prepared = scenario('major-12-hanged-man')
        prepared.game.config = { ...prepared.game.config, repetition: Repetition.Superko }
        const state = new HydratedGnosticaGameState(prepared.state)
        prepared.state.positions = seen ? [positionKey(state, 1)] : []
        const session = await sessionFor(prepared)
        session.tapPiece(5)
        flushSync()
        session.activateUnderSelected()
        await landed(session, 1)
        session.skipPower()
        await landed(session, 2)
        return session
    }

    it('is kept back where it would repeat a position', async () => {
        const session = await toTrade(true)
        expect(session.uses).toEqual([])
        expect(session.tradeRepeats).toBe(true)
        expect(session.canSkip).toBe(true)
    })

    it('is offered where it would not', async () => {
        const session = await toTrade(false)
        expect(session.uses.map((use) => use.kind)).toEqual([UseKind.Trade])
        expect(session.tradeRepeats).toBe(false)
    })
})

describe('swords', () => {
    it('offers one way to destroy a pyramid, and its territory, from a tap on the pyramid', async () => {
        const prepared = scenario('middle-game')
        const own = prepared.state.board.pyramids.find((pyramid) => pyramid.id === 1)
        if (!own) throw Error('A small pyramid of the mover')
        Object.assign(own, { x: -1, y: 0, facing: Facing.North })
        const session = await sessionFor(prepared)
        const knight = session.shownHandFaction?.hand?.find(
            (cardId) => cardName(cardId) === 'Knight of Swords'
        )
        if (knight === undefined) throw Error('The Knight of Swords in hand')
        await staged(session, knight)
        session.tapPiece(5)
        session.tapPiece(1)
        flushSync()
        expect(session.listedChoices.map((choice) => choice.label)).toEqual([
            'Destroy it',
            'Destroy the Queen of Cups'
        ])
    })

    it('says so where the only minion would attack itself', async () => {
        const sword = minorCard(Suit.Swords, 6)
        const session = await sessionFor(
            arranged([at(5, 0, 0, Facing.South), at(15, 0, 1)], [sword])
        )
        await staged(session, sword)
        // Asked for even alone, with Auto-pick minions off, and marked once chosen.
        expect(session.selectedMinion).toBeUndefined()
        expect([...session.pieceTargets]).toEqual([5])
        session.tapPiece(5)
        flushSync()
        expect(session.markedMinion).toBe(5)
        session.tapPiece(5)
        flushSync()
        expect(session.listedChoices.map((choice) => choice.label)).toEqual([
            'Shrink itself to small',
            'Destroy itself'
        ])
        // The pyramid it points at instead: a small, which the sword can only destroy.
        session.tapPiece(15)
        await landed(session, 1)
        expect(session.turnState.board.pyramid(15)).toBeUndefined()
        expect(session.turnState.board.pyramid(5)).toBeDefined()
    })
})

describe('shortcuts, one power at a time', () => {
    it('offers Death one way to destroy a territory its first sword destroys alone', async () => {
        const session = await sessionFor(
            arranged(
                [at(10, 0, 0, Facing.East)],
                [Major.Death],
                [
                    { x: 0, y: 0, cardId: minorCard(Suit.Cups, 4) },
                    { x: 1, y: 0, cardId: minorCard(Suit.Rods, 5) }
                ]
            )
        )
        await staged(session, Major.Death)
        session.tapPiece(10)
        session.tapSpace({ x: 1, y: 0 })
        flushSync()
        expect(session.listedChoices.map((choice) => choice.label)).toEqual([
            'Destroy the Five of Rods'
        ])
    })

    it('lets Death shrink a medium with no small left, the second sword finishing it', async () => {
        const session = await sessionFor(
            arranged([at(0, 0, 0, Facing.South), at(20, 0, 1), ...enemySmalls], [Major.Death])
        )
        await staged(session, Major.Death)
        session.tapPiece(0)
        session.tapPiece(20)
        flushSync()
        // The only first choice, so it is taken at once: the second sword must finish it.
        expect(session.selectedHalf?.label).toBe('Shrink to small')
        expect(session.listedChoices.map((choice) => choice.label)).toEqual(['Destroy it'])
        const [destroy] = session.listedChoices
        if (!destroy) throw Error('A way to finish')
        session.chooseChoice(destroy.key)
        await landed(session, 1)
        expect(session.turnState.board.pyramid(20)).toBeUndefined()
        expect(session.turnState.machineState).toBe(MachineState.FinishingTurn)
    })

    it('lets the second sword come from another minion', async () => {
        const session = await sessionFor(
            arranged(
                [
                    at(0, -1, 1, Facing.East),
                    at(1, 1, 1, Facing.West),
                    at(20, 0, 1),
                    ...[-1, 0, 1].map((x, index) => at(15 + index, x, -1)),
                    at(18, -1, 0),
                    at(19, 1, 0)
                ],
                [Major.Death]
            )
        )
        await staged(session, Major.Death)
        session.tapPiece(0)
        session.tapPiece(20)
        flushSync()
        expect(session.selectedHalf).toBeDefined()
        expect(session.partnerChoices.toSorted()).toEqual([0, 1])
        session.tapPiece(1)
        flushSync()
        const [destroy] = session.listedChoices
        if (!destroy) throw Error('A way to finish')
        session.chooseChoice(destroy.key)
        await landed(session, 1)
        expect(session.turnState.board.pyramid(20)).toBeUndefined()
    })

    it('lets the Chariot stop a pyramid in the void when the second rod moves it on', async () => {
        const session = await sessionFor(
            arranged(
                [at(5, 0, 0, Facing.South)],
                [Major.Chariot],
                [
                    { x: 0, y: 0, cardId: 25 },
                    { x: 0, y: 4, cardId: 26 }
                ]
            )
        )
        await staged(session, Major.Chariot)
        session.tapPiece(5)
        flushSync()
        expect([...session.destinationChoices.keys()].toSorted()).toEqual(['0,1', '0,2'])
        session.tapSpace({ x: 0, y: 2 })
        flushSync()
        expect(session.selectedHalf).toBeDefined()
        // On south, or turned north at the stop and back the way it came.
        expect([...session.destinationChoices.keys()].toSorted()).toEqual([
            '0,0',
            '0,1',
            '0,3',
            '0,4'
        ])
        session.tapSpace({ x: 0, y: 3 })
        flushSync()
        session.chooseFacing(undefined)
        await landed(session, 1)
        expect(session.turnState.board.pyramid(5)).toMatchObject({ x: 0, y: 3 })
    })

    it('lets the Chariot turn a pyramid moving itself at a stop in the void', async () => {
        const session = await sessionFor(
            arranged(
                [at(5, 0, 0, Facing.South)],
                [Major.Chariot],
                [
                    { x: 0, y: 0, cardId: 25 },
                    { x: 0, y: 4, cardId: 26 }
                ]
            )
        )
        await staged(session, Major.Chariot)
        session.tapPiece(5)
        flushSync()
        session.tapSpace({ x: 0, y: 2 })
        flushSync()
        // Turned north in the void at (0, 2), the second rod takes it one back to (0, 1).
        session.tapSpace({ x: 0, y: 1 })
        flushSync()
        session.chooseFacing(undefined)
        await landed(session, 1)
        expect(session.turnState.board.pyramid(5)).toMatchObject({
            x: 0,
            y: 1,
            facing: Facing.North
        })
    })

    it('lets the Sun make a medium pyramid when no small one is left', async () => {
        const ownSmalls = [0, 1, 2, 3, 4].map((id, index) => at(id, index - 2, -1))
        const session = await sessionFor(
            arranged([at(10, 0, 0, Facing.East), ...ownSmalls], [Major.Sun])
        )
        await staged(session, Major.Sun)
        session.tapPiece(10)
        session.tapSpace({ x: 1, y: 0 })
        flushSync()
        expect(session.selectedHalf?.label).toBe(
            `Add a small ${session.turnState.faction(session.turnState.currentTurn().factionId).color} pyramid`
        )
        expect(session.facingFor?.required).toBe(true)
        session.chooseFacing(Facing.North)
        await landed(session, 1)
        expect(session.turnState.board.pyramid(5)).toMatchObject({
            x: 1,
            y: 0,
            facing: Facing.North
        })
    })
})

describe('shortcuts with Auto-pick minions', () => {
    // A small pointing at a full space, and a large pointing at it from the side.
    const chariot = (): Prepared =>
        arranged(
            [
                at(0, 0, 0, Facing.East),
                at(10, 1, 1, Facing.North),
                at(15, 1, 0),
                at(16, 1, 0),
                at(17, 1, 0)
            ],
            [Major.Chariot],
            [
                { x: 0, y: 0, cardId: minorCard(Suit.Cups, 2) },
                { x: 1, y: 0, cardId: minorCard(Suit.Cups, 3) },
                { x: 1, y: 1, cardId: minorCard(Suit.Cups, 4) },
                { x: 1, y: -1, cardId: minorCard(Suit.Cups, 5) },
                { x: 1, y: -2, cardId: minorCard(Suit.Cups, 6) }
            ]
        )

    it('lets the Chariot pass a full space, a different minion pushing it on', async () => {
        const session = await autoPicking(chariot())
        await staged(session, Major.Chariot)
        flushSync()
        expect(session.minionChoices).toEqual([])
        // The small moves itself into the full space: legal only as the first rod.
        session.tapPiece(0)
        flushSync()
        expect(session.destinationChoices.has('1,0')).toBe(true)
        session.tapSpace({ x: 1, y: 0 })
        flushSync()
        expect(session.selectedHalf).toBeDefined()
        expect(session.partnerChoices).toEqual([])
        // Two spaces on is beyond the small's one pip: only the large pointing at the full space
        // pushes it there.
        expect(session.destinationChoices.has('1,-2')).toBe(true)
        session.tapSpace({ x: 1, y: -2 })
        flushSync()
        if (session.facingFor) session.chooseFacing(undefined)
        await landed(session, 1)
        const moved = session.actions.at(-1)
        expect(moved && 'use' in moved ? moved.use : undefined).toMatchObject({
            kind: UseKind.Move,
            pieceId: 0,
            legs: [
                { minionId: 0, distance: 1 },
                { minionId: 10, distance: 2 }
            ]
        })
    })

    it('asks which minion pushed the Chariot on where the Star Wheel follows it', async () => {
        const prepared = chariot()
        const state = structuredClone(prepared.state)
        for (const faction of state.factions) faction.zodiac = {}
        const mover = state.factions.find((faction) => faction.id === state.turn?.factionId)
        if (!mover) throw Error('A colour to move')
        // Aries, a rod segment.
        mover.zodiac = { segment: 1 }
        const session = await autoPicking({ ...prepared, state })
        await staged(session, Major.Chariot)
        session.tapPiece(0)
        flushSync()
        session.tapSpace({ x: 1, y: 0 })
        flushSync()
        // One on, the small turning to go itself or the large pushing it: either could be
        // credited.
        session.tapSpace({ x: 1, y: -1 })
        flushSync()
        expect(session.awaitingCredit).toBe(true)
        expect([...session.creditChoices].sort((a, b) => a - b)).toEqual([0, 10])
        session.tapPiece(10)
        flushSync()
        if (session.facingFor) session.chooseFacing(undefined)
        await landed(session, 1)
        const moved = session.actions.at(-1)
        expect(moved && 'use' in moved ? moved.use : undefined).toMatchObject({
            pieceId: 0,
            legs: [{ minionId: 0 }, { minionId: 10, distance: 1 }]
        })
    })

    it('finishes Death on one target with no minion asked for', async () => {
        const session = await autoPicking(
            arranged(
                [
                    at(0, -1, 1, Facing.East),
                    at(1, 1, 1, Facing.West),
                    at(20, 0, 1),
                    ...[-1, 0, 1].map((x, index) => at(15 + index, x, -1)),
                    at(18, -1, 0),
                    at(19, 1, 0)
                ],
                [Major.Death]
            )
        )
        await staged(session, Major.Death)
        flushSync()
        expect(session.minionChoices).toEqual([])
        // Bob has no small left, so shrinking his medium by one waits for the second sword.
        session.tapPiece(20)
        flushSync()
        expect(session.selectedHalf).toBeDefined()
        expect(session.partnerChoices).toEqual([])
        const [destroy, ...more] = session.listedChoices
        if (!destroy) throw Error('A way to finish')
        expect(more).toEqual([])
        session.chooseChoice(destroy.key)
        await landed(session, 1)
        expect(session.turnState.board.pyramid(20)).toBeUndefined()
    })
})

describe('suit powers, targets first', () => {
    const rod = minorCard(Suit.Rods, 3)
    // Alice's small (0) points east at Bob's medium (20); her large (10) points east at the
    // small, and her medium (5) north at Bob's medium.
    const minions = () =>
        arranged(
            [
                at(0, 0, 0, Facing.East),
                at(10, -1, 0, Facing.East),
                at(5, 1, 1, Facing.North),
                at(20, 1, 0)
            ],
            [rod]
        )
    // The same, with the Star Wheel on and Alice's zodiac pyramid on `segment`.
    const onWheel = (segment: number): Prepared => {
        const prepared = minions()
        const state = structuredClone(prepared.state)
        for (const faction of state.factions) faction.zodiac = {}
        const mover = state.factions.find((faction) => faction.id === state.turn?.factionId)
        if (!mover) throw Error('A colour to move')
        mover.zodiac = { segment }
        return { ...prepared, state }
    }
    const sent = (session: GnosticaGameSession) => {
        const action = session.actions.at(-1)
        return action && 'use' in action ? action.use : undefined
    }

    it("offers every minion's way to move a pyramid, the way tapped choosing the minion", async () => {
        const session = await autoPicking(minions())
        await staged(session, rod)
        expect(session.minionChoices).toEqual([])
        session.tapPiece(20)
        flushSync()
        // East as the small pushes it, north as the medium does.
        expect([...session.destinationChoices.keys()].sort()).toEqual(['1,-1', '1,-2', '2,0'])
        session.tapSpace({ x: 1, y: -1 })
        await landed(session, 1)
        expect(sent(session)).toMatchObject({ pieceId: 20, legs: [{ minionId: 5, distance: 1 }] })
    })

    it('moves a minion itself where it can, rather than with another pushing it', async () => {
        const session = await autoPicking(minions())
        await staged(session, rod)
        session.tapPiece(0)
        flushSync()
        // One space it can go by itself; further, only the large can push it.
        expect(session.destinationChoices.get('1,0')?.use).toMatchObject({
            legs: [{ minionId: 0 }]
        })
        expect(session.destinationChoices.get('2,0')?.use).toMatchObject({
            legs: [{ minionId: 10 }]
        })
        session.tapSpace({ x: 1, y: 0 })
        flushSync()
        expect(session.awaitingCredit).toBe(false)
        session.chooseFacing(undefined)
        await landed(session, 1)
        expect(sent(session)).toMatchObject({ pieceId: 0, legs: [{ minionId: 0 }] })
    })

    it('asks which minion earns the bonus only where the Star Wheel follows it', async () => {
        // Aries, a rod segment: the bonus would follow the minion credited.
        const session = await autoPicking(onWheel(1))
        await staged(session, rod)
        session.tapPiece(0)
        session.tapSpace({ x: 1, y: 0 })
        flushSync()
        expect(session.awaitingCredit).toBe(true)
        expect([...session.creditChoices].sort((a, b) => a - b)).toEqual([0, 10])
        expect(session.facingFor).toBeUndefined()
        expect([...session.pieceTargets].sort((a, b) => a - b)).toEqual([0, 10])
        session.tapPiece(10)
        flushSync()
        expect(session.facingFor).toBeDefined()
        session.chooseFacing(undefined)
        await landed(session, 1)
        expect(sent(session)).toMatchObject({ pieceId: 0, legs: [{ minionId: 10, distance: 1 }] })
    })

    it('does not ask on a segment of another suit', async () => {
        // Taurus, a coin segment.
        const session = await autoPicking(onWheel(2))
        await staged(session, rod)
        session.tapPiece(0)
        session.tapSpace({ x: 1, y: 0 })
        flushSync()
        expect(session.awaitingCredit).toBe(false)
        expect(session.facingFor).toBeDefined()
    })
})

describe('a cup on an enemy pyramid', () => {
    it('names the colour of each pyramid it could add', async () => {
        const seven = minorCard(Suit.Cups, 7)
        const session = await autoPicking(
            arranged(
                [at(5, 0, 0, Facing.East), at(15, 1, 0)],
                [seven],
                [
                    { x: 0, y: 0, cardId: minorCard(Suit.Rods, 4) },
                    { x: 1, y: 0, cardId: minorCard(Suit.Coins, 5) }
                ]
            )
        )
        await staged(session, seven)
        session.tapPiece(15)
        flushSync()
        const mine = session.turnState.faction(session.turnState.currentTurn().factionId).color
        const theirs = session.turnState.faction(pieceFaction(15)).color
        expect(mine).not.toBe(theirs)
        expect(session.listedChoices.map((choice) => choice.label)).toEqual([
            `Add a small ${theirs} pyramid`,
            `Add a small ${mine} pyramid`
        ])
    })
})

describe("the viewer's other hand", () => {
    it('is shown only to look at, and goes back to the hand in play', async () => {
        const session = await sessionFor(scenario('two-colours'))
        const [first, second] = session.myFactions
        expect(first && second).toBeTruthy()
        const inPlay = session.handOfTurn?.id
        const other = [first, second].find((faction) => faction?.id !== inPlay)
        session.showHand(other?.id ?? -1)
        flushSync()
        expect(session.shownHandFaction?.id).toBe(other?.id)
        expect(session.lookingAtOtherHand).toBe(true)
        session.showHand(inPlay ?? -1)
        flushSync()
        expect(session.shownHandFaction?.id).toBe(inPlay)
        expect(session.lookingAtOtherHand).toBe(false)
    })

    it('stays shown while the turn and its step stay the same', async () => {
        const session = await sessionFor(scenario('two-colours'))
        const inPlay = session.handOfTurn?.id
        const other = session.myFactions.find((faction) => faction.id !== inPlay)
        session.showHand(other?.id ?? -1)
        flushSync()
        expect(session.lookingAtOtherHand).toBe(true)
        session.openDraw()
        flushSync()
        expect(session.shownHandFaction?.id).toBe(other?.id)
    })
})

describe('a hand laid out by the viewer', () => {
    it("keeps the viewer's order for that colour alone", async () => {
        const session = await sessionFor(scenario('two-colours'))
        const [first, second] = session.myFactions
        if (!first || !second) throw new Error('The scenario gives the viewer two colours')
        const hand = [...(first.hand ?? [])]
        const reversed = hand.toReversed()
        session.arrangeHand(first.id, reversed)
        flushSync()
        expect(session.arrangedHand(first.id, hand)).toEqual(reversed)
        const other = second.hand ?? []
        expect(session.arrangedHand(second.id, other)).toEqual(other)
        // A card drawn since joins at the right.
        expect(session.arrangedHand(first.id, [999, ...hand])).toEqual([...reversed, 999])
    })
})
