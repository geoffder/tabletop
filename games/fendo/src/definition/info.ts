import { GameVisibility, TitleTag, type GameInfo } from '@tabletop/common'
import { GAME_VERSION } from './version.js'
import { FendoConfigurator } from './config.js'
import { FendoPreferenceDefinition } from './preferences.js'

export const FendoInfo: GameInfo = {
    id: 'fendo',
    metadata: {
        name: 'Fendo',
        bggId: 159333,
        designer: 'Dieter Stein',
        description:
            'Fendo is a 2-player territory game by Dieter Stein on a 7×7 board. Move a pawn up to one turn and build a fence beside it, or bring in a new pawn. A fence may close off an area only around a single pawn, which then owns it. When no open area is left, the player who owns more squares wins.',
        year: '2014',
        minPlayers: 2,
        maxPlayers: 2,
        defaultPlayerCount: 2,
        version: GAME_VERSION,
        tags: [TitleTag.Abstract],
        beta: true,
        visibility: GameVisibility.Alpha
    },
    configurator: new FendoConfigurator(),
    preferences: FendoPreferenceDefinition
}
