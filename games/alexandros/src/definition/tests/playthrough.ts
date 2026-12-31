import {
    ActionSource,
    assert,
    assertExists,
    type GameAction,
    GameEngine,
    PlayerStatus
} from '@tabletop/common'
import { ActionType } from '../actions.js'
import { Definition } from '../definition.js'
import { AlexandrosRuntime } from '../runtime.js'
import { MachineState } from '../states.js'
import type { CardId } from '../../model/cards.js'
import type { PointId, SpaceId } from '../../model/geometry.js'
import {
    AlexandrosGameStateValidator,
    type AlexandrosProjectedState,
    HydratedAlexandrosGameState
} from '../../model/gameState.js'
import { cheapestShortestRoute } from '../../model/march.js'
import { compensationDue, emblemsDue, payFrom } from '../../model/occupation.js'

export const engine = new GameEngine(AlexandrosRuntime)
export const MASTER_SEED = '0123456789abcdef0123456789abcdef'

export function playerIdsFor(count: number): string[] {
    return Array.from({ length: count }, (_, index) => `p${index + 1}`)
}

export function createGame(playerIds: string[] = playerIdsFor(3)) {
    return AlexandrosRuntime.initializer.initializeGame(
        {
            id: 'alexandros-test',
            typeId: 'alexandros',
            ownerId: 'owner',
            seed: 5,
            config: {},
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

export type AlexandrosGame = ReturnType<typeof createGame>

export function startGame(
    game: AlexandrosGame,
    masterSeed: string = MASTER_SEED,
    playerIds?: string[]
) {
    const { startedGame, initialState } = engine.startGame(game, {
        masterSeed,
        ...(playerIds ? { startingPositions: { playerIds } } : {})
    })
    return { game: startedGame, state: initialState }
}

export function hydrate(state: AlexandrosProjectedState) {
    return new HydratedAlexandrosGameState(state)
}

let counter = 0
export function userAction(
    game: AlexandrosGame,
    playerId: string,
    fields: { type: ActionType } & Record<string, unknown>
): GameAction {
    counter += 1
    return { id: `a${counter}`, gameId: game.id, source: ActionSource.User, playerId, ...fields }
}

export function run(game: AlexandrosGame, state: AlexandrosProjectedState, action: GameAction) {
    return engine.executeCanonicalAction({ game, state, action })
}

// The march with a card to a corner of a space, by the first shortest route found.
export function marchFields(
    state: HydratedAlexandrosGameState,
    cardId: CardId,
    spaceId: SpaceId,
    point: PointId
) {
    const walls = new Set(state.walls)
    const { route } = cheapestShortestRoute(state.alexander, point, (line) =>
        walls.has(line) ? 0 : 1
    )
    const reveals = state.isFaceUp(cardId) && state.drawableCount() > 0
    return {
        type: ActionType.March,
        cardId,
        spaceId,
        route,
        ...(reveals ? { revealsInfo: true } : {})
    }
}

// Every action the player to act may take, but for the choice among equal routes and among the
// spaces a guard could stand on: one with as few guards as the hand allows for each province.
export function legalActions(game: AlexandrosGame, raw: AlexandrosProjectedState): GameAction[] {
    const state = hydrate(raw)
    const [playerId] = state.activePlayerIds
    assertExists(playerId, 'Someone is to act')
    const player = state.getPlayerState(playerId)
    const hand = player.hand
    assertExists(hand, 'The tests see every hand')
    const act = (fields: { type: ActionType } & Record<string, unknown>) =>
        userAction(game, playerId, fields)

    if (state.machineState === MachineState.Marching) {
        const cards = [...state.market.filter((cardId) => cardId !== null), ...hand]
        return cards.flatMap((cardId) =>
            state
                .targetsFor(cardId)
                .flatMap(({ spaceId, points }) =>
                    points.map((point) => act(marchFields(state, cardId, spaceId, point)))
                )
        )
    }

    const actions: GameAction[] = [act({ type: ActionType.EndTurn })]
    if (state.drawableCount() > 0)
        actions.push(act({ type: ActionType.DrawCard, revealsInfo: true }))
    for (const cardId of state.market) {
        if (cardId !== null) actions.push(act({ type: ActionType.TakeCard, cardId }))
    }
    for (const cardId of hand) {
        if (state.canLevyWith(playerId, cardId)) {
            actions.push(act({ type: ActionType.LevyTaxes, cardId }))
        }
    }
    for (const guard of player.guards) {
        actions.push(act({ type: ActionType.RecallGuard, guardId: guard.id }))
    }
    const supply = player.guardsInSupply().length
    for (const province of state.provinceMap().provinces) {
        const garrison = state.garrisonOf(province)
        if (garrison?.playerId === playerId) continue
        const ousted = garrison?.guards.map((guard) => guard.spaceId) ?? []
        const guardSpaceIds: SpaceId[] = []
        for (const spaceId of province.emblemSpaces) {
            if (guardSpaceIds.length >= supply) break
            guardSpaceIds.push(spaceId)
            const cardIds = payFrom(hand, emblemsDue(province.emblemSpaces, ousted, guardSpaceIds))
            if (cardIds === undefined) continue
            const owed = garrison ? compensationDue(cardIds.length, state.numPlayers) : 0
            actions.push(
                act({
                    type: ActionType.Occupy,
                    guardSpaceIds,
                    cardIds,
                    compensation: cardIds.slice(0, owed)
                })
            )
            break
        }
    }
    return actions
}

export function chooser(seed: number) {
    let value = seed + 1
    return <T>(options: readonly T[]): T => {
        value = (value * 1103515245 + 12345) % 2147483648
        const option = options[Math.floor((value / 2147483648) * options.length)]
        assertExists(option, 'There is something to choose from')
        return option
    }
}

// Plays seeded legal actions to the end, keener on provinces and taxes than on ending turns early.
export function playToEnd(
    game: AlexandrosGame,
    start: AlexandrosProjectedState,
    seed: number,
    observe?: (state: AlexandrosProjectedState, processed: readonly GameAction[]) => void
): AlexandrosProjectedState {
    const choose = chooser(seed)
    let state = start
    for (let step = 0; state.machineState !== MachineState.EndOfGame; step++) {
        assert(step < 2000, 'The playout did not end')
        const actions = legalActions(game, state)
        const keen = actions.filter(
            ({ type }) => type === ActionType.Occupy || type === ActionType.LevyTaxes
        )
        const other = actions.filter(({ type }) => type !== ActionType.EndTurn)
        const pool = keen.length > 0 && step % 3 !== 0 ? keen : other.length > 0 ? other : actions
        const result = run(game, state, choose(pool))
        state = result.updatedState
        assert(AlexandrosGameStateValidator.Check(state), 'Play keeps the state canonical')
        observe?.(state, result.processedActions)
    }
    return state
}

export function everyCard(state: AlexandrosProjectedState): CardId[] {
    return [
        ...state.market.filter((cardId) => cardId !== null),
        ...state.discard,
        ...state.deck.items,
        ...state.players.flatMap((player) => player.hand ?? [])
    ].toSorted((a, b) => a - b)
}
