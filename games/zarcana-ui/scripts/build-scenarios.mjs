// Writes the harness's scenarios: `node scripts/build-scenarios.mjs` after building
// `@tabletop/zarcana`. Each position is set out by hand on a started game; the README says what
// each one is for.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultGameConfig, GameEngine, PlayerStatus } from '@tabletop/common'
import { startingPositionFile } from '@tabletop/common/testing'
import { Facing, Major, minorCard, Suit } from '@tabletop/card-territory'
import {
    Definition,
    deckCards,
    DOPPELGANGER,
    GATEWAY,
    MachineState,
    newTurn,
    ZarcanaGameStateValidator,
    ZarcanaInfo,
    ZarcanaRuntime
} from '@tabletop/zarcana'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'scenarios')
const engine = new GameEngine(ZarcanaRuntime)
const NAMES = ['Alice', 'Bob', 'Cleo', 'Dan', 'Eve', 'Finn']
const MASTER_SEED = '7a3e1d2b4a69788796a5b4c3d2e1f002'

const { Up, North, East, South, West } = Facing
const C = (rank) => minorCard(Suit.Cups, rank)
const R = (rank) => minorCard(Suit.Rods, rank)
const D = (rank) => minorCard(Suit.Discs, rank)
const S = (rank) => minorCard(Suit.Swords, rank)

// A piece id from its colour (0, 1, …), size (1–3) and which of the five.
const piece = (faction, size, index = 0) => faction * 15 + (size - 1) * 5 + index

// A game of `players` set out as given, colour `turn` choosing its option.
function position({
    players = 2,
    config = {},
    territories,
    pyramids,
    hands,
    discard = [],
    turn = 0,
    reshuffled = false
}) {
    const game = ZarcanaRuntime.initializer.initializeGame(
        {
            id: 'scenario',
            typeId: 'zarcana',
            ownerId: 'owner',
            config: { ...defaultGameConfig(ZarcanaInfo.configurator?.options ?? []), ...config },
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
    const used = new Set([...territories.flatMap((t) => t.slice(2)), ...hands.flat(), ...discard])
    state.board = {
        territories: territories.map(([x, y, ...layers]) => ({ x, y, layers })),
        pyramids: pyramids.map(([id, x, y, facing]) => ({ id, x, y, facing }))
    }
    state.factions.forEach((faction, index) => {
        faction.hand = [...(hands[index] ?? [])]
        faction.handCount = faction.hand.length
        delete faction.bid
        delete faction.hasBid
    })
    state.discard = [...discard]
    const deck = deckCards(config.extraCards === true).filter((id) => !used.has(id))
    state.deck = { items: deck, remaining: deck.length }
    state.bidders = []
    state.mandatoryBids = false
    state.reshuffled = reshuffled
    const faction = state.factions[turn]
    state.turn = newTurn(turn)
    state.turnManager.turnOrder = [
        ...state.turnManager.turnOrder.slice(state.turnManager.turnOrder.indexOf(faction.playerId)),
        ...state.turnManager.turnOrder.slice(
            0,
            state.turnManager.turnOrder.indexOf(faction.playerId)
        )
    ]
    state.turnManager.series = [{ type: 'turn', playerId: faction.playerId, start: 0 }]
    state.machineState = MachineState.ChoosingOption
    state.activePlayerIds = [faction.playerId]
    if (!ZarcanaGameStateValidator.Check(state)) throw Error('A scenario state is invalid')
    return { game: startedGame, state }
}

function write(slug, name, setup) {
    const { game, state } = position(setup)
    const file = startingPositionFile({ slug, name, game, state })
    writeFileSync(join(OUT, file.fileName), file.contents)
}

const square = (cards) =>
    cards.map((cardId, index) => [(index % 3) - 1, Math.floor(index / 3) - 1, cardId])

write('middle-game', 'Middle game', {
    territories: [
        ...square([
            C(4),
            Major.Chariot,
            S(7),
            R(3),
            Major.Moon,
            D(9),
            Major.Lovers,
            C(11),
            Major.Tower
        ]),
        [2, 0, R(8), Major.Sun]
    ],
    pyramids: [
        [piece(0, 1), -1, -1, Up],
        [piece(0, 2), 0, -1, East],
        [piece(0, 3), 0, 0, Up],
        [piece(0, 1, 1), -1, 1, North],
        [piece(1, 2), 1, -1, West],
        [piece(1, 1), 1, 0, Up],
        [piece(1, 3), 1, 1, Up],
        [piece(1, 1, 1), 2, 0, South]
    ],
    hands: [
        [Major.Fool, Major.Emperor, S(12), C(2), Major.Judgement],
        [R(5), D(6), Major.Star]
    ],
    discard: [D(2), S(3), C(7)]
})

write('extra-cards', 'Gateway and Doppelganger', {
    config: { extraCards: true },
    territories: square([
        GATEWAY,
        C(3),
        R(9),
        D(4),
        Major.WheelOfFortune,
        S(5),
        C(6),
        R(2),
        Major.World
    ]),
    pyramids: [
        [piece(0, 1), -1, -1, Up],
        [piece(0, 2), 0, 0, East],
        [piece(0, 1, 1), 1, 1, Up],
        [piece(1, 3), 1, -1, Up],
        [piece(1, 1), 0, 1, Up]
    ],
    hands: [
        [DOPPELGANGER, Major.HighPriestess, R(10)],
        [C(9), S(2)]
    ],
    discard: [Major.Devil]
})

write('call-the-end', 'Ready to call the end', {
    players: 3,
    reshuffled: true,
    territories: square([
        C(10),
        Major.Judgement,
        S(7),
        R(3),
        Major.Hermit,
        D(9),
        Major.Death,
        C(11),
        R(6)
    ]),
    pyramids: [
        [piece(0, 2), -1, -1, Up],
        [piece(0, 1), 0, -1, Up],
        [piece(1, 3), 1, -1, Up],
        [piece(1, 1), 0, 0, West],
        [piece(2, 2), -1, 1, Up],
        [piece(2, 1), 1, 1, North]
    ],
    hands: [[S(13), C(5)], [R(1), D(3)], [Major.Tower]]
})
