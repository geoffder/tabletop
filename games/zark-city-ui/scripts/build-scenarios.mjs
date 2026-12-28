// Writes the harness's scenarios: `node scripts/build-scenarios.mjs` after building
// `@tabletop/zark-city`. Each position is set out by hand on a started game; the README says what
// each one is for.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GameEngine, PlayerStatus } from '@tabletop/common'
import { startingPositionFile } from '@tabletop/common/testing'
import {
    ACE,
    ALL_CARDS,
    cardOf,
    Definition,
    JACK,
    KING,
    MachineState,
    QUEEN,
    ZarkCityGameStateValidator,
    ZarkCityRuntime,
    ZarkSuit
} from '@tabletop/zark-city'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'scenarios')
const engine = new GameEngine(ZarkCityRuntime)
const NAMES = ['Alice', 'Bob', 'Cleo', 'Dan', 'Eve']
const MASTER_SEED = '8b3e1d2b4a69788796a5b4c3d2e1f003'
const { Stars, Spades, Hearts, Clubs, Diamonds } = ZarkSuit

// A piece id from its colour (0, 1, …), size (1–3) and which of the three.
const piece = (faction, size, index = 0) => faction * 9 + (size - 1) * 3 + index

// A game of `players` set out as given, colour `turn` about to take its option.
function position({ players = 2, territories, pyramids, hands, turn = 0 }) {
    const game = ZarkCityRuntime.initializer.initializeGame(
        {
            id: 'scenario',
            typeId: 'zark-city',
            ownerId: 'owner',
            config: {},
            players: NAMES.slice(0, players).map((name, index) => ({
                id: `player-${index + 1}`,
                name,
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
    const { startedGame, initialState: state } = engine.startGame(game, { masterSeed: MASTER_SEED })
    const used = new Set([...territories.map((t) => t[2]), ...hands.flat()])
    state.board = {
        territories: territories.map(([x, y, cardId]) => ({ x, y, cardId })),
        pyramids: pyramids.map(([id, x, y]) => ({ id, x, y }))
    }
    state.factions.forEach((faction, index) => {
        faction.hand = [...(hands[index] ?? [])]
        faction.handCount = faction.hand.length
        delete faction.bid
        delete faction.starter
        delete faction.hasBid
    })
    state.discard = []
    const deck = ALL_CARDS.filter((id) => !used.has(id))
    state.deck = { items: deck, remaining: deck.length }
    state.toPlace = []
    const faction = state.factions[turn]
    const order = state.turnManager.turnOrder
    const at = order.indexOf(faction.playerId)
    state.turnManager.turnOrder = [...order.slice(at), ...order.slice(0, at)]
    state.turnManager.series = [{ type: 'turn', playerId: faction.playerId, start: 0 }]
    state.turn = { factionId: turn, drawn: true }
    state.machineState = MachineState.ChoosingOption
    state.activePlayerIds = [faction.playerId]
    if (!ZarkCityGameStateValidator.Check(state)) throw Error('A scenario state is invalid')
    return { game: startedGame, state }
}

function write(slug, name, setup) {
    const { game, state } = position(setup)
    const file = startingPositionFile({ slug, name, game, state })
    writeFileSync(join(OUT, file.fileName), file.contents)
}

write('near-a-win', 'Near a win', {
    territories: [
        [0, 0, cardOf(Hearts, 7)],
        [1, 0, cardOf(Clubs, 7)],
        [1, 1, cardOf(Stars, 7)],
        [0, 1, cardOf(Spades, 4)],
        [2, 0, cardOf(Diamonds, 9)],
        [-1, 0, cardOf(Hearts, 5)]
    ],
    pyramids: [
        [piece(0, 1), 0, 0],
        [piece(0, 2), 1, 0],
        [piece(0, 1, 1), 1, 0],
        [piece(1, 2), 2, 0],
        [piece(1, 1), -1, 0]
    ],
    hands: [
        [cardOf(Diamonds, 3), cardOf(Stars, KING), cardOf(Hearts, ACE)],
        [cardOf(Clubs, 2), cardOf(Spades, QUEEN)]
    ]
})

write('crowded-card', 'Crowded card', {
    players: 3,
    territories: [
        [0, 0, cardOf(Spades, 8)],
        [1, 0, cardOf(Spades, 9)],
        [0, 1, cardOf(Diamonds, 2)]
    ],
    pyramids: [
        [piece(0, 1), 0, 0],
        [piece(0, 2), 0, 0],
        [piece(0, 3), 0, 0],
        [piece(1, 1), 0, 0],
        [piece(1, 3), 0, 0],
        [piece(2, 2), 0, 0],
        [piece(2, 1), 1, 0],
        [piece(1, 2), 0, 1]
    ],
    hands: [
        [cardOf(Spades, 10), cardOf(Clubs, JACK), cardOf(Clubs, QUEEN)],
        [cardOf(Hearts, 6)],
        [cardOf(Stars, 4)]
    ]
})

write('court-cards', 'Court cards', {
    territories: [
        [0, 0, cardOf(Hearts, KING)],
        [1, 0, cardOf(Clubs, QUEEN)],
        [2, 0, cardOf(Spades, JACK)],
        [0, 1, cardOf(Stars, QUEEN)],
        [1, 1, cardOf(Diamonds, KING)],
        [2, 1, cardOf(Hearts, JACK)],
        [-1, 0, cardOf(Hearts, 10)],
        [3, 0, cardOf(Clubs, 9)]
    ],
    pyramids: [
        [piece(0, 1), 0, 0],
        [piece(0, 3), 1, 0],
        [piece(1, 2), 1, 0],
        [piece(1, 1), 2, 0],
        [piece(1, 3), 1, 1]
    ],
    hands: [
        [
            cardOf(Stars, KING),
            cardOf(Spades, QUEEN),
            cardOf(Clubs, JACK),
            cardOf(Diamonds, 10),
            cardOf(Hearts, QUEEN)
        ],
        [cardOf(Clubs, 2)]
    ]
})
