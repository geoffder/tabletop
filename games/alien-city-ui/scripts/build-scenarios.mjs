// Writes the positions the dev harness offers under Scenarios, one file each in ../src/scenarios.
// Each is found by seeded random play from the opening, so it is a position real play reaches.
// Build the logic package first: node scripts/build-scenarios.mjs
import { readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ActionSource, defaultGameConfig, GameEngine, PlayerStatus } from '@tabletop/common'
import { startingPositionFile } from '@tabletop/common/testing'
import {
    ActionType,
    AlienCityInfo,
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

console.log(notes.join('\n'))
console.log('Scenarios written')
