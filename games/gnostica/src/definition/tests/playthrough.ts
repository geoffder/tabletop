import {
    ActionSource,
    assertExists,
    defaultGameConfig,
    GameEngine,
    type GameAction,
    type GameConfig,
    PlayerStatus,
    Prng
} from '@tabletop/common'
import { Definition } from '../definition.js'
import { GnosticaRuntime } from '../runtime.js'
import { GnosticaInfo } from '../info.js'
import { targetFromConfig } from '../config.js'
import { MachineState } from '../states.js'
import { ActionType } from '../actions.js'
import { type GnosticaProjectedState, HydratedGnosticaGameState } from '../../model/gameState.js'
import { candidateUses, mayTurn, spacesInPlay } from '../../model/candidates.js'
import { isLegalUse, type PowerUse, revealsCards, UseKind } from '../../model/uses.js'
import { zodiacChoices } from '../../model/starWheel.js'
import { FACINGS, Facing } from '../../model/pyramids.js'
import { HydratedPlacePyramid } from '../../actions/placePyramid.js'
import { HydratedActivateCard } from '../../actions/activateCard.js'
import { PowerKind } from '../../model/powers.js'
import { tradeWouldRepeat, wouldRepeat } from '../../stateHandlers/flow.js'

export const engine = new GameEngine(GnosticaRuntime)

export const MASTER_SEED = '0123456789abcdef0123456789abcdef'

export function playerIdsFor(count: number): string[] {
    return Array.from({ length: count }, (_, index) => `p${index + 1}`)
}

export function createGame(config: GameConfig = {}, playerIds: string[] = playerIdsFor(2)) {
    return GnosticaRuntime.initializer.initializeGame(
        {
            id: 'gnostica-test',
            typeId: 'gnostica',
            ownerId: 'owner',
            seed: 5,
            config: { ...defaultGameConfig(GnosticaInfo.configurator?.options ?? []), ...config },
            players: playerIds.map((id) => ({
                id,
                name: id,
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
}

export type GnosticaGame = ReturnType<typeof createGame>

export function startGame(game: GnosticaGame, masterSeed = MASTER_SEED) {
    const { startedGame, initialState } = engine.startGame(game, { masterSeed })
    return { game: startedGame, state: initialState }
}

// An action built from its fields: its own type is inferred, so extra fields are no error.
export function userAction<T extends GameAction>(action: T): T {
    return action
}

let counter = 0
export function actionBase(game: GnosticaGame, playerId: string) {
    counter += 1
    return { id: `a${counter}`, gameId: game.id, source: ActionSource.User, playerId }
}

export function execute(game: GnosticaGame, state: GnosticaProjectedState, action: GameAction) {
    return engine.executeCanonicalAction({ game, state, action }).updatedState
}

export function hydrate(state: GnosticaProjectedState): HydratedGnosticaGameState {
    return new HydratedGnosticaGameState(state)
}

function sample<T>(items: readonly T[], count: number, random: () => number): T[] {
    const pool = [...items]
    const chosen: T[] = []
    while (chosen.length < count && pool.length > 0) {
        chosen.push(...pool.splice(Math.floor(random() * pool.length), 1))
    }
    return chosen
}

// A random but purposeful player: it prefers using powers to drawing, and challenges when it
// holds the target score or, now and then, on a hunch.
export function chooseAction(
    game: GnosticaGame,
    canonical: GnosticaProjectedState,
    random: () => number
): GameAction | undefined {
    const state = hydrate(canonical)
    const playerId = state.activePlayerIds[0]
    if (playerId === undefined) return undefined
    const base = () => actionBase(game, playerId)
    const pick = <T>(items: readonly T[]): T | undefined =>
        items[Math.floor(random() * items.length)]

    switch (state.machineState) {
        case MachineState.Bidding: {
            const faction = state.factionsOf(playerId).find((candidate) => !candidate.hasBid)
            if (!faction) return undefined
            const cardId = pick(faction.knownHand())
            if (cardId === undefined) return undefined
            return userAction({ ...base(), type: ActionType.Bid, factionId: faction.id, cardId })
        }
        case MachineState.TakingBidCards: {
            const faction = state.turnFaction()
            return userAction({
                ...base(),
                type: ActionType.TakeBidCards,
                factionId: faction.id,
                cardIds: sample(state.bidPool, faction.room(), random)
            })
        }
        case MachineState.RefreshingFirst: {
            const faction = state.turnFaction()
            return random() < 0.5
                ? userAction({
                      ...base(),
                      type: ActionType.SkipPower,
                      factionId: faction.id
                  })
                : drawAction(state, base(), random)
        }
        case MachineState.MovingZodiac: {
            const faction = state.turnFaction()
            const segment = pick(zodiacChoices(faction.zodiac?.segment))
            return userAction({
                ...base(),
                type: ActionType.MoveZodiac,
                factionId: faction.id,
                segment
            })
        }
        case MachineState.ChoosingOption:
            return optionAction(state, base(), random)
        case MachineState.UsingPowers:
            return powerAction(state, base(), random, game.config)
        case MachineState.FinishingTurn: {
            const faction = state.turnFaction()
            const canChallenge = state.challenge === undefined
            const wants =
                canChallenge &&
                (state.scoreOf(faction.id) >= targetFromConfig(game.config) || random() < 0.04)
            for (const challenge of wants ? [true, false] : [false, true]) {
                if (challenge && !canChallenge) continue
                if (wouldRepeat(state, challenge, game.config)) continue
                return userAction({
                    ...base(),
                    type: ActionType.EndTurn,
                    factionId: faction.id,
                    challenge
                })
            }
            return undefined
        }
        default:
            return undefined
    }
}

type Base = ReturnType<typeof actionBase>

function drawAction(state: HydratedGnosticaGameState, base: Base, random: () => number) {
    const faction = state.turnFaction()
    const hand = faction.knownHand()
    const discards = sample(hand, Math.floor(random() * (hand.length + 1)), random)
    const room = 6 - (hand.length - discards.length)
    const drawCount = Math.min(room, state.drawableCount(discards))
    return userAction({
        ...base,
        type: ActionType.DrawCards,
        factionId: faction.id,
        discards,
        drawCount,
        revealsInfo: drawCount > 0
    })
}

function optionAction(state: HydratedGnosticaGameState, base: Base, random: () => number) {
    const faction = state.turnFaction()
    if (!state.hasPyramids(faction.id)) {
        const spaces = spacesInPlay(state).filter((space) =>
            HydratedPlacePyramid.canPlaceAt(state, space.x, space.y)
        )
        const space = spaces[Math.floor(random() * spaces.length)]
        if (!space) return undefined
        const facing = FACINGS[Math.floor(random() * FACINGS.length)] ?? Facing.Up
        return userAction({
            ...base,
            type: ActionType.PlacePyramid,
            factionId: faction.id,
            ...space,
            facing
        })
    }
    const roll = random()
    const hand = faction.knownHand()
    if (roll < 0.45) {
        const territories = state.board.territories.filter((territory) =>
            HydratedActivateCard.canActivate(state, faction.id, territory.x, territory.y)
        )
        const territory = territories[Math.floor(random() * territories.length)]
        if (territory) {
            return userAction({
                ...base,
                type: ActionType.ActivateCard,
                factionId: faction.id,
                x: territory.x,
                y: territory.y
            })
        }
    }
    if (roll < 0.85 && hand.length > 0) {
        const cardId = hand[Math.floor(random() * hand.length)]
        return userAction({ ...base, type: ActionType.PlayCard, factionId: faction.id, cardId })
    }
    if (roll < 0.92) {
        const pieces = state.board.piecesOf(faction.id)
        const piece = pieces[Math.floor(random() * pieces.length)]
        const facings = FACINGS.filter((facing) => facing !== piece?.facing)
        const facing = facings[Math.floor(random() * facings.length)]
        if (piece && facing) {
            return userAction({
                ...base,
                type: ActionType.Orient,
                factionId: faction.id,
                pieceId: piece.id,
                facing
            })
        }
    }
    return drawAction(state, base, random)
}

function withFacing(
    state: HydratedGnosticaGameState,
    use: PowerUse,
    random: () => number
): PowerUse {
    if (!mayTurn(state, use) || random() < 0.5) return use
    const facing = FACINGS[Math.floor(random() * FACINGS.length)]
    switch (use.kind) {
        case UseKind.Move:
            return {
                ...use,
                legs: use.legs.map((leg, index) =>
                    index === use.legs.length - 1 ? { ...leg, facing } : leg
                )
            }
        case UseKind.GrowPyramid:
        case UseKind.AttackPyramid:
        case UseKind.RelocatePyramid:
            return { ...use, facing }
        default:
            return use
    }
}

function powerAction(
    state: HydratedGnosticaGameState,
    base: Base,
    random: () => number,
    config: GameConfig
) {
    const faction = state.turnFaction()
    const kind = state.currentStep()?.step.kind
    const skip = userAction({
        ...base,
        type: ActionType.SkipPower,
        factionId: faction.id
    })
    if (state.turnsOver()) {
        return userAction({
            ...base,
            type: ActionType.TurnOverCard,
            factionId: faction.id,
            revealsInfo: true
        })
    }
    if (kind === PowerKind.Reveal) return skip
    if (kind === PowerKind.Refresh) return random() < 0.3 ? skip : drawAction(state, base, random)
    const uses = [...candidateUses(state)].filter(
        (use) => isLegalUse(state, use) && !tradeWouldRepeat(state, use, config)
    )
    if (uses.length === 0 || (random() < 0.1 && state.currentTurn().moonSpace === undefined)) {
        return skip
    }
    const picked = uses[Math.floor(random() * uses.length)]
    assertExists(picked, 'A legal use')
    const use = withFacing(state, picked, random)
    return {
        ...base,
        type: ActionType.UsePower,
        factionId: faction.id,
        use,
        ...(revealsCards(use) ? { revealsInfo: true } : {})
    }
}

export type PlayoutResult = { state: GnosticaProjectedState; steps: number }

export function playout(created: GnosticaGame, seed: number, maxSteps = 4000): PlayoutResult {
    const prng = new Prng({ seed, invocations: 0 })
    const started = startGame(created, `${MASTER_SEED.slice(0, -4)}${(0x1000 + seed).toString(16)}`)
    const game = started.game
    let state = started.state
    let steps = 0
    while (state.machineState !== MachineState.EndOfGame && steps < maxSteps) {
        const action = chooseAction(game, state, prng.random)
        if (action === undefined) throw Error(`No action in ${state.machineState} at step ${steps}`)
        state = execute(game, state, action)
        steps += 1
    }
    return { state, steps }
}
