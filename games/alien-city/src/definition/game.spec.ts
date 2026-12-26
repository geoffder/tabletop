import { describe, expect, it } from 'vitest'
import { assert, Color, GameResult } from '@tabletop/common'
import { AlienCityRuntime } from './runtime.js'
import { BlackPlayer, blackPlayerFromConfig } from './config.js'
import { MachineState } from './states.js'
import { ActionType } from './actions.js'
import {
    AlienCityGameStateValidator,
    HydratedAlienCityGameState,
    type AlienCityGameState
} from '../model/gameState.js'
import { HydratedAlienCityBoard, type Tile } from '../model/board.js'
import {
    lotAt,
    lotName,
    LOT_COUNT,
    neighborsOf,
    parseLot as lot,
    TILE_COUNT,
    tileOf,
    type Corner
} from '../model/lots.js'
import {
    capsOf,
    Guild,
    GUILDS,
    type Side,
    STRUCTURE_COUNT,
    StructureKind,
    supply
} from '../model/pieces.js'
import { isBuild, type Build } from '../actions/build.js'
import { isCapTower, type CapTower } from '../actions/capTower.js'
import { isSkipCap, type SkipCap } from '../actions/skipCap.js'
import {
    actionBase as base,
    createGame as createTestGame,
    engine,
    execute,
    legalActions,
    MASTER_SEED,
    playToEnd,
    type AlienCityConfig,
    type AlienCityGame
} from './tests/playthrough.js'

const B = 'black'
const W = 'white'
const { Tower, Dome } = StructureKind
const { Red, Blue, Green, Black } = Guild

function createGame(
    config: AlienCityConfig = {},
    owner?: { ownerId: string; userIds: Record<string, string> }
) {
    return createTestGame(config, [B, W], owner)
}

function start(game: AlienCityGame): AlienCityGameState {
    return engine.startGame(game, { startingPositions: { playerIds: [B, W] } }).initialState
}

function buildAction(
    game: AlienCityGame,
    playerId: string,
    kind: StructureKind,
    guild: Guild,
    at: string
): Build {
    return { ...base(game, playerId), type: ActionType.Build, kind, guild, lot: lot(at) }
}

function capAction(game: AlienCityGame, playerId: string, towerId: number): CapTower {
    return { ...base(game, playerId), type: ActionType.CapTower, towerId }
}

function skipAction(game: AlienCityGame, playerId: string): SkipCap {
    return { ...base(game, playerId), type: ActionType.SkipCap }
}

const GUILD_CODES: Record<string, Guild> = { R: Red, B: Blue, G: Green, K: Black }

// Five rows of four tiles, the far row (lots 9 and 10) first; every icon on `icon`.
function city(rows: string[], icon: Corner = 2): Tile[] {
    assert(rows.length === 5, 'Five rows of tiles')
    return rows
        .toReversed()
        .flatMap((row) => row.split('').map((code) => ({ guild: GUILD_CODES[code], icon })))
}

const ALL_BLACK = city(['KKKK', 'KKKK', 'KKKK', 'KKKK', 'KKKK'])

type Placed = [Side, StructureKind, Guild, string]

// The started game on the tiles given, with structures built as listed, each the next unbuilt
// of its side's supply, and the caps as listed; Black is to build.
function position(
    game: AlienCityGame,
    tiles: Tile[],
    placed: Placed[],
    caps: [Side, string][] = []
): AlienCityGameState {
    const state = start(game)
    state.board.tiles = tiles
    state.board.buildings = []
    for (const [side, kind, guild, at] of placed) {
        const built = new Set(state.board.buildings.map((building) => building.id))
        const next = supply(side).find(
            (candidate) =>
                candidate.kind === kind && candidate.guild === guild && !built.has(candidate.id)
        )
        assert(next !== undefined, `${side} has a ${guild} ${kind} left`)
        state.board.buildings.push({ id: next.id, lot: lot(at) })
    }
    state.board.caps = caps.map(([side, at], index) => {
        const towerId = state.board.buildings.find((building) => building.lot === lot(at))?.id
        assert(towerId !== undefined, `A tower stands on ${at}`)
        const used = caps.slice(0, index).filter(([other]) => other === side).length
        return { id: capsOf(side)[used], towerId }
    })
    assert(AlienCityGameStateValidator.Check(state), 'The position is canonical')
    return state
}

function boardOf(state: AlienCityGameState) {
    return new HydratedAlienCityBoard(state.board)
}

function idAt(state: AlienCityGameState, at: string): number {
    const id = boardOf(state).occupantOf(lot(at))
    assert(id !== undefined, `Something stands on ${at}`)
    return id
}

describe('The city', () => {
    it('names lots A1 to H10, A1 at the lower left', () => {
        expect(lotName(0)).toBe('A1')
        expect(lotName(7)).toBe('H1')
        expect(lotName(LOT_COUNT - 1)).toBe('H10')
        expect(tileOf(lot('B2'))).toBe(0)
        expect(tileOf(lot('C1'))).toBe(1)
        expect(tileOf(lot('H10'))).toBe(TILE_COUNT - 1)
        for (const name of ['I1', 'A0', 'A11', 'a1', '']) expect(() => lot(name)).toThrow()
    })

    it('deals five tiles of each guild, each turned at random, and starts empty', () => {
        const state = start(createGame())
        for (const guild of GUILDS) {
            expect(state.board.tiles.filter((tile) => tile.guild === guild)).toHaveLength(5)
        }
        expect(new Set(state.board.tiles.map((tile) => tile.icon)).size).toBeGreaterThan(1)
        expect(state.board.buildings).toEqual([])
        expect(state.board.caps).toEqual([])
    })

    it('deals the same city from the same seed', () => {
        const game = createGame()
        const deal = () =>
            engine.startGame(game, { masterSeed: MASTER_SEED }).initialState.board.tiles
        expect(deal()).toEqual(deal())
    })

    it('gives Black 2 red, 3 blue and 2 green towers, White 3, 2 and 2, and each 3 domes a guild', () => {
        const count = (side: Side, kind: StructureKind, guild: Guild) =>
            supply(side).filter((piece) => piece.kind === kind && piece.guild === guild).length
        expect([Red, Blue, Green, Black].map((guild) => count(Color.Black, Tower, guild))).toEqual([
            2, 3, 2, 0
        ])
        expect([Red, Blue, Green, Black].map((guild) => count(Color.White, Tower, guild))).toEqual([
            3, 2, 2, 0
        ])
        for (const side of [Color.Black, Color.White] as const) {
            for (const guild of GUILDS) expect(count(side, Dome, guild)).toBe(3)
        }
        expect(STRUCTURE_COUNT).toBe(38)
    })

    it('lets Black build first', () => {
        const state = start(createGame())
        expect(state.activePlayerIds).toEqual([B])
        expect(state.players.find((player) => player.playerId === B)?.color).toBe(Color.Black)
        expect(state.machineState).toBe(MachineState.Building)
    })
})

describe('A turn', () => {
    it('builds, then caps any uncapped tower, the one just built included', () => {
        const game = createGame()
        const started = position(game, ALL_BLACK, [])
        let state = execute(game, started, buildAction(game, B, Tower, Red, 'C3'))
        expect(state.machineState).toBe(MachineState.Capping)
        expect(state.activePlayerIds).toEqual([B])
        const towerId = idAt(state, 'C3')
        const capped = engine.executeCanonicalAction({
            game,
            state,
            action: capAction(game, B, towerId)
        })
        const cap = capped.processedActions[0]
        assert(isCapTower(cap), 'The cap is recorded')
        expect(cap.metadata).toEqual({ capId: capsOf(Color.Black)[0] })
        state = capped.updatedState
        expect(state.board.caps).toEqual([{ id: capsOf(Color.Black)[0], towerId }])
        expect(state.machineState).toBe(MachineState.Building)
        expect(state.activePlayerIds).toEqual([W])
    })

    it('records which structure a build used', () => {
        const game = createGame()
        const built = engine.executeCanonicalAction({
            game,
            state: position(game, ALL_BLACK, []),
            action: buildAction(game, B, Dome, Black, 'C3')
        })
        const build = built.processedActions[0]
        assert(isBuild(build), 'The build is recorded')
        const [dome] = supply(Color.Black).filter(
            (piece) => piece.kind === Dome && piece.guild === Black
        )
        expect(build.metadata).toEqual({ structureId: dome.id })
    })

    it('may leave a tower uncapped', () => {
        const game = createGame()
        let state = execute(
            game,
            position(game, ALL_BLACK, []),
            buildAction(game, B, Tower, Red, 'C3')
        )
        state = execute(game, state, skipAction(game, B))
        expect(state.board.caps).toEqual([])
        expect(state.activePlayerIds).toEqual([W])
    })

    it('skips the cap with no tower in the city or no cap left', () => {
        const game = createGame()
        let state = execute(
            game,
            position(game, ALL_BLACK, []),
            buildAction(game, B, Dome, Black, 'C3')
        )
        expect(state.machineState).toBe(MachineState.Building)
        expect(state.activePlayerIds).toEqual([W])
        const capped = position(
            game,
            ALL_BLACK,
            [
                [Color.Black, Tower, Red, 'B3'],
                [Color.Black, Tower, Blue, 'B6'],
                [Color.Black, Tower, Blue, 'F3']
            ],
            [
                [Color.Black, 'B3'],
                [Color.Black, 'B6'],
                [Color.Black, 'F3']
            ]
        )
        state = execute(game, capped, buildAction(game, B, Tower, Green, 'C8'))
        expect(state.machineState).toBe(MachineState.Building)
        expect(state.activePlayerIds).toEqual([W])
    })

    it('rejects a lot off the board or between lots', () => {
        const game = createGame()
        const state = position(game, ALL_BLACK, [])
        for (const bad of [2.5, -1, LOT_COUNT, 1e9]) {
            const action = { ...buildAction(game, B, Dome, Black, 'C3'), lot: bad }
            expect(() => execute(game, state, action)).toThrow()
        }
    })

    it('rejects a structure the builder has none of', () => {
        const game = createGame()
        const state = position(game, ALL_BLACK, [
            [Color.Black, Tower, Red, 'B3'],
            [Color.Black, Tower, Red, 'B6']
        ])
        expect(() => execute(game, state, buildAction(game, B, Tower, Red, 'F3'))).toThrow()
        expect(() => execute(game, state, buildAction(game, B, Tower, Black, 'F3'))).toThrow()
    })
})

describe('The streets', () => {
    // Column D built from D1 to D9: D10 is the only way across.
    const wall: Placed[] = Array.from({ length: 9 }, (_, row): Placed => [
        row % 2 === 0 ? Color.Black : Color.White,
        Dome,
        row < 6 ? Black : Red,
        `D${row + 1}`
    ])

    it('forbid a build that splits the streets in two', () => {
        const board = boardOf(position(createGame(), ALL_BLACK, wall))
        expect(board.keepsStreetsWhole(lot('D10'))).toBe(false)
        expect(board.canHold(Tower, Red, lot('D10'))).toBe(false)
        expect(board.keepsStreetsWhole(lot('A5'))).toBe(true)
    })

    it('lock the empty lots no build may take, and only those', () => {
        const board = boardOf(position(createGame(), ALL_BLACK, wall))
        expect(board.isLockedStreet(lot('D10'))).toBe(true)
        expect(board.isLockedStreet(lot('A5'))).toBe(false)
        expect(board.isLockedStreet(lot('D1'))).toBe(false)
    })

    it('forbid a build that leaves a structure facing no street', () => {
        const board = boardOf(
            position(createGame(), ALL_BLACK, [
                [Color.Black, Dome, Black, 'A1'],
                [Color.Black, Dome, Black, 'B1']
            ])
        )
        expect(board.keepsStreetsWhole(lot('A2'))).toBe(false)
        expect(board.keepsStreetsWhole(lot('B2'))).toBe(true)
    })

    it("forbid a build that takes a structure's last street from its own lot", () => {
        // A1 in the corner: building on it with A2 and B1 built would leave it no street.
        const board = boardOf(
            position(createGame(), ALL_BLACK, [
                [Color.Black, Dome, Black, 'A2'],
                [Color.Black, Dome, Black, 'B1']
            ])
        )
        expect(board.keepsStreetsWhole(lot('A1'))).toBe(false)
    })
})

describe("A tile's icon lot", () => {
    // The tile C3–D4 with its icon on C3; D3 and C4 built.
    const tiles = city(['KKKK', 'KKKK', 'KKKK', 'KKKK', 'KKKK']).map((tile, index) =>
        index === tileOf(lot('C3')) ? { ...tile, icon: 0 as const } : tile
    )
    const around: Placed[] = [
        [Color.Black, Dome, Black, 'D3'],
        [Color.Black, Dome, Black, 'C4'],
        [Color.White, Dome, Black, 'E4'],
        [Color.White, Dome, Black, 'F4'],
        [Color.White, Dome, Black, 'E3']
    ]

    it('stays shut while another lot of its tile may be built', () => {
        const board = boardOf(position(createGame(), tiles, around))
        expect(board.isOpen(lot('D4'))).toBe(true)
        expect(board.keepsStreetsWhole(lot('C3'))).toBe(true)
        expect(board.isOpen(lot('C3'))).toBe(false)
    })

    it('opens once every other empty lot of its tile would break the streets', () => {
        // E5 built leaves E4 facing D4 alone, so D4 may not be built.
        const board = boardOf(
            position(createGame(), tiles, [...around, [Color.White, Dome, Red, 'E5']])
        )
        expect(board.isOpen(lot('D4'))).toBe(false)
        expect(board.isOpen(lot('C3'))).toBe(true)
    })
})

describe('The colour rules', () => {
    // A black tile at A3–B4, a red one at C3–D4 and a blue one at E3–F4; no green tile.
    const tiles = city(['RRRR', 'RRRR', 'RRRR', 'KRBR', 'RRRR'])

    it('build only the tile’s guild first, then any tower once it holds two', () => {
        const empty = boardOf(position(createGame(), tiles, []))
        expect(empty.canHold(Tower, Red, lot('C3'))).toBe(true)
        expect(empty.canHold(Tower, Blue, lot('C3'))).toBe(false)
        const two = boardOf(
            position(createGame(), tiles, [
                [Color.Black, Dome, Red, 'C3'],
                [Color.Black, Tower, Red, 'D3']
            ])
        )
        expect(two.canHold(Tower, Blue, lot('C4'))).toBe(true)
        expect(two.canHold(Tower, Green, lot('C4'))).toBe(true)
    })

    it('keep domes on their own guild’s tiles, however full the tile', () => {
        const two = boardOf(
            position(createGame(), tiles, [
                [Color.Black, Dome, Red, 'C3'],
                [Color.Black, Tower, Red, 'D3']
            ])
        )
        expect(two.canHold(Dome, Blue, lot('C4'))).toBe(false)
        expect(two.canHold(Dome, Blue, lot('E3'))).toBe(true)
    })

    it('let any tower on a black tile, but only black domes', () => {
        const board = boardOf(position(createGame(), tiles, []))
        for (const guild of [Red, Blue, Green]) {
            expect(board.canHold(Tower, guild, lot('A3'))).toBe(true)
        }
        expect(board.canHold(Dome, Black, lot('A3'))).toBe(true)
        expect(board.canHold(Dome, Red, lot('A3'))).toBe(false)
    })

    it('let a dome go anywhere open once no lot of its own guild is, even a tile not yet two high', () => {
        const board = boardOf(position(createGame(), tiles, []))
        expect(board.canHold(Dome, Green, lot('C3'))).toBe(true)
        expect(board.canHold(Dome, Green, lot('E3'))).toBe(true)
        expect(board.canHold(Dome, Green, lot('A3'))).toBe(true)
        // The street and icon rules still hold: D4 is the red tile's icon lot.
        expect(board.canHold(Dome, Green, lot('D4'))).toBe(false)
    })
})

describe('Weighing a build', () => {
    it('shows the city with the structure built, leaving the city itself as it was', () => {
        const state = position(createGame(), ALL_BLACK, [[Color.Black, Tower, Red, 'C3']])
        const board = boardOf(state)
        const dome = supply(Color.White).find(
            (candidate) => candidate.kind === Dome && candidate.guild === Black
        )
        assert(dome !== undefined, 'White has a black dome')
        const after = board.withBuilding(dome.id, lot('D3'))
        expect(after.occupantOf(lot('D3'))).toBe(dome.id)
        expect(board.isEmpty(lot('D3'))).toBe(true)
        expect(after.towerScore(idAt(state, 'C3')).customerIds).toEqual([dome.id])
    })

    it('refuses a structure already built', () => {
        const state = position(createGame(), ALL_BLACK, [[Color.Black, Tower, Red, 'C3']])
        expect(() => boardOf(state).withBuilding(idAt(state, 'C3'), lot('D3'))).toThrow()
    })
})

describe('A walk over the streets', () => {
    it('crosses the empty lots of a shortest way, in order', () => {
        const state = position(createGame(), ALL_BLACK, [
            [Color.Black, Tower, Red, 'C3'],
            [Color.Black, Dome, Black, 'D3'],
            [Color.Black, Tower, Red, 'E3']
        ])
        const board = boardOf(state)
        const path = board.streetPath(idAt(state, 'C3'), idAt(state, 'E3'))
        expect(path.length).toBe(board.distancesFrom(idAt(state, 'C3')).get(idAt(state, 'E3')))
        expect(path.every((step) => board.isEmpty(step))).toBe(true)
        for (let index = 1; index < path.length; index += 1) {
            expect(neighborsOf(path[index - 1])).toContain(path[index])
        }
        expect(neighborsOf(lot('C3'))).toContain(path[0])
        expect(neighborsOf(lot('E3'))).toContain(path.at(-1))
    })
})

describe('Scoring', () => {
    it('counts the empty lots crossed: two towers side by side on one street are 2 apart', () => {
        const state = position(createGame(), ALL_BLACK, [
            [Color.Black, Tower, Red, 'C3'],
            [Color.Black, Tower, Blue, 'D3']
        ])
        const board = boardOf(state)
        expect(board.distancesFrom(idAt(state, 'C3')).get(idAt(state, 'D3'))).toBe(2)
    })

    it('counts customers of other guilds within 2, and the nearest rival of its own', () => {
        const state = position(
            createGame(),
            ALL_BLACK,
            [
                [Color.Black, Tower, Red, 'C3'],
                [Color.Black, Tower, Blue, 'D3'],
                [Color.Black, Dome, Red, 'B3'],
                [Color.Black, Dome, Black, 'E3'],
                [Color.White, Tower, Red, 'C6'],
                [Color.White, Dome, Green, 'C1']
            ],
            [[Color.Black, 'C3']]
        )
        const score = boardOf(state).towerScore(idAt(state, 'C3'))
        // D3 is 2 away and C1 1 away; B3 is red; E3 is 3 away round D3.
        expect(score.customerIds).toEqual(
            [idAt(state, 'D3'), idAt(state, 'C1')].toSorted((a, b) => a - b)
        )
        expect(score.competitorIds).toEqual([idAt(state, 'C6')])
        expect(score.distance).toBe(2)
        expect(score.points).toBe(4)
        expect(new HydratedAlienCityGameState(state).scoreOf(B).total).toBe(4)
        expect(new HydratedAlienCityGameState(state).scoreOf(W).total).toBe(0)
    })

    it('with no rival of its guild in the city, counts the distance to the farthest structure', () => {
        const state = position(
            createGame(),
            ALL_BLACK,
            [
                [Color.Black, Tower, Green, 'A1'],
                [Color.Black, Dome, Red, 'A3'],
                [Color.Black, Dome, Red, 'H10']
            ],
            [[Color.Black, 'A1']]
        )
        const score = boardOf(state).towerScore(idAt(state, 'A1'))
        expect(score.competitorIds).toEqual([])
        // A2, then along the shortest street to G10 or H9: 7 across and 8 up, less the corner.
        expect(score.distance).toBe(
            boardOf(state).distancesFrom(idAt(state, 'A1')).get(idAt(state, 'H10'))
        )
        expect(score.distance).toBe(15)
        expect(score.customerIds).toEqual([idAt(state, 'A3')])
        expect(score.points).toBe(15)
    })

    const green: Placed = [Color.White, Tower, Green, 'E5']

    it('pays the capper of the nearest red and blue towers to an uncapped green one 10 less twice the distance', () => {
        const state = position(
            createGame(),
            ALL_BLACK,
            [green, [Color.Black, Tower, Red, 'E7'], [Color.White, Tower, Blue, 'H5']],
            [
                [Color.Black, 'E7'],
                [Color.White, 'H5']
            ]
        )
        const bonuses = boardOf(state).greenBonuses()
        expect(bonuses).toEqual([
            {
                greenId: idAt(state, 'E5'),
                towerIds: [idAt(state, 'E7')],
                side: Color.Black,
                distance: 1,
                points: 8
            },
            {
                greenId: idAt(state, 'E5'),
                towerIds: [idAt(state, 'H5')],
                side: Color.White,
                distance: 2,
                points: 6
            }
        ])
    })

    it('pays nothing for a capped green tower, an uncapped nearest tower, or one beyond 4', () => {
        const capped = position(
            createGame(),
            ALL_BLACK,
            [green, [Color.Black, Tower, Red, 'E7']],
            [
                [Color.Black, 'E7'],
                [Color.White, 'E5']
            ]
        )
        expect(boardOf(capped).greenBonuses()).toEqual([])
        const uncapped = position(createGame(), ALL_BLACK, [green, [Color.Black, Tower, Red, 'E7']])
        expect(boardOf(uncapped).greenBonuses()).toEqual([])
        const far = position(
            createGame(),
            ALL_BLACK,
            [green, [Color.Black, Tower, Red, 'E10']],
            [[Color.Black, 'E10']]
        )
        // E6 to E9: 4 lots.
        expect(
            boardOf(far)
                .greenBonuses()
                .map((bonus) => bonus.points)
        ).toEqual([2])
        const beyond = position(
            createGame(),
            ALL_BLACK,
            [green, [Color.Black, Tower, Red, 'A10']],
            [[Color.Black, 'A10']]
        )
        expect(boardOf(beyond).greenBonuses()).toEqual([])
    })

    it('pays towers tied for nearest only when one side capped them all, and then once', () => {
        const tied: Placed[] = [
            green,
            [Color.Black, Tower, Red, 'E7'],
            [Color.White, Tower, Red, 'E3']
        ]
        const split = position(createGame(), ALL_BLACK, tied, [
            [Color.Black, 'E7'],
            [Color.White, 'E3']
        ])
        expect(boardOf(split).greenBonuses()).toEqual([])
        const half = position(createGame(), ALL_BLACK, tied, [[Color.Black, 'E7']])
        expect(boardOf(half).greenBonuses()).toEqual([])
        const both = position(createGame(), ALL_BLACK, tied, [
            [Color.Black, 'E7'],
            [Color.Black, 'E3']
        ])
        expect(boardOf(both).greenBonuses()).toEqual([
            {
                greenId: idAt(both, 'E5'),
                towerIds: [idAt(both, 'E7'), idAt(both, 'E3')].toSorted(),
                side: Color.Black,
                distance: 1,
                points: 8
            }
        ])
    })
})

// 36 structures on the even columns from row 2 up, and H10: row 1 joins the odd columns'
// streets. Every structure but one of Black's black domes, and caps as given.
function nearlyFull(game: AlienCityGame, caps: [Side, string][] = []) {
    const lots = [
        ...Array.from({ length: 36 }, (_, index) =>
            lotAt((index % 4) * 2, 1 + Math.floor(index / 4))
        ),
        lotAt(7, 9)
    ].map((at) => {
        assert(at !== undefined, 'On the board')
        return lotName(at)
    })
    const pieces = [
        ...supply(Color.White),
        ...supply(Color.Black).filter(
            (piece, index, all) =>
                index !== all.findLastIndex((other) => other.kind === Dome && other.guild === Black)
        )
    ]
    return position(
        game,
        ALL_BLACK,
        pieces.map((piece, index) => [piece.side, piece.kind, piece.guild, lots[index]]),
        caps
    )
}

describe('The end', () => {
    it('ends the game when neither builder can build, with no cap after the last build', () => {
        const game = createGame()
        const state = nearlyFull(game)
        expect(state.board.buildings).toHaveLength(37)
        const [last] = legalActions(game, state)
        assert(last !== undefined, 'Black can build the last dome')
        const ended = execute(game, state, last)
        expect(ended.machineState).toBe(MachineState.EndOfGame)
        expect(ended.board.caps).toEqual([])
        expect(ended.activePlayerIds).toEqual([])
        expect(ended.result).toBe(GameResult.Draw)
        expect(ended.winningPlayerIds.toSorted()).toEqual([B, W])
        expect(AlienCityRuntime.scoring?.finalScores(ended)).toEqual({ [B]: 0, [W]: 0 })
    })

    it('names the builder with more points the winner', () => {
        const game = createGame()
        const state = nearlyFull(game, [[Color.White, 'A2']])
        const ended = execute(game, state, legalActions(game, state)[0])
        expect(ended.result).toBe(GameResult.Win)
        expect(ended.winningPlayerIds).toEqual([W])
        const scores = AlienCityRuntime.scoring?.finalScores(ended)
        assert(scores !== undefined, 'Scored')
        expect(scores[W]).toBeGreaterThan(0)
        expect(scores[B]).toBe(0)
    })

    it('passes over a builder who cannot build, and records it', () => {
        const game = createGame()
        // White has built everything; Black builds a tower and may cap.
        const lots = Array.from({ length: 19 }, (_, index) =>
            lotName(lotAt((index % 4) * 2, 2 * Math.floor(index / 4)) ?? 0)
        )
        const state = position(
            game,
            ALL_BLACK,
            supply(Color.White).map((piece, index) => [
                piece.side,
                piece.kind,
                piece.guild,
                lots[index]
            ])
        )
        const built = execute(game, state, buildAction(game, B, Tower, Red, 'C8'))
        expect(built.machineState).toBe(MachineState.Capping)
        const skipped = engine.executeCanonicalAction({
            game,
            state: built,
            action: skipAction(game, B)
        })
        const skip = skipped.processedActions[0]
        assert(isSkipCap(skip), 'The skip is recorded')
        expect(skip.metadata).toEqual({ passedPlayerId: W })
        expect(skipped.updatedState.activePlayerIds).toEqual([B])
    })

    it('records no pass while the other builder can build', () => {
        const game = createGame()
        const built = engine.executeCanonicalAction({
            game,
            state: position(game, ALL_BLACK, []),
            action: buildAction(game, B, Dome, Black, 'C3')
        })
        const build = built.processedActions[0]
        assert(isBuild(build), 'The build is recorded')
        expect(build.metadata).toEqual({ structureId: built.updatedState.board.buildings[0].id })
        expect(built.updatedState.activePlayerIds).toEqual([W])
    })
})

describe('Random playouts', () => {
    it.each(Array.from({ length: 12 }, (_, seed) => seed))(
        'end with a result (seed %i), keeping only each builder’s latest turn',
        (seed) => {
            const game = createGame()
            const started = engine.startGame(game, { masterSeed: MASTER_SEED }).initialState
            const finished = playToEnd(game, started, seed, (state) => {
                expect(state.turnManager.series.length).toBeLessThanOrEqual(3)
            })
            assert(AlienCityGameStateValidator.Check(finished), 'The finished state is canonical')
            expect([GameResult.Win, GameResult.Draw]).toContain(finished.result)
            const hydrated = new HydratedAlienCityGameState(finished)
            expect(hydrated.players.every((player) => !hydrated.canBuild(player.playerId))).toBe(
                true
            )
            // Every structure faces the one street network.
            const board = hydrated.board
            for (const building of board.buildings) {
                expect(neighborsOf(building.lot).some((next) => board.isEmpty(next))).toBe(true)
            }
        }
    )

    it('plays the same game from the same seed', () => {
        const game = createGame()
        const play = () =>
            playToEnd(game, engine.startGame(game, { masterSeed: MASTER_SEED }).initialState, 3)
        expect(play().board).toEqual(play().board)
    })
})

describe('Who plays Black', () => {
    it('reads a missing choice as Random and rejects an unknown one', () => {
        expect(blackPlayerFromConfig({})).toBe(BlackPlayer.Random)
        expect(blackPlayerFromConfig({ blackPlayer: BlackPlayer.Creator })).toBe(
            BlackPlayer.Creator
        )
        expect(() => blackPlayerFromConfig({ blackPlayer: 'Purple' })).toThrow()
    })

    const owner = { ownerId: 'u2', userIds: { [B]: 'u1', [W]: 'u2' } }
    const blackOf = (state: AlienCityGameState) =>
        state.players.find((player) => player.color === Color.Black)?.playerId

    it('gives Black to the creator or the opponent as chosen', () => {
        for (const seed of [1, 2, 3, 4]) {
            const game = { ...createGame({ blackPlayer: BlackPlayer.Creator }, owner), seed }
            expect(blackOf(engine.startGame(game).initialState)).toBe(W)
            const other = { ...createGame({ blackPlayer: BlackPlayer.Opponent }, owner), seed }
            expect(blackOf(engine.startGame(other).initialState)).toBe(B)
        }
    })

    it('draws Black by lot when Random', () => {
        const blacks = new Set(
            Array.from({ length: 8 }, (_, index) => {
                const game = { ...createGame({}, owner), seed: index + 1 }
                return blackOf(engine.startGame(game).initialState)
            })
        )
        expect(blacks).toEqual(new Set([B, W]))
    })
})
