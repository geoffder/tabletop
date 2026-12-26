import {
    assertExists,
    BaseGameInitializer,
    Color,
    type Game,
    type GameInitializer,
    HydratedTurnManager,
    Prng,
    shuffle,
    type StartingPositionAssignment,
    type UninitializedGameState
} from '@tabletop/common'
import { ALL_CARDS, isNumberCard } from '../model/cards.js'
import type { Faction } from '../model/faction.js'
import {
    HydratedZarkCityGameState,
    type ZarkCityGameState,
    type ZarkCityProjectedState
} from '../model/gameState.js'
import { MachineState } from './states.js'

export const FACTION_COLORS = [
    Color.Red,
    Color.Yellow,
    Color.Green,
    Color.Blue,
    Color.Purple
] as const

export const STARTING_HAND = 3

export class ZarkCityGameInitializer
    extends BaseGameInitializer<ZarkCityProjectedState, HydratedZarkCityGameState>
    implements GameInitializer<ZarkCityProjectedState, HydratedZarkCityGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedZarkCityGameState {
        const seated = game.players.map((player) => ({ playerId: player.id, color: Color.Gray }))
        // The seats an ordinary game draws, read from a copy of the random state so the turn
        // manager still makes the draw itself: colours and hands are dealt in this order, so an
        // assigned order (a tournament's) moves players between seats and changes nothing else.
        const ordinary = HydratedTurnManager.generate(
            seated,
            new Prng(structuredClone(state.prng)).random
        ).turnOrder
        const turnManager = HydratedTurnManager.generate(
            seated,
            new Prng(state.prng).random,
            assignment
        )
        turnManager.seriesKeeps = 'latest'

        assertExists(state.protectedPrng, 'Shuffling the deck needs protected randomness')
        const cards = [...ALL_CARDS]
        shuffle(cards, new Prng(state.protectedPrng).random)
        const factions: Faction[] = ordinary.map((playerId, id) => {
            const color = FACTION_COLORS[id]
            assertExists(color, 'Every seat has a colour')
            const hand = cards.splice(0, STARTING_HAND)
            return { id, playerId, color, hand, handCount: hand.length }
        })
        // A hand of nothing but aces and face cards is shown, and every player draws again
        // until each holds a number card.
        while (factions.some((faction) => !faction.hand.some(isNumberCard))) {
            for (const faction of factions) {
                faction.hand.push(...cards.splice(0, 1))
                faction.handCount = faction.hand.length
            }
        }

        const gameState: ZarkCityGameState = Object.assign(state, {
            players: factions.map((faction) => ({
                playerId: faction.playerId,
                color: faction.color
            })),
            turnManager,
            machineState: MachineState.Bidding,
            factions,
            board: { territories: [], pyramids: [] },
            deck: { items: cards, remaining: cards.length },
            discard: [],
            toPlace: []
        })
        return new HydratedZarkCityGameState(gameState)
    }
}
