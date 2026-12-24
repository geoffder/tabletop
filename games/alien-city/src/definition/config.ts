import * as Type from 'typebox'
import {
    assertExists,
    BaseConfigurator,
    ConfigOptionType,
    type GameConfig,
    type GameConfigOptions
} from '@tabletop/common'

export enum BlackPlayer {
    Random = 'Random',
    Creator = 'Creator',
    Opponent = 'Opponent'
}

export type AlienCityGameConfig = Type.Static<typeof AlienCityGameConfig>
export const AlienCityGameConfig = Type.Object({
    blackPlayer: Type.Optional(Type.Enum(BlackPlayer))
})

export const AlienCityGameConfigOptions: GameConfigOptions = [
    {
        id: 'blackPlayer',
        type: ConfigOptionType.List,
        name: 'Black',
        // A tournament table seats its players, and seat one plays Black whatever this says.
        seatedValue: 'Seat one',
        description: 'Who caps with black and builds first.',
        default: BlackPlayer.Random,
        options: [
            { name: 'Random', value: BlackPlayer.Random, description: 'Black is drawn by lot.' },
            {
                name: 'Game creator',
                value: BlackPlayer.Creator,
                description: 'The player who created the game plays Black.'
            },
            {
                name: 'Opponent',
                value: BlackPlayer.Opponent,
                description: "The creator's opponent plays Black."
            }
        ],
        alwaysShow: true
    }
]

export class AlienCityConfigurator extends BaseConfigurator {
    schema = AlienCityGameConfig
    options = AlienCityGameConfigOptions
}

export function blackPlayerFromConfig(config: GameConfig): BlackPlayer {
    if (config.blackPlayer === undefined) return BlackPlayer.Random
    const choice = Object.values(BlackPlayer).find((known) => known === config.blackPlayer)
    assertExists(choice, `Unknown choice of Black ${String(config.blackPlayer)}`)
    return choice
}
