// Writes the positions the dev harness offers under Scenarios, one file each in ../src/scenarios.
// Each is found by seeded random play from the opening, so it is a position real play reaches.
// Build the logic package first: node scripts/build-scenarios.mjs
import { readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ActionSource, Color, defaultGameConfig, GameEngine, PlayerStatus } from '@tabletop/common'
import { startingPositionFile } from '@tabletop/common/testing'
import {
    ActionType,
    AlienCityInfo,
    capsOf,
    capSide,
    HydratedAlienCityBoard,
    parseLot,
    supply,
    Guild,
    structure,
    AlienCityRuntime,
    Definition,
    HydratedAlienCityGameState,
    lotName,
    lotsOfTile,
    MachineState,
    StructureKind,
    TILE_COUNT,
    tileOf
} from '@tabletop/alien-city'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'scenarios')
const engine = new GameEngine(AlienCityRuntime)
const ALICE = 'player-1'
const BOB = 'player-2'
const MASTER_SEED = '0123456789abcdef0123456789abcdef'

// Alice sits first and builds Black's first structure; Bob plays White.
function newGame() {
    const game = AlienCityRuntime.initializer.initializeGame(
        {
            id: 'scenario',
            typeId: 'alien-city',
            ownerId: 'owner',
            config: {
                ...defaultGameConfig(AlienCityInfo.configurator?.options ?? []),
                blackPlayer: 'Creator'
            },
            players: [ALICE, BOB].map((id, index) => ({
                id,
                name: index === 0 ? 'Alice' : 'Bob',
                userId: index === 0 ? 'owner' : 'other',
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
function play(game, state, action) {
    counter += 1
    return engine.executeCanonicalAction({
        game,
        state,
        action: { id: `s${counter}`, gameId: game.id, source: ActionSource.User, ...action }
    }).updatedState
}

function legalActions(state) {
    const hydrated = new HydratedAlienCityGameState(state)
    const [playerId] = state.activePlayerIds
    if (state.machineState === MachineState.Capping) {
        return [
            ...hydrated.board
                .uncappedTowers()
                .map((towerId) => ({ type: ActionType.CapTower, playerId, towerId })),
            { type: ActionType.SkipCap, playerId }
        ]
    }
    const kinds = new Map(
        hydrated.unbuilt(playerId).map(({ kind, guild }) => [`${kind} ${guild}`, { kind, guild }])
    )
    return [...kinds.values()].flatMap(({ kind, guild }) =>
        hydrated.board
            .legalLots(kind, guild)
            .map((lot) => ({ type: ActionType.Build, playerId, kind, guild, lot }))
    )
}

// Every state of a seeded random game, from the opening to its end. Caps are taken a third of
// the time they are offered, so a game ends with caps on the board.
function playout(seed) {
    const { startedGame: game, initialState } = newGame()
    let value = seed
    const random = () => {
        value = (value * 1103515245 + 12345) % 2147483648
        return value / 2147483648
    }
    const states = [initialState]
    let state = initialState
    while (state.machineState !== MachineState.EndOfGame) {
        const actions = legalActions(state)
        const caps = actions.filter((action) => action.type === ActionType.CapTower)
        const action =
            state.machineState === MachineState.Capping
                ? random() < 0.34 && caps.length > 0
                    ? caps[Math.floor(random() * caps.length)]
                    : actions.at(-1)
                : actions[Math.floor(random() * actions.length)]
        state = play(game, state, action)
        states.push(state)
    }
    return { game, states }
}

// The first state of the first seeded game that `test` accepts.
function find(name, test) {
    for (let seed = 1; seed < 400; seed += 1) {
        const { game, states } = playout(seed)
        for (const state of states) {
            const found = test(state, game)
            if (found) return { game, state, found }
        }
    }
    throw Error(`No game reaches ${name}`)
}

function write(slug, name, { game, state }) {
    new HydratedAlienCityGameState(state)
    const file = startingPositionFile({ slug, name, game, state })
    writeFileSync(join(OUT, file.fileName), file.contents)
}

for (const old of readdirSync(OUT).filter((file) => file.endsWith('.json'))) {
    rmSync(join(OUT, old))
}

const building = (state) => state.machineState === MachineState.Building
const aliceBuilds = (state) => building(state) && state.activePlayerIds[0] === ALICE
const nameOf = (playerId) => (playerId === ALICE ? 'Alice' : 'Bob')
const builds = (state) => legalActions(state).filter((action) => action.type === ActionType.Build)
const notes = []

// A busy city halfway through, with caps of both colours, to judge the board and the preview.
{
    const { game, states } = playout(11)
    const state = states.find(
        (candidate, index) =>
            index >= 36 &&
            aliceBuilds(candidate) &&
            new Set(candidate.board.caps.map((cap) => cap.id < 3)).size === 2
    )
    write('midgame', 'Midgame', { game, state })
    notes.push(
        `midgame: ${state.board.buildings.length} structures, ${state.board.caps.length} caps`
    )
}

// A build that ends the game, and one that does not.
{
    const { game, state, found } = find('the last build', (state, game) => {
        if (!aliceBuilds(state)) return undefined
        const options = builds(state)
        if (options.length > 12) return undefined
        const ending = options.find(
            (action) => play(game, state, action).machineState === MachineState.EndOfGame
        )
        const going = options.find(
            (action) => play(game, state, action).machineState !== MachineState.EndOfGame
        )
        return ending && going ? { ending, going } : undefined
    })
    write('last-build', 'Last build', { game, state })
    notes.push(
        `last-build: ${found.ending.guild} ${found.ending.kind} on ${lotName(found.ending.lot)} ends it; ${found.going.guild} ${found.going.kind} on ${lotName(found.going.lot)} does not`
    )
}

// The builder to play's opponent can build nothing: after this turn, the same builder plays again.
{
    const { game, state } = find('a builder passed over', (state) => {
        if (!building(state)) return undefined
        const hydrated = new HydratedAlienCityGameState(state)
        const [playerId] = state.activePlayerIds
        return !hydrated.canBuild(hydrated.opponentOf(playerId)) ? playerId : undefined
    })
    write('passed-over', 'Passed over', { game, state })
    notes.push(`passed-over: ${nameOf(state.activePlayerIds[0])} to build, the other cannot`)
}

// An uncapped green tower paying a bonus to the builder who capped a red or blue one near it.
{
    const { game, state, found } = find('a green bonus', (state) => {
        if (!building(state)) return undefined
        const bonuses = new HydratedAlienCityGameState(state).board.greenBonuses()
        return bonuses.length > 0 ? bonuses[0] : undefined
    })
    write('green-bonus', 'Green bonus', { game, state })
    const board = new HydratedAlienCityGameState(state).board
    notes.push(
        `green-bonus: green on ${lotName(board.lotOf(found.greenId))} pays ${found.side} ${found.points}, ${nameOf(state.activePlayerIds[0])} to build`
    )
}

// A tile's emblem lot open, the other empty lots of its tile cutting the streets if built.
{
    const { game, state, found } = find('an open emblem lot', (state) => {
        if (!building(state)) return undefined
        const hydrated = new HydratedAlienCityGameState(state)
        const [playerId] = state.activePlayerIds
        for (let tile = 0; tile < TILE_COUNT; tile += 1) {
            const icon = hydrated.board.iconLot(tile)
            const others = lotsOfTile(tile).filter(
                (lot) => lot !== icon && hydrated.board.isEmpty(lot)
            )
            if (!hydrated.board.isOpen(icon) || others.length === 0) continue
            const guild = hydrated.board.guildOfTile(tile)
            if (hydrated.nextStructure(playerId, StructureKind.Dome, guild)) return icon
        }
        return undefined
    })
    write('emblem-lot', 'Emblem lot open', { game, state })
    notes.push(`emblem-lot: ${lotName(found)} open, ${nameOf(state.activePlayerIds[0])} to build`)
}

// A dome with no open lot of its own guild left, free to go on any open lot.
{
    const { game, state, found } = find('a dome off its colour', (state) => {
        if (!building(state)) return undefined
        const hydrated = new HydratedAlienCityGameState(state)
        const [playerId] = state.activePlayerIds
        for (const { guild } of hydrated
            .unbuilt(playerId)
            .filter((piece) => piece.kind === StructureKind.Dome)) {
            const lots = hydrated.board.legalLots(StructureKind.Dome, guild)
            if (
                lots.length > 0 &&
                lots.every((lot) => hydrated.board.guildOfTile(tileOf(lot)) !== guild)
            ) {
                return guild
            }
        }
        return undefined
    })
    write('off-colour-dome', 'Dome off its colour', { game, state })
    notes.push(`off-colour-dome: ${found} dome, ${nameOf(state.activePlayerIds[0])} to build`)
}

// Two red or blue towers tied nearest an uncapped green one: White capped one of them and the
// other stands uncapped, so the tie pays nothing until White caps that one too. Bob builds first,
// somewhere that leaves the tie as it is.
function tiedBonus(state) {
    const board = new HydratedAlienCityGameState(state).board
    for (const greenId of board.uncappedTowers()) {
        if (structure(greenId).guild !== Guild.Green) continue
        const distances = board.distancesFrom(greenId)
        for (const guild of [Guild.Red, Guild.Blue]) {
            const towers = [...distances].filter(
                ([id]) =>
                    structure(id).kind === StructureKind.Tower && structure(id).guild === guild
            )
            if (towers.length < 2) continue
            const least = Math.min(...towers.map(([, distance]) => distance))
            if (least > 4) continue
            const tied = towers.filter(([, distance]) => distance === least).map(([id]) => id)
            if (tied.length !== 2) continue
            const caps = tied.map((id) => board.capOn(id))
            const capped = caps.findIndex(
                (cap) => cap !== undefined && capSide(cap.id) === Color.White
            )
            const open = caps.findIndex((cap) => cap === undefined)
            if (capped === -1 || open === -1) continue
            return { greenId, capped: tied[capped], open: tied[open], least, guild }
        }
    }
    return undefined
}

{
    const { game, state, found } = find('a tied green bonus', (state, game) => {
        if (!building(state) || state.activePlayerIds[0] !== BOB) return undefined
        const tie = tiedBonus(state)
        if (!tie) return undefined
        for (const action of builds(state)) {
            const after = play(game, state, action)
            if (after.machineState !== MachineState.Capping) continue
            const still = tiedBonus(after)
            if (still && still.greenId === tie.greenId && still.open === tie.open) {
                return { ...tie, build: action }
            }
        }
        return undefined
    })
    write('tied-green-bonus', 'Tied green bonus', { game, state })
    const board = new HydratedAlienCityGameState(state).board
    const lot = (id) => lotName(board.lotOf(id))
    notes.push(
        `tied-green-bonus: green on ${lot(found.greenId)}, ${found.guild} towers on ${lot(found.capped)} (White's cap) and ${lot(found.open)} (uncapped) both ${found.least} away; Bob to build, e.g. ${found.build.guild} ${found.build.kind} on ${lotName(found.build.lot)}`
    )
}

// A capped tower with no other tower of its guild in the city, its distance counted to the
// farthest structure, and Alice holding a tower of that guild to build.
{
    const { game, state, found } = find('a tower without a rival', (state) => {
        if (!aliceBuilds(state)) return undefined
        const hydrated = new HydratedAlienCityGameState(state)
        const board = hydrated.board
        const towers = board.towers()
        for (const cap of board.caps) {
            const { guild } = structure(cap.towerId)
            if (guild === Guild.Black) continue
            if (towers.some((id) => id !== cap.towerId && structure(id).guild === guild)) continue
            const lots = builds(state).filter(
                (action) => action.kind === StructureKind.Tower && action.guild === guild
            )
            if (lots.length === 0) continue
            const score = board.towerScore(cap.towerId)
            if (score.customerIds.length === 0) continue
            return { towerId: cap.towerId, guild, distance: score.distance }
        }
        return undefined
    })
    write('no-rival', 'No rival', { game, state })
    const board = new HydratedAlienCityGameState(state).board
    notes.push(
        `no-rival: ${found.guild} tower on ${lotName(board.lotOf(found.towerId))} has no rival, distance ${found.distance} to the farthest structure; Alice holds a ${found.guild} tower`
    )
}

// A late city from a game between two of Abstract Play's strongest players (game
// ea385f3e-002f-4996-a5ac-56bea28cd311, July 2023), after its 33rd build; the catalog cover shows
// it. Abstract Play lists the tiles from the far row down, each with its emblem's corner counted 0
// top left, 1 top right, 2 bottom left, 3 bottom right, and its first player has White's supply.
// A move is a structure, its lot and any tower capped, as `RT-e6` or `GT-d6(d6)`.
const AP_TILES = 'B2,R3,G1,B1,R0,R2,N2,N0,G1,N1,R2,B0,G2,N2,G3,R1,B0,G1,B3,N0'
const AP_MOVES =
    'RT-e6 GD-c2 GD-f4 RD-g4 BD-g5 ND-g7 RD-d8 BT-h8 ND-e8 BD-b2 ND-c4 RT-d5 GD-e4 BD-a1 GD-d2 ' +
    'GD-b3 ND-g1 ND-c5 RD-c8 ND-c6 RD-e5 RD-c7 GT-d6(d6) GT-f9 BT-h7(e6) RT-g3 RT-f3 RD-b7(h8) ' +
    'BD-h9 BD-h10 GT-a5(a5) BT-b10 RT-c3'
const AP_GUILDS = { R: Guild.Red, G: Guild.Green, B: Guild.Blue, N: Guild.Black }
const AP_KINDS = { T: StructureKind.Tower, D: StructureKind.Dome }
const AP_CORNERS = [3, 2, 0, 1]

function abstractPlayCity(tiles, moves) {
    const listed = tiles.split(',')
    const board = new HydratedAlienCityBoard({
        tiles: Array.from({ length: TILE_COUNT }, (_, tile) => {
            const [guild, corner] = listed[(4 - Math.floor(tile / 4)) * 4 + (tile % 4)]
            return { guild: AP_GUILDS[guild], icon: AP_CORNERS[Number(corner)] }
        }),
        buildings: [],
        caps: []
    })
    moves.split(' ').forEach((move, index) => {
        const [, guild, kind, at, capped] = /^(\w)(\w)-(\w+)(?:\((\w+)\))?$/.exec(move)
        const side = index % 2 === 0 ? Color.White : Color.Black
        const built = new Set(board.buildings.map((building) => building.id))
        const piece = supply(side).find(
            (candidate) =>
                candidate.kind === AP_KINDS[kind] &&
                candidate.guild === AP_GUILDS[guild] &&
                !built.has(candidate.id)
        )
        board.build(piece.id, parseLot(at.toUpperCase()))
        if (capped !== undefined) {
            const used = board.caps.filter((cap) => capSide(cap.id) === side).length
            board.cap(capsOf(side)[used], board.occupantOf(parseLot(capped.toUpperCase())))
        }
    })
    return { tiles: board.tiles, buildings: board.buildings, caps: board.caps }
}

{
    const { startedGame: game, initialState } = newGame()
    const state = { ...initialState, board: abstractPlayCity(AP_TILES, AP_MOVES) }
    write('late-game', 'Late game', { game, state })
    const hydrated = new HydratedAlienCityGameState(state)
    notes.push(
        `late-game: ${state.board.buildings.length} structures, White ${hydrated.scoreOf(BOB).total} to Black ${hydrated.scoreOf(ALICE).total}, Alice to build`
    )
}

console.log(notes.join('\n'))
console.log('Scenarios written')
