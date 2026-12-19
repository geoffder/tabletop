import {
    assertExists,
    BaseGameInitializer,
    Color,
    type Game,
    type GameInitializer,
    HydratedTurnManager,
    Prng,
    shuffle,
    type UninitializedGameState
} from '@tabletop/common'
import { ALL_CARDS, HAND_LIMIT, isMajor } from '../model/cards.js'
import type { Faction } from '../model/faction.js'
import {
    type GnosticaGameState,
    type GnosticaProjectedState,
    HydratedGnosticaGameState
} from '../model/gameState.js'
import {
    effectiveSides,
    minorStartingBoardFromConfig,
    Sides,
    starWheelFromConfig,
    targetFromConfig
} from './config.js'
import { MachineState } from './states.js'

// Colours by seat: in team games the teams alternate, so each team's colours share a temperature.
export const FACTION_COLORS = [
    Color.Red,
    Color.Blue,
    Color.Yellow,
    Color.Green,
    Color.Purple,
    Color.Black
] as const

export const STARTING_TERRITORIES = 9

export class GnosticaGameInitializer
    extends BaseGameInitializer<GnosticaProjectedState, HydratedGnosticaGameState>
    implements GameInitializer<GnosticaProjectedState, HydratedGnosticaGameState>
{
    initializeGameState(game: Game, state: UninitializedGameState): HydratedGnosticaGameState {
        const prng = new Prng(state.prng)
        const sides = effectiveSides(game.config, game.players.length)
        const playerIds = game.players.map((player) => player.id)
        shuffle(playerIds, prng.random)
        const factionCount = sides === Sides.TwoColours ? 4 : playerIds.length
        const teamCount = sides === Sides.FreeForAll ? factionCount : 2

        assertExists(state.protectedPrng, 'Shuffling the tarot needs protected randomness')
        const deckPrng = new Prng(state.protectedPrng)
        const cards = [...ALL_CARDS]
        shuffle(cards, deckPrng.random)

        const factions: Faction[] = Array.from({ length: factionCount }, (_, id) => {
            const playerId = playerIds[id % playerIds.length]
            const color = FACTION_COLORS[id]
            assertExists(playerId, 'Every colour has a player')
            assertExists(color, 'Every colour has a colour')
            const hand = cards.splice(0, HAND_LIMIT)
            return { id, playerId, color, team: id % teamCount, hand, handCount: hand.length }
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
            return { playerId, color: first.color }
        })
        const turnManager = HydratedTurnManager.generate(players, prng.random)
        turnManager.turnOrder = [...playerIds]
        turnManager.seriesKeeps = 'latest'

        const gameState: GnosticaGameState = Object.assign(state, {
            players,
            turnManager,
            machineState: MachineState.Bidding,
            factions,
            seats: factions.map((faction) => faction.id),
            board: { territories, pyramids: [] },
            deck: { items: cards, remaining: cards.length },
            discard: [],
            bidPool: [],
            positions: [],
            target: targetFromConfig(game.config),
            starWheel: starWheelFromConfig(game.config)
        })
        return new HydratedGnosticaGameState(gameState)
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
