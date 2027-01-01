import { assertExists, type GameConfig, type MachineContext } from '@tabletop/common'
import { ChallengeOutcome, type HydratedEndTurn } from '../actions/endTurn.js'
import { HydratedPlacePyramid } from '../actions/placePyramid.js'
import { RollZodiac } from '../actions/rollZodiac.js'
import { Repetition, repetitionFromConfig, targetFromConfig } from '../definition/config.js'
import { MachineState } from '../definition/states.js'
import { legalUses, spacesInPlay } from '../model/candidates.js'
import { EndReason, HydratedGnosticaGameState } from '../model/gameState.js'
import { positionKey } from '../model/position.js'
import { pieceFaction } from '../model/pyramids.js'
import { segmentPower } from '../model/starWheel.js'
import { newTurn } from '../model/turn.js'
import { applyUse, isLegalUse, type PowerUse, UseKind } from '../model/uses.js'

const REPETITIONS_TO_DRAW = 3

export function turnHolder(state: HydratedGnosticaGameState): string {
    return state.turnFaction().playerId
}

export function beginTurn(state: HydratedGnosticaGameState, factionId: number): MachineState {
    const faction = state.faction(factionId)
    state.turn = newTurn(factionId)
    state.turnManager.startTurn(faction.playerId, state.actionCount)
    if (state.challenge?.factionId === factionId) state.challenge.lastTurn = true
    state.activePlayerIds = [faction.playerId]
    if (state.refreshFor === factionId) return MachineState.RefreshingFirst
    return afterRefresh(state)
}

export function afterRefresh(state: HydratedGnosticaGameState): MachineState {
    state.refreshFor = undefined
    return state.starWheel ? MachineState.MovingZodiac : startOption(state)
}

// The rules give a colour off the board nothing to do but place a pyramid in an empty space, so
// with every space taken its turn has no option.
export function startOption(state: HydratedGnosticaGameState): MachineState {
    const canAct =
        state.hasPyramids(state.currentTurn().factionId) ||
        spacesInPlay(state).some(({ x, y }) => HydratedPlacePyramid.canPlaceAt(state, x, y))
    return canAct ? MachineState.ChoosingOption : MachineState.FinishingTurn
}

// Once a card's powers are used up, the Star Wheel may give one more before the turn ends. With
// the last territory destroyed nobody can play again, and the game ends there.
export function afterPowers(state: HydratedGnosticaGameState): MachineState {
    if (state.board.territories.length === 0) {
        state.turnManager.endTurn(state.actionCount)
        state.declareDraw(EndReason.BoardEmptied)
        return MachineState.EndOfGame
    }
    const turn = state.currentTurn()
    if (turn.frames.length > 0) return MachineState.UsingPowers
    if (state.starWheel && turn.optionTaken && turn.bonusOffered !== true) {
        turn.bonusOffered = true
        const segment = state.turnFaction().zodiac?.segment
        if (segment !== undefined) {
            const power = segmentPower(segment)
            const onBoard = turn.used[power].filter((pieceId) => state.isOnBoard(pieceId))
            if (onBoard.length > 0) {
                turn.frames.push({ bonus: { power, minionIds: onBoard } })
                return MachineState.UsingPowers
            }
        }
    }
    return MachineState.FinishingTurn
}

// The position before the first turn counts towards repetition too.
export function recordStartingPosition(
    state: HydratedGnosticaGameState,
    first: number,
    config: GameConfig
) {
    if (repetitionFromConfig(config) === Repetition.Standard) return
    state.positions.push(positionKey(state, first))
}

type TurnClose = { ended: true } | { ended: false; next: number; repeated: boolean }

function ended(state: HydratedGnosticaGameState, action?: HydratedEndTurn): TurnClose {
    if (action?.metadata) {
        action.metadata.endReason = state.endReason
        action.metadata.winningPlayerIds = [...state.winningPlayerIds]
    }
    return { ended: true }
}

// The end of a turn: the challenge it settles or calls, and the position it leaves.
export function closeTurn(
    state: HydratedGnosticaGameState,
    challenge: boolean,
    config: GameConfig,
    action?: HydratedEndTurn
): TurnClose {
    const factionId = state.currentTurn().factionId
    state.turnManager.endTurn(state.actionCount)
    if (state.challenge?.factionId === factionId && state.challenge.lastTurn) {
        state.challenge = undefined
        if (state.scoreOf(factionId) >= targetFromConfig(config)) {
            if (action?.metadata) action.metadata.challengeOutcome = ChallengeOutcome.Won
            state.declareTeamWinner(state.teamOf(factionId), EndReason.Challenge)
            return ended(state, action)
        }
        const removed = state.eliminate(factionId)
        if (action?.metadata) {
            action.metadata.challengeOutcome = ChallengeOutcome.Failed
            action.metadata.removed = removed
        }
        const team = state.lastTeamStanding()
        if (team !== undefined) {
            state.declareTeamWinner(team, EndReason.LastStanding)
            return ended(state, action)
        }
    }
    if (challenge) state.challenge = { factionId, lastTurn: false }
    const next = state.nextFaction(factionId)
    const repetition = repetitionFromConfig(config)
    if (repetition === Repetition.Standard) return { ended: false, next, repeated: false }
    const key = positionKey(state, next)
    const seen = state.positions.filter((earlier) => earlier === key).length
    state.positions.push(key)
    if (action?.metadata && seen > 0) action.metadata.repeated = true
    if (repetition === Repetition.Draw && seen + 1 >= REPETITIONS_TO_DRAW) {
        state.declareDraw(EndReason.Repetition)
        return ended(state, action)
    }
    if (repetition === Repetition.Refresh && seen > 0) state.refreshFor = next
    return { ended: false, next, repeated: seen > 0 }
}

// Under "no repeats", whether ending the turn so would bring back an earlier position.
export function wouldRepeat(
    state: HydratedGnosticaGameState,
    challenge: boolean,
    config: GameConfig
): boolean {
    if (repetitionFromConfig(config) !== Repetition.Superko) return false
    const trial = state.trialCopy(state.currentTurn().factionId)
    const close = closeTurn(trial, challenge, config)
    return !close.ended && close.repeated
}

// Under "no repeats", whether a use trades hands into an earlier position that no power left could
// change. Undo cannot take a trade back, so it is refused before the hands are seen. The player's
// own client asks too: the trial holds how many cards each hand has, never what the other holds.
export function tradeWouldRepeat(
    state: HydratedGnosticaGameState,
    use: PowerUse,
    config: GameConfig
): boolean {
    if (repetitionFromConfig(config) !== Repetition.Superko) return false
    if (use.kind !== UseKind.Trade || !isLegalUse(state, use)) return false
    const trial = state.trialCopy(state.currentTurn().factionId)
    const mine = trial.turnFaction()
    const theirs = trial.faction(pieceFaction(use.pieceId))
    ;[mine.handCount, theirs.handCount] = [theirs.handCount, mine.handCount]
    mine.hand = []
    trial.advance(1)
    if (!wouldRepeat(trial, false, config)) return false
    while (afterPowers(trial) === MachineState.UsingPowers) {
        if (trial.turnsOver() || canLeaveRepeat(trial, config)) return false
        trial.advance(1)
    }
    return true
}

function canLeaveRepeat(state: HydratedGnosticaGameState, config: GameConfig): boolean {
    return legalUses(state).some((use) => {
        const after = state.trialCopy(state.currentTurn().factionId)
        applyUse(after, use)
        return !wouldRepeat(after, false, config)
    })
}

export function endTurn(
    action: HydratedEndTurn,
    context: MachineContext<HydratedGnosticaGameState>
): MachineState {
    const { gameState: state } = context
    const close = closeTurn(state, action.challenge, context.gameConfig, action)
    if (close.ended) return MachineState.EndOfGame
    const faction = state.turnFaction()
    if (state.starWheel && faction.isActive()) {
        context.addSystemAction(RollZodiac, {
            factionId: faction.id,
            revealsInfo: true
        })
        state.activePlayerIds = []
        return MachineState.FinishingTurn
    }
    return beginTurn(state, close.next)
}

export function nextTurnAfterRoll(state: HydratedGnosticaGameState): MachineState {
    const turn = state.turn
    assertExists(turn, 'The rolled turn is still recorded')
    return beginTurn(state, state.nextFaction(turn.factionId))
}
