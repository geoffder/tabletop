// Writes the positions the dev harness offers under Scenarios, one file each in ../src/scenarios.
// Build the logic package first: node scripts/build-scenarios.mjs
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultGameConfig, GameEngine, PlayerStatus } from '@tabletop/common'
import { startingPositionFile } from '@tabletop/common/testing'
import {
    BOARD_RADIUS,
    Definition,
    EDGE_LINES,
    HydratedMinoaGameState,
    lineAt,
    MinoaInfo,
    MinoaRuntime,
    StickColor
} from '@tabletop/minoa'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'scenarios')
const engine = new GameEngine(MinoaRuntime)
const NAMES = ['Alice', 'Bob', 'Carol', 'Dave']
// A fixed master seed, so rebuilding writes the same files.
const MASTER_SEED = '0123456789abcdef0123456789abcdef'

// A post by its name: rows A (nearest) to I, numbered by diagonal 1–9.
function post(name) {
    const row = name.charCodeAt(0) - 65
    const number = Number(name.slice(1))
    return { q: number - BOARD_RADIUS - 1, r: BOARD_RADIUS - row }
}

// The lines along a path of posts, named in turn: path('E1', 'E2', 'E3').
function path(...names) {
    return names.slice(1).map((name, index) => {
        const line = lineAt(post(names[index]), post(name))
        if (line === undefined) throw Error(`No line joins ${names[index]} and ${name}`)
        return line
    })
}

// The board's six sides, each four edge lines, clockwise from the far left corner.
const FAR = path('I5', 'I6', 'I7', 'I8', 'I9')
const FAR_RIGHT = path('I9', 'H9', 'G9', 'F9', 'E9')
const NEAR_RIGHT = path('E9', 'D8', 'C7', 'B6', 'A5')
const NEAR = path('A5', 'A4', 'A3', 'A2', 'A1')
const NEAR_LEFT = path('A1', 'B1', 'C1', 'D1', 'E1')
const FAR_LEFT = path('E1', 'F2', 'G3', 'H4', 'I5')

/**
 * A game of `count` players with only the given sticks on the board, placed in that order, and
 * the player in seat `toMove` to move. Seats play red, blue, yellow and green in turn.
 */
function position(count, sticks, toMove = 0) {
    const ids = NAMES.slice(0, count).map((_, index) => `player-${index + 1}`)
    const game = MinoaRuntime.initializer.initializeGame(
        {
            id: 'scenario',
            typeId: 'minoa',
            ownerId: 'owner',
            config: defaultGameConfig(MinoaInfo.configurator?.options ?? []),
            players: ids.map((id, index) => ({
                id,
                name: NAMES[index],
                isHuman: true,
                status: PlayerStatus.Joined
            }))
        },
        Definition
    )
    const { startedGame, initialState: state } = engine.startGame(game, {
        masterSeed: MASTER_SEED,
        startingPositions: { playerIds: ids }
    })
    // Placed one by one, so every black stick is one the rules allow where it goes.
    const board = new HydratedMinoaGameState(state).board
    for (const { color, lines } of sticks) {
        for (const line of lines) {
            if (color === StickColor.Black && !board.blackLines().includes(line)) {
                throw Error(`A black stick may not go on line ${line}`)
            }
            board.place(color, line)
        }
    }
    state.board.sticks = board.sticks.map((stick) => ({ ...stick }))
    state.turnManager.series = [{ type: 'turn', playerId: ids[toMove], start: 0 }]
    state.activePlayerIds = [ids[toMove]]
    // Every scenario must be a position play can reach on with a move.
    const hydrated = new HydratedMinoaGameState(state)
    if (!hydrated.hasMove(ids[toMove])) throw Error('The player to move has a move')
    if (hydrated.board.allAssigned()) throw Error('The game is still going')
    return { game: startedGame, state }
}

function write(slug, name, scenario) {
    const file = startingPositionFile({ slug, name, ...scenario })
    writeFileSync(join(OUT, file.fileName), file.contents)
}

// The rules' third figure: black sticks most of the way round D5, so the line that would close
// the ring are marked in red and take no stick. A stick on A1–B2 closes off the triangle in the
// near corner beside A2–B2, which has an edge line, and is allowed.
write(
    'closing-off',
    'Closing off',
    position(2, [
        {
            color: StickColor.Black,
            lines: [...path('C4', 'D4', 'E5', 'E6', 'D6', 'C5'), ...path('A2', 'B2')]
        },
        { color: StickColor.Red, lines: [FAR[1], NEAR_RIGHT[2]] },
        { color: StickColor.Blue, lines: [FAR_LEFT[0], NEAR[1]] }
    ])
)

// Alice (red) has one coloured stick left and Bob all twelve: her last one on the edge fills
// every free edge line with Bob's, and the game goes on. A black stick instead leaves the edge
// as it is.
write(
    'filling-the-edge',
    'Filling the edge',
    position(2, [
        {
            color: StickColor.Black,
            lines: [...path('E1', 'E2', 'E3', 'E4', 'E5')]
        },
        { color: StickColor.Red, lines: [...FAR_LEFT, ...FAR, ...FAR_RIGHT.slice(0, 3)] }
    ])
)

// One region left undecided, its edge red above the wall and blue below a gap in it: the black
// stick on D4–E4 closes the wall and ends the game, Alice winning 55 to 41. Any other black
// stick leaves the game going.
write(
    'last-region',
    'Last region',
    position(2, [
        {
            color: StickColor.Black,
            lines: [...path('E1', 'E2', 'E3', 'E4'), ...path('D4', 'D5', 'D6', 'D7', 'E8', 'E9')]
        },
        { color: StickColor.Red, lines: [...FAR_LEFT, ...FAR, ...FAR_RIGHT] },
        { color: StickColor.Blue, lines: [...NEAR_RIGHT, ...NEAR, ...NEAR_LEFT] }
    ])
)

// Four players, partners facing each other. Every region is decided but the far right one,
// whose edge waits for yellow's last stick: Carol (yellow) places it on F9–E9 and red and
// yellow win together. Placed elsewhere, nothing yet ends.
write(
    'partners',
    'Partners',
    position(
        4,
        [
            {
                color: StickColor.Black,
                lines: [
                    ...path('E1', 'E2', 'E3', 'E4', 'E5', 'D5', 'D6', 'D7', 'E8', 'E9'),
                    ...path('I7', 'H6', 'G5', 'F5', 'E5'),
                    ...path('A3', 'B3', 'C4', 'D5')
                ]
            },
            { color: StickColor.Red, lines: [...FAR_LEFT, ...FAR.slice(0, 2)] },
            { color: StickColor.Blue, lines: [...NEAR_LEFT, ...NEAR.slice(2)] },
            { color: StickColor.Yellow, lines: [...FAR.slice(2), ...FAR_RIGHT.slice(0, 3)] },
            { color: StickColor.Green, lines: [...NEAR_RIGHT, ...NEAR.slice(0, 2)] }
        ],
        2
    )
)

// Three players and every edge line filled. Walls along row E and out from E5 to the far right
// and near left corners make four regions: red's, blue's and yellow's, and the near right one,
// sealed by blue and yellow gates, which stays dry and scores for no one. Black sticks from A5 to
// E5 would split it into a blue region and a yellow one.
write(
    'shared-region',
    'Shared region',
    position(3, [
        {
            color: StickColor.Black,
            lines: [
                ...path('E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9'),
                ...path('E5', 'F6', 'G7', 'H8', 'I9'),
                ...path('E5', 'D4', 'C3', 'B2', 'A1')
            ]
        },
        { color: StickColor.Red, lines: [...FAR_LEFT, ...FAR] },
        { color: StickColor.Blue, lines: [...NEAR_LEFT, ...NEAR] },
        { color: StickColor.Yellow, lines: [...FAR_RIGHT, ...NEAR_RIGHT] }
    ])
)

// Three players. Carol (yellow) has placed all her sticks and Alice and Bob two each still to
// place. Bob has one inner line left that takes a black stick; once he places it, Carol has no
// stick she can place and the game ends.
function noMoveBoard() {
    const colored = [
        { color: StickColor.Yellow, lines: EDGE_LINES.slice(0, 8) },
        { color: StickColor.Red, lines: EDGE_LINES.slice(8, 14) },
        { color: StickColor.Blue, lines: EDGE_LINES.slice(14, 20) }
    ]
    const { state } = position(3, colored, 1)
    const board = new HydratedMinoaGameState(state).board
    const black = []
    while (board.hasBlackLine()) {
        const [next] = board.blackLines()
        black.push(next)
        board.place(StickColor.Black, next)
    }
    return [...colored, { color: StickColor.Black, lines: black.slice(0, -1) }]
}
write('no-move-left', 'No move left', position(3, noMoveBoard(), 1))
