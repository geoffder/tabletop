import {
    ActionSource,
    defaultGameConfig,
    GameEngine,
    PlayerStatus,
    type GameAction
} from '@tabletop/common'
import { Definition } from '../definition.js'
import { MinoaRuntime } from '../runtime.js'
import { MinoaInfo } from '../info.js'
import type { FirstPlayer } from '../config.js'
import { MachineState } from '../states.js'
import { ActionType } from '../actions.js'
import { HydratedMinoaGameState, type MinoaGameState } from '../../model/gameState.js'
import { LINES } from '../../model/geometry.js'
import type { PlaceStick } from '../../actions/placeStick.js'

export const engine = new GameEngine(MinoaRuntime)

// A fixed master seed, so the draw for seats is the same on every run.
export const MASTER_SEED = '0123456789abcdef0123456789abcdef'

export function createGame(
    playerIds: string[] = ['alice', 'bob'],
    options: {
        firstPlayer?: FirstPlayer
        ownerId?: string
        userIds?: Record<string, string>
    } = {}
) {
    return MinoaRuntime.initializer.initializeGame(
        {
            id: 'minoa-test',
            typeId: 'minoa',
            ownerId: options.ownerId ?? 'owner',
            seed: 5,
            config: {
                ...defaultGameConfig(MinoaInfo.configurator?.options ?? []),
                ...(options.firstPlayer === undefined ? {} : { firstPlayer: options.firstPlayer })
            },
            players: playerIds.map((id) => ({
                id,
                name: id,
                userId: options.userIds?.[id],
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
}

export type MinoaGame = ReturnType<typeof createGame>

let counter = 0
export function actionBase(game: MinoaGame, playerId: string) {
    counter += 1
    return { id: `a${counter}`, gameId: game.id, source: ActionSource.User, playerId }
}

export function placeAction(game: MinoaGame, playerId: string, line: number): PlaceStick {
    return { ...actionBase(game, playerId), type: ActionType.PlaceStick, line }
}

export function execute(game: MinoaGame, state: MinoaGameState, action: GameAction) {
    return engine.executeCanonicalAction({ game, state, action }).updatedState
}

// Every action the player to act may take.
export function legalActions(game: MinoaGame, state: MinoaGameState): PlaceStick[] {
    const [playerId] = state.activePlayerIds
    return new HydratedMinoaGameState(state)
        .placementsFor(playerId)
        .map((line) => placeAction(game, playerId, line))
}

// Plays legal actions chosen by a seeded generator until the game ends. Edge lines are chosen
// only now and then, so games run long with black sticks as well as end by filling the edge.
export function playToEnd(game: MinoaGame, state: MinoaGameState, seed: number): MinoaGameState {
    let value = seed + 1
    const random = () => {
        value = (value * 1103515245 + 12345) % 2147483648
        return value / 2147483648
    }
    const choose = <T>(options: T[]): T => options[Math.floor(random() * options.length)]
    let steps = 0
    while (state.machineState !== MachineState.EndOfGame) {
        const actions = legalActions(game, state)
        if (actions.length === 0) throw Error(`No legal action after ${steps} steps`)
        const edges = actions.filter((action) => LINES[action.line].edge)
        const inner = actions.filter((action) => !LINES[action.line].edge)
        const pool = edges.length > 0 && (inner.length === 0 || random() < 0.3) ? edges : inner
        state = execute(game, state, choose(pool))
        steps += 1
        if (steps > LINES.length) throw Error('The playout did not end')
    }
    return state
}
