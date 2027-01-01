// Writes the harness's scenarios: `node scripts/build-scenarios.mjs` after building
// `@tabletop/gnostica`. Each position is set out by hand on a started game; the README says what
// each one is for.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultGameConfig, GameEngine, PlayerStatus } from '@tabletop/common'
import { startingPositionFile } from '@tabletop/common/testing'
import {
    Definition,
    Facing,
    GnosticaGameStateValidator,
    GnosticaInfo,
    GnosticaRuntime,
    HydratedGnosticaGameState,
    Major,
    MachineState,
    minorCard,
    newTurn,
    positionKey,
    Suit
} from '@tabletop/gnostica'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'scenarios')
const engine = new GameEngine(GnosticaRuntime)
const NAMES = ['Alice', 'Bob', 'Cleo', 'Dan', 'Eve', 'Finn']
const MASTER_SEED = '5c3e1d2b4a69788796a5b4c3d2e1f001'

const { Up, North, East, South, West } = Facing
const C = (rank) => minorCard(Suit.Cups, rank)
const R = (rank) => minorCard(Suit.Rods, rank)
const D = (rank) => minorCard(Suit.Coins, rank)
const S = (rank) => minorCard(Suit.Swords, rank)

// A piece id from its colour (0, 1, …), size (1–3) and which of the five.
const piece = (faction, size, index = 0) => faction * 15 + (size - 1) * 5 + index

// A game of `players` set out as given, colour `turn` choosing its option; or, `bidding`, every
// colour about to bid for turn order.
function position({
    players = 2,
    config = {},
    territories,
    pyramids,
    hands,
    discard = [],
    turn = 0,
    bidding = false
}) {
    const game = GnosticaRuntime.initializer.initializeGame(
        {
            id: 'scenario',
            typeId: 'gnostica',
            ownerId: 'owner',
            config: { ...defaultGameConfig(GnosticaInfo.configurator?.options ?? []), ...config },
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
    const used = new Set([...territories.map((t) => t.cardId), ...hands.flat(), ...discard])
    state.board = {
        territories: territories.map(([x, y, cardId]) => ({ x, y, cardId })),
        pyramids: pyramids.map(([id, x, y, facing]) => ({ id, x, y, facing }))
    }
    for (const t of state.board.territories) used.add(t.cardId)
    state.factions.forEach((faction, index) => {
        faction.hand = [...(hands[index] ?? [])]
        faction.handCount = faction.hand.length
        delete faction.bid
        delete faction.hasBid
    })
    state.discard = [...discard]
    const deck = Array.from({ length: 78 }, (_, id) => id).filter((id) => !used.has(id))
    state.deck = { items: deck, remaining: deck.length }
    state.bidPool = []
    if (bidding) return checked(startedGame, state)
    state.turn = newTurn(turn)
    const playerId = state.factions[turn].playerId
    state.turnManager.series = [{ type: 'turn', playerId, start: 0 }]
    state.machineState = config.starWheel ? MachineState.MovingZodiac : MachineState.ChoosingOption
    state.activePlayerIds = [playerId]
    return checked(startedGame, state)
}

function checked(game, state) {
    if (!GnosticaGameStateValidator.Check(state)) {
        throw Error(JSON.stringify([...GnosticaGameStateValidator.Errors(state)].slice(0, 3)))
    }
    return { game, state }
}

function write(slug, name, scenario) {
    const file = startingPositionFile({ slug, name, ...scenario })
    writeFileSync(join(OUT, file.fileName), file.contents)
}

const grid = (cards) =>
    cards.map((cardId, index) => [(index % 3) - 1, Math.floor(index / 3) - 1, cardId])

const middleBoard = {
    territories: [
        ...grid([R(3), Major.Lovers, S(7), C(13), D(5), Major.Death, Major.Sun, S(10), R(13)]),
        [2, 0, C(4)],
        [-2, -1, D(9)]
    ],
    pyramids: [
        [piece(0, 3), 0, 0, East],
        [piece(0, 1), 0, 0, Up],
        [piece(1, 2), 0, 0, West],
        [piece(0, 2), -1, -1, South],
        [piece(1, 1), 1, 1, North],
        [piece(1, 3), 1, 0, Up],
        [piece(0, 1, 1), 2, 0, West],
        [piece(1, 1, 1), -1, 1, East],
        [piece(1, 2, 1), -2, -1, Up],
        [piece(0, 3, 1), 0, -1, North]
    ],
    discard: [C(9), R(11)]
}
const bobsHand = [C(7), R(2), Major.Magician, S(3), D(11)]

write(
    'middle-game',
    'Middle game',
    position({
        ...middleBoard,
        hands: [[Major.Chariot, C(2), R(5), S(12), Major.Star, D(14)], bobsHand]
    })
)

// The middle game with Alice's hand in another order: the King of Coins, played to grow the
// Queen of Cups, offers the Chariot and the Star, which lie beside or under it in the hand.
for (const [slug, name, hand] of [
    [
        'played-card-right',
        'Played card on the right',
        [C(2), R(5), S(12), Major.Chariot, Major.Star, D(14)]
    ],
    [
        'played-card-middle',
        'Played card in the middle',
        [C(2), R(5), Major.Chariot, D(14), Major.Star, S(12)]
    ],
    [
        'played-card-left',
        'Played card on the left',
        [D(14), Major.Star, Major.Chariot, C(2), R(5), S(12)]
    ]
]) {
    write(slug, name, position({ ...middleBoard, hands: [hand, bobsHand] }))
}

write(
    'two-colours',
    'Two colours each',
    position({
        config: { sides: 'TwoColours' },
        territories: grid([
            C(3),
            Major.Temperance,
            R(8),
            S(14),
            D(2),
            Major.Empress,
            R(4),
            C(12),
            S(5)
        ]),
        pyramids: [
            [piece(0, 2), -1, -1, East],
            [piece(1, 2), 1, -1, West],
            [piece(2, 1), -1, 1, North],
            [piece(3, 3), 1, 1, Up],
            [piece(0, 1), 0, 0, South],
            [piece(3, 1), 0, 0, North]
        ],
        hands: [
            [Major.Hierophant, C(6), R(9)],
            [S(2), D(7), Major.Moon],
            [Major.Fool, C(10), D(4)],
            [R(14), S(9), C(11)]
        ]
    })
)

write(
    'teams-of-three',
    'Teams of three',
    position({
        players: 6,
        config: { sides: 'Teams' },
        territories: [
            ...grid([C(5), R(6), S(13), D(10), Major.World, C(14), R(1), S(8), D(12)]),
            [0, 2, Major.Hermit],
            [2, 0, Major.Justice]
        ],
        pyramids: [0, 1, 2, 3, 4, 5].flatMap((faction) => [
            [
                piece(faction, 1 + (faction % 3)),
                (faction % 3) - 1,
                faction < 3 ? -1 : 1,
                [North, East, South, West, Up][faction % 5]
            ],
            [
                piece(faction, 1, 1),
                faction - 2 > 1 ? 1 : faction - 2,
                0,
                [Up, West, East, South, North, Up][faction]
            ]
        ]),
        hands: [[C(2)], [R(2)], [S(2)], [D(2)], [C(4)], [R(4)]]
    })
)

write(
    'star-wheel',
    'Star Wheel',
    position({
        players: 3,
        config: { starWheel: true },
        territories: grid([
            C(9),
            R(7),
            Major.Strength,
            S(4),
            D(13),
            C(6),
            R(12),
            Major.Tower,
            D(3)
        ]),
        pyramids: [
            [piece(0, 2), 0, 0, North],
            [piece(1, 2), -1, 1, East],
            [piece(2, 2), 1, -1, West]
        ],
        hands: [
            [R(10), C(5), S(11)],
            [D(6), Major.Chariot],
            [C(8), S(6)]
        ]
    })
)

write(
    'major-arcana',
    'A hand of major arcana',
    position({
        territories: [
            ...grid([
                C(3),
                Major.Death,
                R(5),
                Major.Devil,
                D(8),
                S(3),
                Major.Judgement,
                C(13),
                R(2)
            ]),
            [2, -1, D(12)]
        ],
        pyramids: [
            [piece(0, 3), 0, 0, North],
            [piece(0, 1), -1, 0, East],
            [piece(0, 2), 1, 1, Up],
            [piece(1, 2), 0, -1, South],
            [piece(1, 1), 1, 0, West],
            [piece(1, 3), -1, 1, Up]
        ],
        hands: [
            [Major.Fool, Major.Hermit, Major.Sun, Major.Chariot, Major.World, Major.Justice],
            [C(4), R(3)]
        ],
        discard: [S(13), D(11), Major.Star]
    })
)

write(
    'more-major-arcana',
    'More major arcana',
    position({
        territories: grid([C(7), S(5), R(8), D(9), C(2), Major.Temperance, R(6), D(5), S(10)]),
        pyramids: [
            [piece(0, 3), 0, 0, North],
            [piece(0, 2), -1, -1, East],
            [piece(0, 1), 1, 1, West],
            [piece(1, 2), 0, -1, South],
            [piece(1, 1), 0, 1, Up],
            [piece(1, 3), 1, 0, West]
        ],
        hands: [
            [Major.Hierophant, Major.Devil, Major.Empress, Major.Judgement, Major.HangedMan],
            [C(12), S(14), D(1)]
        ],
        discard: [C(1), R(10), S(2), D(3), C(5), R(11), S(4), D(10), C(9), R(1), S(12), D(14)]
    })
)

write(
    'shortcuts',
    'Shortcuts',
    position({
        territories: [
            [-1, 0, C(3)],
            [0, 0, R(4)],
            [1, 0, S(6)],
            [-1, 4, D(2)],
            [0, 4, R(5)],
            [1, 4, C(8)]
        ],
        pyramids: [
            [piece(0, 2), 0, 0, South],
            [piece(0, 1), 1, 3, South],
            [piece(1, 2), 1, 4, West],
            [piece(1, 1, 0), -1, 1, Up],
            [piece(1, 1, 1), 1, 1, Up],
            [piece(1, 1, 2), -1, 3, Up],
            [piece(1, 1, 3), -1, 5, Up],
            [piece(1, 1, 4), 0, 5, Up]
        ],
        hands: [[Major.Chariot, Major.Death], [C(9)]]
    })
)

// The middle game under a challenge: Bob's called (Alice to play, before his last turn), and
// Alice's own on its last turn (Alice to play it).
for (const [slug, name, challenge] of [
    ['challenge-called', 'Challenge called', { factionId: 1, lastTurn: false }],
    ['challenge-last-turn', 'Challenge: last turn', { factionId: 0, lastTurn: true }]
]) {
    const scenario = position({
        ...middleBoard,
        hands: [[Major.Chariot, C(2), R(5), S(12), Major.Star, D(14)], bobsHand]
    })
    scenario.state.challenge = challenge
    write(slug, name, scenario)
}

// The card whose pyramids move most when one grows: on the Sun lying across, Alice's medium
// standing between her small pointing away and Bob's large pointing towards the viewer. Growing
// the medium with the King of Coins re-lays the card.
write(
    'refit-worst-case',
    'Refit worst case',
    position({
        territories: grid([C(3), R(8), S(14), D(2), Major.Sun, R(4), C(12), S(5), D(9)]),
        pyramids: [
            [piece(0, 1), 0, 0, North],
            [piece(0, 2), 0, 0, Up],
            [piece(1, 3), 0, 0, South],
            [piece(1, 1), 1, 1, West]
        ],
        hands: [
            [D(14), C(2), R(5)],
            [C(7), R(2)]
        ]
    })
)

// Endings, each a turn or a bid from the game's end.

// Alice's challenge on its last turn with three majors held, 9 of 9: ending the turn wins it.
{
    const scenario = position({
        territories: grid([
            Major.Sun,
            R(4),
            Major.Moon,
            C(6),
            Major.Star,
            S(9),
            D(3),
            Major.Tower,
            C(11)
        ]),
        pyramids: [
            [piece(0, 3), -1, -1, Up],
            [piece(0, 2), 1, -1, East],
            [piece(0, 1), 0, 0, North],
            [piece(1, 3), 0, 1, West],
            [piece(1, 2), 1, 1, Up]
        ],
        hands: [
            [C(2), R(5), S(12)],
            [C(7), R(2), D(11)]
        ]
    })
    scenario.state.challenge = { factionId: 0, lastTurn: true }
    write('challenge-won', 'Challenge won', scenario)
}

// The same in teams of three, red (Finn) challenging: the win is red's team's, Cleo's and Bob's
// with Finn's.
{
    const scenario = position({
        players: 6,
        config: { sides: 'Teams' },
        territories: [
            ...grid([
                Major.Sun,
                R(4),
                Major.Moon,
                C(6),
                Major.Star,
                S(9),
                D(3),
                Major.Tower,
                C(11)
            ]),
            [2, 0, Major.Hermit]
        ],
        pyramids: [
            [piece(0, 3), -1, -1, Up],
            [piece(0, 2), 1, -1, East],
            [piece(0, 1), 0, 0, North],
            [piece(1, 2), 0, -1, South],
            [piece(2, 2), -1, 0, West],
            [piece(3, 2), 1, 0, Up],
            [piece(4, 2), -1, 1, North],
            [piece(5, 2), 0, 1, East],
            [piece(1, 1), 2, 0, West]
        ],
        hands: [[C(2), R(5)], [R(2)], [S(2)], [D(2)], [C(4)], [R(6)]]
    })
    scenario.state.challenge = { factionId: 0, lastTurn: true }
    write('team-challenge-won', 'Team challenge won', scenario)
}

// Draw on the third time, the position Alice's turn leaves (Bob to move) seen twice already.
{
    const scenario = position({
        config: { repetition: 'Draw' },
        territories: grid([C(3), R(8), S(14), D(2), Major.Empress, R(4), C(12), S(5), D(9)]),
        pyramids: [
            [piece(0, 2), -1, -1, East],
            [piece(0, 1), 0, 0, Up],
            [piece(1, 2), 1, 1, West],
            [piece(1, 1), 1, -1, South]
        ],
        hands: [
            [C(2), R(5), S(12)],
            [C(7), R(2), D(11)]
        ]
    })
    const key = positionKey(new HydratedGnosticaGameState(scenario.state), 1)
    scenario.state.positions = [key, key]
    write('repetition-draw', 'Repetition draw', scenario)
}

// One territory left, a King, which a sword may shrink or destroy.
write(
    'last-territory',
    'Last territory',
    position({
        territories: [[0, 0, C(14)]],
        pyramids: [
            [piece(0, 2), 0, 0, Up],
            [piece(1, 1), 1, 0, West]
        ],
        hands: [
            [S(3), C(4)],
            [C(7), R(2)]
        ]
    })
)

// The bidding with one card in each hand, two Kings, so the bids must tie with the hands empty.
write(
    'bids-run-out',
    'Bids run out',
    position({
        bidding: true,
        territories: grid([C(3), R(8), S(14), D(2), Major.Empress, R(4), C(12), S(5), D(9)]),
        pyramids: [],
        hands: [[C(14)], [R(14)]]
    })
)

// A large pyramid alone on each of twenty territories, every colour's five, pointing every way
// in turn, on majors, royalty and spot cards of every suit: how lone pyramids sit on the faces.
{
    const cards = [
        Major.WheelOfFortune,
        C(14),
        R(3),
        Major.Sun,
        D(5),
        S(7),
        Major.Star,
        R(13),
        C(1),
        Major.World,
        D(2),
        S(12),
        Major.Moon,
        C(10),
        R(9),
        D(11),
        Major.Tower,
        S(4),
        Major.Lovers,
        Major.Hermit
    ]
    const ways = [Up, North, East, South, West]
    write(
        'lone-larges',
        'Lone larges',
        position({
            players: 4,
            territories: cards.map((cardId, index) => [
                (index % 5) - 2,
                Math.floor(index / 5) - 2,
                cardId
            ]),
            pyramids: cards.map((_, index) => {
                const faction = index % 4
                const which = Math.floor(index / 4)
                return [
                    piece(faction, 3, which),
                    (index % 5) - 2,
                    Math.floor(index / 5) - 2,
                    ways[(index + which) % 5]
                ]
            }),
            hands: [[C(3), R(5)], [D(7)], [S(9)], [C(6)]]
        })
    )
}

// Three large pyramids on each of six majors, standing and lying across, facing alike and mixed,
// and a large one alone on the Moon and the Wheel of Fortune lying across, their names at their
// right ends: how large pyramids fit round the coins at the larger coin sizes.
{
    const triples = [
        [Major.Magician, [Up, Up, Up]],
        [Major.Hierophant, [Up, Up, Up]],
        [Major.Chariot, [Up, East, West]],
        [Major.Justice, [North, South, Up]],
        [Major.Moon, [Up]],
        [Major.Temperance, [East, East, North]],
        [Major.WheelOfFortune, [Up]],
        [Major.HighPriestess, [West, Up, South]]
    ]
    let k = 0
    const pyramids = triples.flatMap(([, facings], index) =>
        facings.map((facing) => {
            const id = piece(k % 4, 3, Math.floor(k / 4))
            k++
            return [id, (index % 4) - 2, Math.floor(index / 4) - 1, facing]
        })
    )
    write(
        'three-larges',
        'Three larges',
        position({
            players: 4,
            territories: triples.map(([cardId], index) => [
                (index % 4) - 2,
                Math.floor(index / 4) - 1,
                cardId
            ]),
            pyramids,
            hands: [[C(3), R(5)], [D(7)], [S(9)], [C(6)]]
        })
    )
}

// Three pyramids on each of sixteen territories, mostly majors and royalty, whose columns of
// coins are the longest: how the coins and the pyramids crowd each other, the coins enlarged.
{
    const cards = [
        Major.Magician,
        C(13),
        Major.Chariot,
        R(14),
        S(12),
        Major.Justice,
        D(13),
        Major.Temperance,
        Major.HighPriestess,
        R(11),
        Major.Hierophant,
        C(5),
        D(12),
        Major.Strength,
        S(3),
        Major.Empress
    ]
    const patterns = [
        [3, 2, 1],
        [2, 2, 1],
        [3, 1, 1],
        [3, 3, 2]
    ]
    const ways = [Up, North, East, South, West]
    const taken = { 1: 0, 2: 0, 3: 0 }
    let turned = 0
    const pyramids = cards.flatMap((_, index) => {
        const x = (index % 4) - 2
        const y = Math.floor(index / 4) - 2
        return patterns[index % 4].map((size) => {
            const k = taken[size]++
            return [piece(k % 4, size, Math.floor(k / 4)), x, y, ways[turned++ % 5]]
        })
    })
    write(
        'crowded-cards',
        'Crowded cards',
        position({
            players: 4,
            territories: cards.map((cardId, index) => [
                (index % 4) - 2,
                Math.floor(index / 4) - 2,
                cardId
            ]),
            pyramids,
            hands: [[Major.Star, C(3), R(5)], [D(7)], [S(9)], [C(6)]]
        })
    )
}

// One for each suit's power and each major arcana, its card in the middle of the board to
// activate. Alice's medium pyramid stands on it, turned as the power asks, with Bob's small one
// east of it, his large one north, his medium one west and her own small one on the south-east
// corner. The space south has nobody on it. `south` is another card there, or none, for a power
// that lays one; `crowded` puts three of Bob's pyramids to the east, for a power that passes the
// limit.
const POWERS = [
    ['suit-cups', C(3), East],
    ['suit-rods', R(4), South],
    ['suit-coins', D(3), South],
    ['suit-swords', S(3), East],
    ['major-00-fool', Major.Fool, East],
    ['major-01-magician', Major.Magician, East],
    ['major-02-high-priestess', Major.HighPriestess, Up],
    ['major-03-empress', Major.Empress, South, { crowded: true }],
    ['major-04-emperor', Major.Emperor, South, { crowded: true }],
    ['major-05-hierophant', Major.Hierophant, North],
    ['major-06-lovers', Major.Lovers, South],
    ['major-07-chariot', Major.Chariot, South],
    ['major-08-strength', Major.Strength, South],
    ['major-09-hermit', Major.Hermit, North],
    ['major-10-wheel-of-fortune', Major.WheelOfFortune, South, { south: undefined }],
    ['major-11-justice', Major.Justice, East],
    ['major-12-hanged-man', Major.HangedMan, East],
    ['major-13-death', Major.Death, North],
    ['major-14-temperance', Major.Temperance, South, { south: undefined }],
    ['major-15-devil', Major.Devil, East],
    ['major-16-tower', Major.Tower, East, { south: C(12) }],
    ['major-17-star', Major.Star, East],
    ['major-18-moon', Major.Moon, East, { crowded: true }],
    ['major-19-sun', Major.Sun, South],
    ['major-20-judgement', Major.Judgement, Up],
    ['major-21-world', Major.World, North]
]

for (const [slug, cardId, facing, { crowded = false, ...board } = {}] of POWERS) {
    const south = 'south' in board ? board.south : C(6)
    // A second major for the World to copy.
    const corner = cardId === Major.World ? Major.Hierophant : C(8)
    write(
        slug,
        slug,
        position({
            territories: grid([corner, S(8), D(8), R(7), cardId, C(7), D(7), south, R(6)]).filter(
                ([, , id]) => id !== undefined
            ),
            pyramids: [
                [piece(0, 2), 0, 0, facing],
                [piece(0, 1), 1, 1, Up],
                [piece(1, 1), 1, 0, Up],
                [piece(1, 3), 0, -1, South],
                [piece(1, 2), -1, 0, Up],
                ...(crowded
                    ? [
                          [piece(1, 1, 1), 1, 0, East],
                          [piece(1, 2, 1), 1, 0, North]
                      ]
                    : [])
            ],
            hands: [
                [C(5), D(12), R(12)],
                [S(5), R(5), S(4)]
            ],
            discard: [R(2), S(2), S(11), D(2)]
        })
    )
}
