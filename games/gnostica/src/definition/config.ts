import * as Type from 'typebox'
import {
    assertExists,
    BaseConfigurator,
    ConfigOptionType,
    type GameConfig,
    type GameConfigOptions
} from '@tabletop/common'

export enum Sides {
    FreeForAll = 'FreeForAll',
    TwoColours = 'TwoColours',
    Teams = 'Teams'
}

export enum Repetition {
    Standard = 'Standard',
    Refresh = 'Refresh',
    Draw = 'Draw',
    Superko = 'Superko'
}

export enum Target {
    Eight = '8',
    Nine = '9',
    Ten = '10'
}

export type GnosticaGameConfig = Type.Static<typeof GnosticaGameConfig>
export const GnosticaGameConfig = Type.Object({
    target: Type.Optional(Type.Enum(Target)),
    sides: Type.Optional(Type.Enum(Sides)),
    repetition: Type.Optional(Type.Enum(Repetition)),
    starWheel: Type.Optional(Type.Boolean()),
    minorStartingBoard: Type.Optional(Type.Boolean())
})

export const GnosticaGameConfigOptions: GameConfigOptions = [
    {
        id: 'target',
        type: ConfigOptionType.List,
        name: 'Points to win',
        description:
            'The score a challenger needs at the end of their next turn: 8 for a shorter game, 9 as the rules give, 10 for a longer one.',
        default: Target.Nine,
        options: [
            {
                name: '8 (shorter)',
                value: Target.Eight,
                description: 'A challenger needs 8 points at the end of their next turn.'
            },
            {
                name: '9 (standard)',
                value: Target.Nine,
                description: 'A challenger needs 9 points at the end of their next turn.'
            },
            {
                name: '10 (longer)',
                value: Target.Ten,
                description: 'A challenger needs 10 points at the end of their next turn.'
            }
        ],
        alwaysShow: true
    },
    {
        id: 'sides',
        type: ConfigOptionType.List,
        name: 'Sides',
        description:
            'Everyone for themselves; two colours each in a two-player game; or teams of two against two (4 players) or three against three (6 players).',
        default: Sides.FreeForAll,
        options: [
            {
                name: 'Every colour for itself',
                value: Sides.FreeForAll,
                description: 'Each player plays one colour and wins alone.'
            },
            {
                name: 'Two colours each (2 players)',
                value: Sides.TwoColours,
                description:
                    'With two players, each plays two colours with two hands, seated alternately. Every colour scores and acts on its own, and you win when either of your colours wins a challenge. Other player counts play one colour each.'
            },
            {
                name: 'Teams (4 or 6 players)',
                value: Sides.Teams,
                description:
                    'Two teams, seated alternately: two against two with four players, three against three with six. Every colour scores and acts on its own, hands stay private, and a team wins when any of its colours wins a challenge. Other player counts play every colour for itself.'
            }
        ],
        alwaysShow: true
    },
    {
        id: 'repetition',
        type: ConfigOptionType.List,
        name: 'Repeated positions',
        description:
            'What happens when a turn ends in a position seen before: nothing, a free discard and draw for the next player, a draw on the third time, or never allowed.',
        default: Repetition.Standard,
        options: [
            {
                name: 'No rule',
                value: Repetition.Standard,
                description: 'Positions may repeat, as in the rulebook.'
            },
            {
                name: 'Refresh after a repeat',
                value: Repetition.Refresh,
                description:
                    'When a turn ends in a position seen before, the next player may discard and draw before taking their turn.'
            },
            {
                name: 'Draw on the third time',
                value: Repetition.Draw,
                description: 'The game is drawn when the same position comes round a third time.'
            },
            {
                name: 'No repeats',
                value: Repetition.Superko,
                description: 'A turn may not end in a position that has occurred before.'
            }
        ],
        alwaysShow: true
    },
    {
        id: 'starWheel',
        type: ConfigOptionType.Boolean,
        name: 'Star Wheel',
        description:
            'Each colour moves a zodiac pyramid round the Star Wheel. Its segment gives one more use of a power used that turn, and a roll that matches it refills the hand.',
        default: false
    },
    {
        id: 'minorStartingBoard',
        type: ConfigOptionType.Boolean,
        name: 'No major arcana on the starting board',
        description:
            'The nine starting territories are all minor arcana. Majors stay in the deck and the hands.',
        default: false
    }
]

export class GnosticaConfigurator extends BaseConfigurator {
    schema = GnosticaGameConfig
    options = GnosticaGameConfigOptions
}

function readEnum<T extends string>(
    values: Record<string, T>,
    value: GameConfig[string] | undefined,
    fallback: T,
    name: string
): T {
    if (value === undefined) return fallback
    const found = Object.values(values).find((known) => known === value)
    assertExists(found, `Unknown ${name} ${String(value)}`)
    return found
}

export function targetFromConfig(config: GameConfig): number {
    return Number(readEnum(Target, config.target, Target.Nine, 'target'))
}

export function sidesFromConfig(config: GameConfig): Sides {
    return readEnum(Sides, config.sides, Sides.FreeForAll, 'sides')
}

export function repetitionFromConfig(config: GameConfig): Repetition {
    return readEnum(Repetition, config.repetition, Repetition.Standard, 'repetition')
}

export function starWheelFromConfig(config: GameConfig): boolean {
    if (config.starWheel === undefined) return false
    if (typeof config.starWheel !== 'boolean') {
        throw Error(`Unknown Star Wheel setting ${String(config.starWheel)}`)
    }
    return config.starWheel
}

export function minorStartingBoardFromConfig(config: GameConfig): boolean {
    if (config.minorStartingBoard === undefined) return false
    if (typeof config.minorStartingBoard !== 'boolean') {
        throw Error(`Unknown starting board setting ${String(config.minorStartingBoard)}`)
    }
    return config.minorStartingBoard
}

// How the colours are shared out among the players, from the option and the player count.
export function effectiveSides(config: GameConfig, playerCount: number): Sides {
    const sides = sidesFromConfig(config)
    if (sides === Sides.TwoColours && playerCount !== 2) return Sides.FreeForAll
    if (sides === Sides.Teams && playerCount !== 4 && playerCount !== 6) return Sides.FreeForAll
    return sides
}
