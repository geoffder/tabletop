import {
    ActionSource,
    defaultGameConfig,
    GameEngine,
    PlayerStatus,
    type GameAction
} from '@tabletop/common'
import { Definition } from '../definition.js'
import { AlienCityRuntime } from '../runtime.js'
import { AlienCityInfo } from '../info.js'
import type { BlackPlayer } from '../config.js'
import { MachineState } from '../states.js'
import { ActionType } from '../actions.js'
import { HydratedAlienCityGameState, type AlienCityGameState } from '../../model/gameState.js'
import { STRUCTURE_COUNT } from '../../model/pieces.js'

export const engine = new GameEngine(AlienCityRuntime)

export const MASTER_SEED = '0123456789abcdef0123456789abcdef'

export type AlienCityConfig = { blackPlayer?: BlackPlayer }

// `userIds` gives seats a user; the game's creator is the user `ownerId`.
export function createGame(
    config: AlienCityConfig = {},
    playerIds: string[] = ['black', 'white'],
    owner: { ownerId: string; userIds: Record<string, string> } = { ownerId: 'owner', userIds: {} }
) {
    return AlienCityRuntime.initializer.initializeGame(
        {
            id: 'alien-city-test',
            typeId: 'alien-city',
            ownerId: owner.ownerId,
            seed: 5,
            config: { ...defaultGameConfig(AlienCityInfo.configurator?.options ?? []), ...config },
            players: playerIds.map((id) => ({
                id,
                name: id,
                userId: owner.userIds[id],
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
}

export type AlienCityGame = ReturnType<typeof createGame>

let counter = 0
export function actionBase(game: AlienCityGame, playerId: string) {
    counter += 1
    return { id: `a${counter}`, gameId: game.id, source: ActionSource.User, playerId }
}

export function execute(game: AlienCityGame, state: AlienCityGameState, action: GameAction) {
    return engine.executeCanonicalAction({ game, state, action }).updatedState
}

// Every action the player to act may take.
export function legalActions(game: AlienCityGame, state: AlienCityGameState): GameAction[] {
    const hydrated = new HydratedAlienCityGameState(state)
    const [playerId] = state.activePlayerIds
    const base = () => actionBase(game, playerId)
    if (state.machineState === MachineState.Capping) {
        return [
            ...hydrated.board.uncappedTowers().map((towerId) => ({
                ...base(),
                type: ActionType.CapTower,
                towerId
            })),
            { ...base(), type: ActionType.SkipCap }
        ]
    }
    const kinds = new Map(
        hydrated.unbuilt(playerId).map(({ kind, guild }) => [`${kind} ${guild}`, { kind, guild }])
    )
    return [...kinds.values()].flatMap(({ kind, guild }) =>
        hydrated.board
            .legalLots(kind, guild)
            .map((lot) => ({ ...base(), type: ActionType.Build, kind, guild, lot }))
    )
}

// Plays legal actions chosen by a seeded generator until the game ends.
export function playToEnd(
    game: AlienCityGame,
    state: AlienCityGameState,
    seed: number,
    observe?: (state: AlienCityGameState) => void
): AlienCityGameState {
    let value = seed + 1
    const choose = <T>(options: T[]): T => {
        value = (value * 1103515245 + 12345) % 2147483648
        return options[value % options.length]
    }
    let steps = 0
    while (state.machineState !== MachineState.EndOfGame) {
        const actions = legalActions(game, state)
        if (actions.length === 0) throw Error(`No legal action after ${steps} steps`)
        state = execute(game, state, choose(actions))
        observe?.(state)
        steps += 1
        // A build and a cap for every structure.
        if (steps > 2 * STRUCTURE_COUNT) throw Error('The playout did not end')
    }
    return state
}
