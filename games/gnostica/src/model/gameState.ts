import {
    assert,
    assertExists,
    DrawBag,
    GameResult,
    GameState,
    HydratableGameState,
    HydratedTurnManager,
    PlayerState,
    type PrngState,
    Visibility
} from '@tabletop/common'
import * as Type from 'typebox'
import {
    copiedHand,
    drawWithReshuffle,
    HydratedDeck,
    picked,
    PUBLIC_FACTION_FIELDS,
    takeCards
} from '@tabletop/card-territory'
import { Compile } from 'typebox/compile'
import { MachineState } from '../definition/states.js'
import { Board, HydratedBoard, type Pyramid, type Space } from './board.js'
import { CardId, HAND_LIMIT, Major } from './cards.js'
import { Faction, HydratedFaction } from './faction.js'
import { cardPowers, hasShortcut, PowerKind, type PowerStep, type SuitPower } from './powers.js'
import {
    FactionId,
    pieceFaction,
    piecesOf,
    pieceSize,
    pips,
    PyramidSize,
    zodiacPiece
} from './pyramids.js'
import { Challenge, type CardFrame, type Frame, isCardFrame, Turn } from './turn.js'

export enum EndReason {
    Challenge = 'Challenge',
    LastStanding = 'LastStanding',
    Repetition = 'Repetition',
    // The bidding tied until nobody had a card left to bid: everyone loses (FAQ #15), though
    // the result is recorded as a draw that every player shares.
    BiddingExhausted = 'BiddingExhausted'
}

export const DECK_SCHEMA = DrawBag(CardId)

export type GnosticaGameState = Type.Static<typeof GnosticaGameState>
export const GnosticaGameState = Type.Object({
    ...Type.Omit(GameState, ['players', 'machineState']).properties,
    players: Type.Array(PlayerState, { minItems: 2, maxItems: 6 }),
    machineState: Type.Enum(MachineState),
    factions: Type.Array(Faction, { minItems: 2, maxItems: 6 }),
    board: Board,
    deck: DECK_SCHEMA,
    discard: Type.Array(CardId),
    // Bid cards revealed and waiting to be taken back.
    bidPool: Type.Array(CardId),
    turn: Type.Optional(Turn),
    challenge: Type.Optional(Challenge),
    // A position key each time a turn ends, for the repetition options.
    positions: Type.Array(Type.String()),
    // The colour that may discard and draw before its turn, after a repeated position.
    refreshFor: Type.Optional(FactionId),
    endReason: Type.Optional(Type.Enum(EndReason))
})

export const GnosticaGameStateValidator = Compile(GnosticaGameState)
export const GnosticaProjectedState = Visibility.createProjectionSchema(GnosticaGameState)
export type GnosticaProjectedState = Type.Static<typeof GnosticaProjectedState>
const GnosticaProjectedStateValidator = Compile(GnosticaProjectedState)

// The step a turn is on: the power to use next and the frame it belongs to.
export type CurrentStep = {
    frame: Frame
    step: PowerStep
    // The Chariot, Strength, Death and Sun: this step and the next may act as one.
    combinable: boolean
    // The Star Wheel's extra rod and sword act as a one-pip minion.
    singlePip: boolean
}

export class HydratedGnosticaGameState
    extends HydratableGameState<typeof GnosticaProjectedState, PlayerState>
    implements GnosticaProjectedState
{
    declare id: string
    declare gameId: string
    declare prng: PrngState
    declare activePlayerIds: string[]
    declare actionCount: number
    declare actionChecksum: number
    declare players: PlayerState[]
    declare turnManager: HydratedTurnManager
    declare machineState: MachineState
    declare result?: GameResult
    declare winningPlayerIds: string[]
    declare factions: HydratedFaction[]
    declare board: HydratedBoard
    declare deck: HydratedDeck
    declare discard: number[]
    declare bidPool: number[]
    declare turn?: Turn
    declare challenge?: Challenge
    declare positions: string[]
    declare refreshFor?: number
    declare endReason?: EndReason

    constructor(data: GnosticaProjectedState) {
        super(data, GnosticaProjectedStateValidator)
        this.factions = data.factions.map((faction) => new HydratedFaction(faction))
        this.board = new HydratedBoard(data.board)
        this.deck = new HydratedDeck(data.deck)
    }

    faction(factionId: number): HydratedFaction {
        const faction = this.factions.find((candidate) => candidate.id === factionId)
        assertExists(faction, `Colour ${factionId} is at the table`)
        return faction
    }

    factionsOf(playerId: string): HydratedFaction[] {
        return this.factions.filter((faction) => faction.playerId === playerId)
    }

    // Separate colours are enemies, teammates and a two-colour player's colours included.
    areEnemies(a: number, b: number): boolean {
        return a !== b
    }

    teamOf(factionId: number): number {
        return this.faction(factionId).team
    }

    get turnFactionId(): number | undefined {
        return this.turn?.factionId
    }

    currentTurn(): Turn {
        assertExists(this.turn, 'A turn is under way')
        return this.turn
    }

    turnFaction(): HydratedFaction {
        return this.faction(this.currentTurn().factionId)
    }

    // Whether the Star Wheel is played with, every colour having set a pyramid aside for it.
    get starWheel(): boolean {
        return this.factions.some((faction) => faction.zodiac !== undefined)
    }

    // ---- Pyramids and stashes ----

    isOnBoard(pieceId: number): boolean {
        return this.board.pyramid(pieceId) !== undefined
    }

    isInStash(pieceId: number): boolean {
        if (this.isOnBoard(pieceId)) return false
        const faction = this.faction(pieceFaction(pieceId))
        return faction.zodiac === undefined || pieceId !== zodiacPiece(faction.id)
    }

    stash(factionId: number, size: PyramidSize): number[] {
        return piecesOf(factionId, size).filter((pieceId) => this.isInStash(pieceId))
    }

    freePiece(factionId: number, size: PyramidSize): number | undefined {
        return this.stash(factionId, size)[0]
    }

    hasPyramids(factionId: number): boolean {
        return this.board.piecesOf(factionId).length > 0
    }

    // Pyramids in the void go back to their stashes.
    clearVoid(): Pyramid[] {
        return this.board.clearVoid()
    }

    // ---- Cards ----

    // Draws from the top of the pile, shuffling the discards into a new one when it runs out.
    drawCards(count: number): number[] {
        return drawWithReshuffle(
            this.deck,
            this.discard,
            count,
            this.getProtectedPrng().random,
            this.foolsInUse()
        ).drawn
    }

    // How many cards may be drawn, once those of `discarding` are discarded for it.
    drawableCount(discarding: readonly number[] = []): number {
        const kept = this.foolsInUse()
        const discards = [...this.discard, ...discarding]
        return this.deck.count() + discards.filter((cardId) => !kept.includes(cardId)).length
    }

    // The cards in use as the Fool, itself or the World copying it, until those it turned over are
    // done with. They are not shuffled into a new draw pile, where they could turn themselves over
    // without end.
    private foolsInUse(): number[] {
        const cards = (this.turn?.frames ?? []).filter(isCardFrame).map(({ cardId }) => cardId)
        return cards.filter(
            (cardId, index) =>
                cardId === Major.Fool || (cardId === Major.World && cards[index + 1] === Major.Fool)
        )
    }

    // Whether a card is to be turned over now. With none left to, the Fool may only be skipped.
    turnsOver(): boolean {
        return this.currentStep()?.step.kind === PowerKind.Reveal && this.drawableCount() > 0
    }

    takeFromDiscard(cardIds: readonly number[]) {
        takeCards(this.discard, cardIds)
    }

    // ---- The turn's powers ----

    currentFrame(): Frame | undefined {
        return this.turn?.frames.at(-1)
    }

    currentStep(): CurrentStep | undefined {
        const frame = this.currentFrame()
        if (frame === undefined) return undefined
        if (!isCardFrame(frame)) {
            const singlePip =
                frame.bonus.power === PowerKind.Rod || frame.bonus.power === PowerKind.Sword
            return { frame, step: { kind: frame.bonus.power }, combinable: false, singlePip }
        }
        const powers = cardPowers(frame.cardId)
        const step = powers[frame.step]
        assertExists(step, 'A frame holds an unused power')
        const combinable = hasShortcut(frame.cardId) && frame.step === 0 && powers.length > 1
        return { frame, step, combinable, singlePip: false }
    }

    // The power after the current one on a card with a shortcut, used together with it.
    combinedStep(): PowerStep | undefined {
        const current = this.currentStep()
        if (!current?.combinable || !isCardFrame(current.frame)) return undefined
        return cardPowers(current.frame.cardId)[1]
    }

    minionIds(): number[] {
        const turn = this.currentTurn()
        const frame = this.currentFrame()
        if (frame === undefined) return []
        const own = this.board.piecesOf(turn.factionId).map((pyramid) => pyramid.id)
        if (!isCardFrame(frame)) return own.filter((id) => frame.bonus.minionIds.includes(id))
        if (frame.allMinions) return own
        return own.filter((id) => turn.minionIds.includes(id))
    }

    isMinion(pieceId: number): boolean {
        return this.minionIds().includes(pieceId)
    }

    minionPips(pieceId: number): number {
        if (this.currentStep()?.singlePip) return 1
        return pips(pieceSize(pieceId))
    }

    // A pyramid of the turn's colour that a minion affected becomes a minion for the turn.
    affect(pieceId: number) {
        const turn = this.currentTurn()
        if (pieceFaction(pieceId) !== turn.factionId) return
        if (!turn.minionIds.includes(pieceId)) turn.minionIds.push(pieceId)
    }

    // A pyramid swapped for another size keeps its standing as a minion and its uses.
    renamePiece(from: number, to: number) {
        const turn = this.currentTurn()
        const rename = (ids: number[]) => ids.map((id) => (id === from ? to : id))
        turn.minionIds = rename(turn.minionIds)
        turn.used = {
            cup: rename(turn.used.cup),
            rod: rename(turn.used.rod),
            disc: rename(turn.used.disc),
            sword: rename(turn.used.sword)
        }
        for (const frame of turn.frames) {
            if (!isCardFrame(frame)) frame.bonus.minionIds = rename(frame.bonus.minionIds)
        }
    }

    recordUse(power: SuitPower, minionId: number) {
        const used = this.currentTurn().used[power]
        if (!used.includes(minionId)) used.push(minionId)
    }

    // Moves past the current power (or the current two, for a shortcut) and drops spent frames.
    advance(steps: 1 | 2 = 1) {
        const turn = this.currentTurn()
        const frame = turn.frames.at(-1)
        assertExists(frame, 'A power is being used')
        if (isCardFrame(frame)) {
            frame.step += steps
            if (frame.step < cardPowers(frame.cardId).length) return
        }
        turn.frames.pop()
        turn.moonSpace = undefined
        this.dropSpentFrames()
    }

    private dropSpentFrames() {
        const turn = this.currentTurn()
        for (;;) {
            const frame = turn.frames.at(-1)
            if (frame === undefined || !isCardFrame(frame)) return
            if (frame.step < cardPowers(frame.cardId).length) return
            turn.frames.pop()
        }
    }

    // Moves past the current power to use those of a card it turned over or copied, on top of its
    // own card, which stays under it, spent or not, until they are used.
    advanceTo(cardId: number, allMinions: boolean) {
        const frame = this.currentFrame()
        assertExists(frame, 'A power is being used')
        if (isCardFrame(frame)) frame.step += 1
        this.pushCard(cardId, allMinions)
    }

    pushCard(cardId: number, allMinions: boolean) {
        const frame: CardFrame = { cardId, step: 0, allMinions }
        this.currentTurn().frames.push(frame)
        this.dropSpentFrames()
    }

    // ---- Scoring and winning ----

    scoreOf(factionId: number): number {
        return this.board.scoreOf(factionId)
    }

    activeFactions(): HydratedFaction[] {
        return this.factions.filter((faction) => faction.isActive())
    }

    get teamed(): boolean {
        return new Set(this.factions.map((faction) => faction.team)).size < this.factions.length
    }

    // Colour ids in turn order: every player's first colour in the turn manager's order, then a
    // two-colour player's second ones in the same order.
    get seats(): number[] {
        const colourIn = (playerSeat: number) => (playerId: string) =>
            this.factions
                .filter(
                    (faction) => faction.playerId === playerId && faction.playerSeat === playerSeat
                )
                .map((faction) => faction.id)
        const order = this.turnManager.turnOrder
        return [...order.flatMap(colourIn(0)), ...order.flatMap(colourIn(1))]
    }

    // The bids re-sort the colours, so the turn order takes the players in their colours' new
    // order. No turn manager operation re-sorts the order freely, so this sets it.
    reseat(seats: readonly number[]) {
        const playerIds = [...new Set(seats.map((factionId) => this.faction(factionId).playerId))]
        this.turnManager.turnOrder = playerIds
        for (const [index, factionId] of seats.entries()) {
            this.faction(factionId).playerSeat = Math.floor(index / playerIds.length)
        }
        assert(
            this.seats.every((factionId, index) => factionId === seats[index]),
            'Each round of seats holds one colour of every player'
        )
    }

    nextFaction(after: number): number {
        const index = this.seats.indexOf(after)
        assert(index >= 0, `Colour ${after} has a seat`)
        for (let offset = 1; offset <= this.seats.length; offset++) {
            const candidate = this.seats[(index + offset) % this.seats.length]
            assertExists(candidate, 'A seat')
            if (this.faction(candidate).isActive()) return candidate
        }
        throw Error('No colour is left to play')
    }

    eliminate(factionId: number): Pyramid[] {
        const faction = this.faction(factionId)
        faction.eliminated = true
        const removed = this.board.piecesOf(factionId).map((pyramid) => ({ ...pyramid }))
        for (const pyramid of removed) this.board.removePyramid(pyramid.id)
        this.discard.push(...faction.knownHand())
        faction.hand = []
        faction.handCount = 0
        return removed
    }

    // The one team every remaining colour belongs to, once only one is left.
    lastTeamStanding(): number | undefined {
        const teams = new Set(this.activeFactions().map((faction) => faction.team))
        if (teams.size !== 1) return undefined
        return [...teams][0]
    }

    declareTeamWinner(team: number, reason: EndReason) {
        this.finish(reason, GameResult.Win, [team])
    }

    // Every team with a colour still in play shares the draw.
    declareDraw(reason: EndReason) {
        const teams = new Set(this.activeFactions().map((faction) => faction.team))
        this.finish(reason, GameResult.Draw, [...teams])
    }

    private finish(reason: EndReason, result: GameResult, teams: readonly number[]) {
        this.endReason = reason
        this.result = result
        const winners = this.factions
            .filter((faction) => teams.includes(faction.team))
            .map((faction) => faction.playerId)
        this.winningPlayerIds = [...new Set(winners)]
        this.turn = undefined
        this.challenge = undefined
        this.refreshFor = undefined
        this.activePlayerIds = []
    }

    // A copy to try a step on without touching this state, wherever it runs, a player's own
    // client included (@tabletop/card-territory's trial.ts): the public state, and the hand and
    // bid of `actor`, the colour acting, whose player knows them. Reading another colour's hand in
    // it throws (HydratedCardFaction.knownHand).
    trialCopy(actor: number): HydratedGnosticaGameState {
        const data = {
            ...picked<HydratedGnosticaGameState, TrialField>(this, TRIAL_FIELDS),
            turnManager: this.turnManager.dehydrate(),
            board: this.board.dehydrate(),
            deck: { items: [], remaining: this.deck.remaining },
            factions: this.factions.map((faction) => ({
                ...picked(faction, FACTION_FIELDS),
                ...(faction.id === actor
                    ? { hand: copiedHand(faction), ...picked(faction, ['bid']) }
                    : {})
            }))
        }
        if (!GnosticaProjectedStateValidator.Check(data)) {
            throw Error('A trial copy holds a whole state')
        }
        return new HydratedGnosticaGameState(data)
    }

    handRoom(factionId: number): number {
        return HAND_LIMIT - this.faction(factionId).handCount
    }

    spaceOf(pieceId: number): Space {
        const pyramid = this.board.requirePyramid(pieceId)
        return { x: pyramid.x, y: pyramid.y }
    }
}

// What a trial copy takes of the state as it is (HydratedGnosticaGameState.trialCopy): all but
// the turn manager and board, which it dehydrates, the draw pile, the colours and the secrets.
const TRIAL_FIELDS = [
    'systemVersion',
    'id',
    'gameId',
    'players',
    'activePlayerIds',
    'actionCount',
    'actionChecksum',
    'prng',
    'machineState',
    'result',
    'canContinue',
    'winningPlayerIds',
    'discard',
    'bidPool',
    'turn',
    'challenge',
    'positions',
    'refreshFor',
    'endReason'
] as const satisfies readonly (keyof HydratedGnosticaGameState)[]
type TrialField = (typeof TRIAL_FIELDS)[number]

// What a trial copy takes of each colour; of the colour acting, its hand and bid as well.
const FACTION_FIELDS = [
    ...PUBLIC_FACTION_FIELDS,
    'team',
    'playerSeat',
    'eliminated',
    'zodiac'
] as const satisfies readonly (keyof HydratedFaction)[]
