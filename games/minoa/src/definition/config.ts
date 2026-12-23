import * as Type from 'typebox'
import {
    assertExists,
    BaseConfigurator,
    ConfigOptionType,
    type GameConfig,
    type GameConfigOptions
} from '@tabletop/common'

export enum FirstPlayer {
    Random = 'Random',
    Creator = 'Creator',
    Opponent = 'Opponent'
}

export type MinoaGameConfig = Type.Static<typeof MinoaGameConfig>
export const MinoaGameConfig = Type.Object({
    firstPlayer: Type.Optional(Type.Enum(FirstPlayer))
})

export const MinoaGameConfigOptions: GameConfigOptions = [
    {
        id: 'firstPlayer',
        type: ConfigOptionType.List,
        name: 'First player',
        description:
            'Who plays red and moves first. Seats round the table are drawn by lot; blue, yellow and green follow clockwise.',
        default: FirstPlayer.Random,
        options: [
            {
                name: 'Random',
                value: FirstPlayer.Random,
                description: 'Every seat is drawn by lot.'
            },
            {
                name: 'Game creator',
                value: FirstPlayer.Creator,
                description: 'The player who created the game plays red and goes first.'
            },
            {
                name: 'Opponent',
                value: FirstPlayer.Opponent,
                description:
                    "The creator's opponent plays red and goes first; with more players, the one on the creator's left."
            }
        ],
        alwaysShow: true
    }
]

export class MinoaConfigurator extends BaseConfigurator {
    schema = MinoaGameConfig
    options = MinoaGameConfigOptions
}

export function firstPlayerFromConfig(config: GameConfig): FirstPlayer {
    if (config.firstPlayer === undefined) return FirstPlayer.Random
    const choice = Object.values(FirstPlayer).find((known) => known === config.firstPlayer)
    assertExists(choice, `Unknown choice of first player ${String(config.firstPlayer)}`)
    return choice
}
