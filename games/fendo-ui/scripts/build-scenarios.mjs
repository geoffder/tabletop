// Writes the positions the dev harness offers under Scenarios, one file each in ../src/scenarios.
// Build the logic package first: node scripts/build-scenarios.mjs
import { readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ActionSource, defaultGameConfig, GameEngine, PlayerStatus } from '@tabletop/common'
import { startingPositionFile } from '@tabletop/common/testing'
import {
    ActionType,
    Definition,
    FendoInfo,
    FendoRuntime,
    geometryOf,
    HydratedFendoGameState,
    MachineState,
    SIDES
} from '@tabletop/fendo'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'scenarios')
const engine = new GameEngine(FendoRuntime)
const ALICE = 'player-1'
const BOB = 'player-2'
const MASTER_SEED = '0123456789abcdef0123456789abcdef'

// Alice plays White and Bob Orange.
function newGame(config = {}) {
    const game = FendoRuntime.initializer.initializeGame(
        {
            id: 'scenario',
            typeId: 'fendo',
            ownerId: 'owner',
            config: { ...defaultGameConfig(FendoInfo.configurator?.options ?? []), ...config },
            players: [ALICE, BOB].map((id, index) => ({
                id,
                name: index === 0 ? 'Alice' : 'Bob',
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
    return engine.startGame(game, {
        masterSeed: MASTER_SEED,
        startingPositions: { playerIds: [ALICE, BOB] }
    })
}

let counter = 0
function play(game, state, fields) {
    counter += 1
    const action = {
        id: `s${counter}`,
        gameId: game.id,
        source: ActionSource.User,
        playerId: state.activePlayerIds[0],
        ...fields
    }
    return engine.executeCanonicalAction({ game, state, action }).updatedState
}

// Every groove between the squares named and the rest of the board.
function wallsAround(geometry, names) {
    const inside = new Set(names.map((name) => geometry.parseSquare(name)))
    const walls = new Set()
    for (const square of inside) {
        for (const side of SIDES) {
            const edge = geometry.edgeOn(square, side)
            if (edge !== undefined && !inside.has(geometry.neighborAcross(square, edge))) {
                walls.add(geometry.edgeName(edge))
            }
        }
    }
    return [...walls]
}

// A position set down by hand: White's pawns on `white`, Orange's on `orange`, fences in
// `fences` (named "D4-D5"), `toMove` to play.
function position({ white, orange, fences, toMove = ALICE, config = {} }) {
    const { startedGame, initialState: state } = newGame(config)
    const geometry = geometryOf(state.board.size)
    state.board.pawns = [
        ...white.map((name, index) => ({ id: index, square: geometry.parseSquare(name) })),
        ...orange.map((name, index) => ({ id: 7 + index, square: geometry.parseSquare(name) }))
    ]
    state.board.fences = fences.map((name, id) => ({ id, edge: geometry.parseEdge(name) }))
    state.activePlayerIds = [toMove]
    state.turnManager.series = [{ ...state.turnManager.series[0], playerId: toMove }]
    new HydratedFendoGameState(state)
    return { game: startedGame, state }
}

function write(slug, name, scenario) {
    const file = startingPositionFile({ slug, name, ...scenario })
    writeFileSync(join(OUT, file.fileName), file.contents)
}

for (const old of readdirSync(OUT).filter((file) => file.endsWith('.json'))) {
    rmSync(join(OUT, old))
}

const seven = geometryOf(7)

// Seeded random turns from the start, for judging a busy board: fences, closed areas, pawns in
// and out of play.
{
    const { startedGame: game, initialState } = newGame()
    let state = initialState
    let seed = 41
    const choose = (options) => {
        seed = (seed * 1103515245 + 12345) % 2147483648
        return options[seed % options.length]
    }
    for (let turns = 0; turns < 54 && state.machineState !== MachineState.EndOfGame; turns++) {
        const hydrated = new HydratedFendoGameState(state)
        const playerId = state.activePlayerIds[0]
        const builders = hydrated.builders(playerId)
        const placements = hydrated.placements(playerId)
        if (placements.length > 0 && (builders.length === 0 || choose([0, 1, 2]) === 0)) {
            state = play(game, state, { type: ActionType.PlacePawn, to: choose(placements) })
            continue
        }
        const pawnId = choose(builders)
        const targets = hydrated.board.moveTargets(pawnId)
        if (targets.length > 0 && choose([0, 1, 2]) > 0) {
            state = play(game, state, { type: ActionType.MovePawn, pawnId, to: choose(targets) })
        }
        const moved = new HydratedFendoGameState(state)
        const fences = moved.board.legalFences(moved.board.pawn(pawnId).square)
        state = play(game, state, { type: ActionType.BuildFence, pawnId, edge: choose(fences) })
    }
    write('midgame', 'Midgame', { game, state })
}

// White's pawn on B2 stands in a corner walled off but for the groove B2-C2: fencing it closes
// the four squares A1-B2 for White. A2-B2 and B1-B2 would each close off an empty part of the
// corner, so only B2-C2 is offered beside B2.
write(
    'closing-off',
    'Closing off',
    position({
        white: ['B2', 'D4'],
        orange: ['F6', 'D7'],
        fences: ['A2-A3', 'B2-B3', 'B1-C1', 'A1-B1']
    })
)

// D4 joins the A–C columns, the E–G columns and the empty D file above and below it. White's
// pawn on A4 can reach D4 but may not stop there: no fence beside it would be legal.
write(
    'no-fence-no-stop',
    'No fence no stop',
    position({
        white: ['A4', 'A1', 'A7'],
        orange: ['G1', 'G7'],
        fences: [1, 2, 3, 5, 6, 7].flatMap((row) => [`C${row}-D${row}`, `D${row}-E${row}`])
    })
)

// The last open area: White on D4, Orange on G7 and F2, the board parted along the D/E line but
// for D4-E4, Orange's pawns walled apart but for F4-F5. Fencing D4-E4 closes the A–D half (28
// squares) for White, and Orange still has two pawns in play. Orange then fences F4-F5 to end
// the game, White 28 to Orange's 21. A fence elsewhere plays on.
write(
    'last-fence',
    'Last fence',
    position({
        white: ['D4'],
        orange: ['G7', 'F2'],
        fences: [...[1, 2, 3, 5, 6, 7].map((row) => `D${row}-E${row}`), 'E4-E5', 'G4-G5']
    })
)

// On 9×9: White's pawn on E5, the E/F line fenced but for E5-F5. Fencing it gives White the A–E
// half, 45 squares, a majority of the 81, and White wins at once. Any other fence plays on.
write(
    'majority',
    'Majority',
    position({
        white: ['E5'],
        orange: ['I9', 'G3'],
        fences: [1, 2, 3, 4, 6, 7, 8, 9].map((row) => `E${row}-F${row}`),
        config: { size: '9' }
    })
)

// Orange's only pawns in play are closed in round A7 and G7, so Orange cannot act: after each of
// White's turns the banner says Orange passes, and White moves again.
write(
    'passing',
    'Passing',
    position({
        white: ['D1', 'D4'],
        orange: ['A7', 'G7'],
        fences: [...wallsAround(seven, ['A7', 'A6', 'B7']), ...wallsAround(seven, ['G7', 'G6'])],
        config: { orangePawns: '5' }
    })
)

console.log('Scenarios written')
