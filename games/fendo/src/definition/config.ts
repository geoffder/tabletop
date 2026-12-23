import * as Type from 'typebox'
import {
    assertExists,
    BaseConfigurator,
    ConfigOptionType,
    type GameConfig,
    type GameConfigOptions
} from '@tabletop/common'
import { BOARD_SIZES, type BoardSize } from '../model/geometry.js'
import { FEWEST_PAWNS, PAWNS_PER_COLOR } from '../model/board.js'

export enum WhitePlayer {
    Random = 'Random',
    Creator = 'Creator',
    Opponent = 'Opponent'
}

export const DEFAULT_SIZE: BoardSize = 7

const PAWN_COUNTS = Array.from(
    { length: PAWNS_PER_COLOR - FEWEST_PAWNS + 1 },
    (_, index) => PAWNS_PER_COLOR - index
)

export type FendoGameConfig = Type.Static<typeof FendoGameConfig>
export const FendoGameConfig = Type.Object({
    size: Type.Optional(Type.String()),
    whitePlayer: Type.Optional(Type.Enum(WhitePlayer)),
    whitePawns: Type.Optional(Type.String()),
    orangePawns: Type.Optional(Type.String())
})

function sizeDescription(size: BoardSize): string {
    if (size === DEFAULT_SIZE) return 'The standard game, played until every area is closed.'
    const squares = size * size
    return `${squares} squares, still seven pawns each. The first player to hold ${Math.floor(squares / 2) + 1} squares wins at once.`
}

const SIZE_CHOICES = BOARD_SIZES.map((size) => ({
    name: `${size}×${size}`,
    value: String(size),
    description: sizeDescription(size)
}))

function pawnOption(id: string, color: string): GameConfigOptions[number] {
    const choices = PAWN_COUNTS.map((count) => ({
        name: String(count),
        value: String(count),
        description:
            count === PAWNS_PER_COLOR
                ? `${color} plays the full set of ${count} pawns.`
                : `A handicap: ${color} plays only ${count} pawns.`
    }))
    return {
        id,
        type: ConfigOptionType.List,
        name: `${color}'s pawns`,
        description: `How many pawns ${color} plays with. Fewer than ${PAWNS_PER_COLOR} handicaps the stronger player.`,
        default: String(PAWNS_PER_COLOR),
        options: choices
    }
}

export const FendoGameConfigOptions: GameConfigOptions = [
    {
        id: 'size',
        type: ConfigOptionType.List,
        name: 'Board',
        // Older site forms show only this, so it describes every size.
        description: SIZE_CHOICES.map((choice) => `${choice.name}: ${choice.description}`).join(
            ' '
        ),
        default: String(DEFAULT_SIZE),
        options: SIZE_CHOICES,
        alwaysShow: true
    },
    {
        id: 'whitePlayer',
        type: ConfigOptionType.List,
        name: 'White',
        // A tournament table seats its players, and seat one plays White whatever this says.
        seatedValue: 'Seat one',
        description: 'Who plays White and moves first.',
        default: WhitePlayer.Random,
        options: [
            { name: 'Random', value: WhitePlayer.Random, description: 'White is drawn by lot.' },
            {
                name: 'Game creator',
                value: WhitePlayer.Creator,
                description: 'The player who created the game plays White.'
            },
            {
                name: 'Opponent',
                value: WhitePlayer.Opponent,
                description: "The creator's opponent plays White."
            }
        ],
        alwaysShow: true
    },
    pawnOption('whitePawns', 'White'),
    pawnOption('orangePawns', 'Orange')
]

export class FendoConfigurator extends BaseConfigurator {
    schema = FendoGameConfig
    options = FendoGameConfigOptions
}

export function sizeFromConfig(config: GameConfig): BoardSize {
    if (config.size === undefined) return DEFAULT_SIZE
    const size = BOARD_SIZES.find((known) => String(known) === config.size)
    assertExists(size, `Unknown Fendo board size ${String(config.size)}`)
    return size
}

export function whitePlayerFromConfig(config: GameConfig): WhitePlayer {
    if (config.whitePlayer === undefined) return WhitePlayer.Random
    const choice = Object.values(WhitePlayer).find((known) => known === config.whitePlayer)
    assertExists(choice, `Unknown choice of White ${String(config.whitePlayer)}`)
    return choice
}

function pawnCountFrom(value: unknown, color: string): number {
    if (value === undefined) return PAWNS_PER_COLOR
    const count = PAWN_COUNTS.find((known) => String(known) === value)
    assertExists(count, `Unknown count of ${color} pawns ${String(value)}`)
    return count
}

export function whitePawnsFromConfig(config: GameConfig): number {
    return pawnCountFrom(config.whitePawns, 'White')
}

export function orangePawnsFromConfig(config: GameConfig): number {
    return pawnCountFrom(config.orangePawns, 'Orange')
}
