import {
    ActionSource,
    defaultGameConfig,
    GameEngine,
    PlayerStatus,
    type GameAction
} from '@tabletop/common'
import { Definition } from '../definition.js'
import { FendoRuntime } from '../runtime.js'
import { FendoInfo } from '../info.js'
import type { WhitePlayer } from '../config.js'
import { MachineState } from '../states.js'
import { ActionType } from '../actions.js'
import { HydratedFendoGameState, type FendoGameState } from '../../model/gameState.js'

export const engine = new GameEngine(FendoRuntime)

export const MASTER_SEED = '0123456789abcdef0123456789abcdef'

export type FendoConfig = {
    size?: string
    whitePlayer?: WhitePlayer
    whitePawns?: string
    orangePawns?: string
}

// `userIds` gives seats a user; the game's creator is the user `ownerId`.
export function createGame(
    config: FendoConfig = {},
    playerIds: string[] = ['white', 'orange'],
    owner: { ownerId: string; userIds: Record<string, string> } = { ownerId: 'owner', userIds: {} }
) {
    return FendoRuntime.initializer.initializeGame(
        {
            id: 'fendo-test',
            typeId: 'fendo',
            ownerId: owner.ownerId,
            seed: 5,
            config: { ...defaultGameConfig(FendoInfo.configurator?.options ?? []), ...config },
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

export type FendoGame = ReturnType<typeof createGame>

let counter = 0
export function actionBase(game: FendoGame, playerId: string) {
    counter += 1
    return { id: `a${counter}`, gameId: game.id, source: ActionSource.User, playerId }
}

export function execute(game: FendoGame, state: FendoGameState, action: GameAction) {
    return engine.executeCanonicalAction({ game, state, action }).updatedState
}

// Every action the player to act may take.
export function legalActions(game: FendoGame, state: FendoGameState): GameAction[] {
    const hydrated = new HydratedFendoGameState(state)
    const [playerId] = state.activePlayerIds
    const base = () => actionBase(game, playerId)
    const fencesOf = (pawnId: number) => {
        const square = hydrated.board.pawn(pawnId).square
        return hydrated.board
            .legalFences(square)
            .map((edge) => ({ ...base(), type: ActionType.BuildFence, pawnId, edge }))
    }
    if (state.machineState === MachineState.BuildingFence) {
        const builderId = hydrated.builderId
        if (builderId === undefined) throw Error('No pawn to build')
        return fencesOf(builderId)
    }
    const builds: GameAction[] = hydrated
        .builders(playerId)
        .flatMap((pawnId) => [
            ...fencesOf(pawnId),
            ...hydrated.board
                .moveTargets(pawnId)
                .map((to) => ({ ...base(), type: ActionType.MovePawn, pawnId, to }))
        ])
    const placements: GameAction[] = hydrated
        .placements(playerId)
        .map((to) => ({ ...base(), type: ActionType.PlacePawn, to }))
    return [...builds, ...placements]
}

export function seededChooser(seed: number) {
    let value = seed + 1
    return <T>(options: T[]): T => {
        value = (value * 1103515245 + 12345) % 2147483648
        return options[value % options.length]
    }
}

// Plays legal actions chosen by a seeded generator until the game ends.
export function playToEnd(game: FendoGame, state: FendoGameState, seed: number): FendoGameState {
    const choose = seededChooser(seed)
    const squares = state.board.size * state.board.size
    let steps = 0
    while (state.machineState !== MachineState.EndOfGame) {
        const actions = legalActions(game, state)
        if (actions.length === 0) throw Error(`No legal action after ${steps} steps`)
        state = execute(game, state, choose(actions))
        steps += 1
        // A move and a fence for every groove, and a placement for every pawn.
        if (steps > 4 * squares + 14) throw Error('The playout did not end')
    }
    return state
}
