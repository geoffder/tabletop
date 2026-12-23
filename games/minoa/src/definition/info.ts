import { GameVisibility, TitleTag, type GameInfo } from '@tabletop/common'
import { GAME_VERSION } from './version.js'
import { MinoaConfigurator } from './config.js'
import { MinoaPreferenceDefinition } from './preferences.js'

export const MinoaInfo: GameInfo = {
    id: 'minoa',
    metadata: {
        name: 'Minoa',
        bggId: 135090,
        designer: 'Dieter Stein',
        description:
            'Minoa is a territory game for 2 to 4 players on a hexagon of 96 triangles. Each turn, place a black stick inside the board to divide it into regions, or one of your own on the edge to claim them. A region scores its triangles for the one colour its whole edge shows.',
        year: '2012',
        minPlayers: 2,
        maxPlayers: 4,
        defaultPlayerCount: 2,
        version: GAME_VERSION,
        hasScores: true,
        tags: [TitleTag.Abstract],
        beta: true,
        visibility: GameVisibility.Alpha
    },
    configurator: new MinoaConfigurator(),
    preferences: MinoaPreferenceDefinition
}
