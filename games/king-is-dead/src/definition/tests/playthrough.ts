import {
    ActionSource,
    assert,
    assertExists,
    type GameAction,
    type GameConfig,
    GameEngine,
    PlayerStatus
} from '@tabletop/common'
import { ActionType } from '../actions.js'
import { Definition } from '../definition.js'
import { KingIsDeadRuntime } from '../runtime.js'
import { MachineState } from '../states.js'
import { ActionCard, type Card, CunningCard } from '../../model/cards.js'
import type { Effect } from '../../model/effects.js'
import { type FollowerId, factionOf } from '../../model/factions.js'
import {
    HydratedKingIsDeadGameState,
    KingIsDeadGameStateValidator,
    type KingIsDeadProjectedState
} from '../../model/gameState.js'
import { REGIONS } from '../../model/map.js'
import { type Move, type Place, SUPPLY } from '../../model/places.js'

export const engine = new GameEngine(KingIsDeadRuntime)
export const MASTER_SEED = '0123456789abcdef0123456789abcdef'

export function playerIdsFor(count: number): string[] {
    return Array.from({ length: count }, (_, index) => `p${index + 1}`)
}

export function createGame(playerIds: string[] = playerIdsFor(3), config: GameConfig = {}) {
    return KingIsDeadRuntime.initializer.initializeGame(
        {
            id: 'king-is-dead-test',
            typeId: 'king-is-dead',
            ownerId: 'owner',
            seed: 5,
            config,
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

export type KingIsDeadGame = ReturnType<typeof createGame>

export function startGame(
    game: KingIsDeadGame,
    masterSeed: string = MASTER_SEED,
    playerIds?: string[]
) {
    const { startedGame, initialState } = engine.startGame(game, {
        masterSeed,
        ...(playerIds ? { startingPositions: { playerIds } } : {})
    })
    return { game: startedGame, state: initialState }
}

export function hydrate(state: KingIsDeadProjectedState) {
    return new HydratedKingIsDeadGameState(state)
}

let counter = 0
export function userAction(
    game: KingIsDeadGame,
    playerId: string,
    fields: { type: ActionType } & Record<string, unknown>
): GameAction {
    counter += 1
    return { id: `a${counter}`, gameId: game.id, source: ActionSource.User, playerId, ...fields }
}

export function run(game: KingIsDeadGame, state: KingIsDeadProjectedState, action: GameAction) {
    return engine.executeCanonicalAction({ game, state, action })
}

// Real followers for an effect, each taken from where it stands when its turn comes.
export function movesFor(state: HydratedKingIsDeadGameState, effect: Effect): Move[] {
    const where = new Map<FollowerId, Place>([
        ...state.supply().map((id): [FollowerId, Place] => [id, SUPPLY]),
        ...REGIONS.flatMap((region) =>
            state.followers[region].map((id): [FollowerId, Place] => [id, region])
        )
    ])
    return effect.map(({ faction, from, to }) => {
        const found = [...where].find(([id, place]) => place === from && factionOf(id) === faction)
        assertExists(found, `A ${faction} follower is in ${from}`)
        where.set(found[0], to)
        return { followerId: found[0], to }
    })
}

// Every way a player may play a card.
export function playsOf(
    state: HydratedKingIsDeadGameState,
    playerId: string,
    card: Card
): Record<string, unknown>[] {
    if (card === CunningCard.Spy) {
        const spied = state.spiedPlayerIds(playerId)
        if (spied.length === 0) return [{ card, moves: [] }]
        return spied.flatMap((spiedPlayerId) => {
            const copied = state.getPlayerState(spiedPlayerId).topCard()
            assertExists(copied, 'A spied player has played a card')
            return playsOf(state, playerId, copied).map((play) => ({
                ...play,
                card,
                spiedPlayerId
            }))
        })
    }
    if (card === ActionCard.Negotiate) {
        const open = state.negotiableRegions()
        if (open.length === 0) return [{ card, moves: [] }]
        return open.flatMap((one, index) =>
            open.slice(index + 1).flatMap((other) =>
                [one, other].map((fixed) => ({
                    card,
                    moves: [],
                    negotiation: { one, other, fixed }
                }))
            )
        )
    }
    const effects = state.effectsFor(playerId, card)
    if (effects.length === 0) return [{ card, moves: [] }]
    return effects.map((effect) => ({ card, moves: movesFor(state, effect) }))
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

// Plays seeded legal actions to the end.
export function playToEnd(
    game: KingIsDeadGame,
    start: KingIsDeadProjectedState,
    seed: number,
    observe?: (state: KingIsDeadProjectedState, processed: readonly GameAction[]) => void
): KingIsDeadProjectedState {
    const choose = chooser(seed)
    let raw = start
    for (let step = 0; raw.machineState !== MachineState.EndOfGame; step++) {
        assert(step < 200, 'The playout did not end')
        const state = hydrate(raw)
        const [playerId] = state.activePlayerIds
        assertExists(playerId, 'Someone is to act')
        const result = run(game, raw, userAction(game, playerId, nextFields(state, playerId)))
        raw = result.updatedState
        assert(KingIsDeadGameStateValidator.Check(raw), 'Play keeps the state canonical')
        observe?.(raw, result.processedActions)
    }
    return raw

    function nextFields(state: HydratedKingIsDeadGameState, playerId: string) {
        if (state.machineState === MachineState.Summoning) {
            const followerId = choose(REGIONS.flatMap((region) => state.followers[region]))
            return { type: ActionType.SummonFollower, followerId }
        }
        const cards = state.playableCards(playerId)
        if (cards.length === 0 || choose([true, false, false])) return { type: ActionType.Pass }
        return { type: ActionType.PlayCard, ...choose(playsOf(state, playerId, choose(cards))) }
    }
}
