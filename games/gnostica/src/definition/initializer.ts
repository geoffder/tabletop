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
import { ALL_CARDS, HAND_LIMIT, isMajor } from '../model/cards.js'
import { type Faction, factionColor } from '../model/faction.js'
import {
    type GnosticaGameState,
    type GnosticaProjectedState,
    HydratedGnosticaGameState
} from '../model/gameState.js'
import {
    effectiveSides,
    minorStartingBoardFromConfig,
    Sides,
    starWheelFromConfig
} from './config.js'
import { MachineState } from './states.js'

export const STARTING_TERRITORIES = 9

export class GnosticaGameInitializer
    extends BaseGameInitializer<GnosticaProjectedState, HydratedGnosticaGameState>
    implements GameInitializer<GnosticaProjectedState, HydratedGnosticaGameState>
{
    readonly supportsStartingPositions = true

    initializeGameState(
        game: Game,
        state: UninitializedGameState,
        assignment?: StartingPositionAssignment
    ): HydratedGnosticaGameState {
        const sides = effectiveSides(game.config, game.players.length)
        // Colours and hands are dealt by the seating an unassigned game would have, drawn on a
        // copy of the generator, so an assignment changes only the seating and the teams.
        const playerIds = this.seat(game, new Prng(structuredClone(state.prng))).turnOrder
        const turnManager = this.seat(game, new Prng(state.prng), assignment)
        turnManager.seriesKeeps = 'latest'
        const starWheel = starWheelFromConfig(game.config)
        const factionCount = sides === Sides.TwoColours ? 4 : playerIds.length

        assertExists(state.protectedPrng, 'Shuffling the tarot needs protected randomness')
        const deckPrng = new Prng(state.protectedPrng)
        const cards = [...ALL_CARDS]
        shuffle(cards, deckPrng.random)

        const factions: Faction[] = Array.from({ length: factionCount }, (_, id) => {
            const playerId = playerIds[id % playerIds.length]
            assertExists(playerId, 'Every colour has a player')
            const seat = turnManager.turnOrder.indexOf(playerId)
            const team = sides === Sides.FreeForAll ? id : seat % 2
            const playerSeat = Math.floor(id / playerIds.length)
            const hand = cards.splice(0, HAND_LIMIT)
            return {
                id,
                playerId,
                team,
                playerSeat,
                hand,
                handCount: hand.length,
                ...(starWheel ? { zodiac: {} } : {})
            }
        })
        const minorBoard = minorStartingBoardFromConfig(game.config)
        const territories = startingCards(cards, minorBoard).map((cardId, index) => ({
            x: (index % 3) - 1,
            y: Math.floor(index / 3) - 1,
            cardId
        }))
        // The majors passed over would otherwise lie bunched near the top of the deck.
        if (minorBoard) shuffle(cards, deckPrng.random)
        const players = playerIds.map((playerId) => {
            const first = factions.find((faction) => faction.playerId === playerId)
            assertExists(first, 'Every player has a colour')
            return { playerId, color: factionColor(first.id) }
        })

        const gameState: GnosticaGameState = Object.assign(state, {
            players,
            turnManager,
            machineState: MachineState.Bidding,
            factions,
            board: { territories, pyramids: [] },
            deck: { items: cards, remaining: cards.length },
            discard: [],
            bidPool: [],
            positions: []
        })
        return new HydratedGnosticaGameState(gameState)
    }

    // The clockwise seating of the players, position zero in seat one. Colours follow from the
    // seating, so the turn manager is given only the player ids.
    private seat(
        game: Game,
        prng: Prng,
        assignment?: StartingPositionAssignment
    ): HydratedTurnManager {
        const players = game.players.map((player) => ({ playerId: player.id, color: Color.Gray }))
        return HydratedTurnManager.generate(players, prng.random, assignment)
    }
}

// Takes the starting territories from the top of the shuffled deck: the first nine cards, or,
// with majors kept off the board, the first nine minor cards (the deck is shuffled again after).
function startingCards(cards: number[], minorOnly: boolean): number[] {
    if (!minorOnly) return cards.splice(0, STARTING_TERRITORIES)
    const taken: number[] = []
    for (let index = 0; index < cards.length && taken.length < STARTING_TERRITORIES;) {
        const cardId = cards[index]
        assertExists(cardId, 'A card in the deck')
        if (isMajor(cardId)) index += 1
        else taken.push(...cards.splice(index, 1))
    }
    return taken
}
