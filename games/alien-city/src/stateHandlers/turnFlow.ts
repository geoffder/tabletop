import { assert, assertExists, GameResult } from '@tabletop/common'
import { HydratedAlienCityGameState } from '../model/gameState.js'
import { MachineState } from '../definition/states.js'

export type TurnEnd = { next: MachineState; passedPlayerId?: string }

export function turnHolder(state: HydratedAlienCityGameState): string {
    const turn = state.turnManager.currentTurn()
    assertExists(turn, 'A builder builds or caps only during a turn')
    return turn.playerId
}

// The game ends once neither builder can build: the city is full, or every structure that is
// left has no lot it may go on.
export function cityIsFinished(state: HydratedAlienCityGameState): boolean {
    return state.players.every((player) => !state.canBuild(player.playerId))
}

// A builder who cannot build is passed over while the other still can.
export function finishTurn(state: HydratedAlienCityGameState, moverId: string): TurnEnd {
    state.turnManager.endTurn(state.actionCount)
    if (cityIsFinished(state)) {
        endGame(state)
        return { next: MachineState.EndOfGame }
    }
    const nextId = state.turnManager.startNextTurn(state.actionCount, (playerId) =>
        state.canBuild(playerId)
    )
    assert(state.canBuild(nextId), 'The next builder can build')
    return nextId === moverId
        ? { next: MachineState.Building, passedPlayerId: state.opponentOf(moverId) }
        : { next: MachineState.Building }
}

function endGame(state: HydratedAlienCityGameState) {
    const [first, second] = state.players.map((player) => ({
        playerId: player.playerId,
        total: state.scoreOf(player.playerId).total
    }))
    if (first.total === second.total) {
        state.result = GameResult.Draw
        state.winningPlayerIds = [first.playerId, second.playerId]
    } else {
        state.result = GameResult.Win
        state.winningPlayerIds = [first.total > second.total ? first.playerId : second.playerId]
    }
}
