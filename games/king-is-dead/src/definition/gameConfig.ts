import * as Type from 'typebox'
import {
    BaseConfigurator,
    type BooleanConfigOption,
    ConfigOptionType,
    type GameConfig,
    type GameConfigOptions
} from '@tabletop/common'

const cunningActionsOption: BooleanConfigOption = {
    id: 'cunningActions',
    type: ConfigOptionType.Boolean,
    name: 'Cunning actions',
    description:
        'The advanced game. Each player’s three Support cards make way for three cunning actions, dealt in secret from a set of twelve.',
    default: false
}

export const KingIsDeadConfig = Type.Object(
    { cunningActions: Type.Optional(Type.Boolean({ default: cunningActionsOption.default })) },
    { additionalProperties: false }
)

export class KingIsDeadConfigurator extends BaseConfigurator {
    schema = KingIsDeadConfig
    options: GameConfigOptions = [cunningActionsOption]
}

export function usesCunningActions({ cunningActions }: GameConfig): boolean {
    if (cunningActions === undefined) return cunningActionsOption.default
    if (typeof cunningActions !== 'boolean') {
        throw Error(`Cunning actions are used or not: ${String(cunningActions)}`)
    }
    return cunningActions
}
