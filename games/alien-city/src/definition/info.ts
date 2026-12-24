import { GameVisibility, TitleTag, type GameInfo } from '@tabletop/common'
import { GAME_VERSION } from './version.js'
import { AlienCityConfigurator } from './config.js'
import { AlienCityPreferenceDefinition } from './preferences.js'

export const AlienCityInfo: GameInfo = {
    id: 'alien-city',
    metadata: {
        name: 'Alien City',
        bggId: 20623,
        designer: 'Michael Schoessow',
        description:
            'Alien City is a 2-player city-building game with Looney Pyramids. Each turn, build a tower or a dome on a lot of the city, keeping its streets one network, then cap any tower to claim it. Three caps each: towers score for customers of other guilds nearby and rivals of their own guild far away along the streets.',
        year: '2002',
        minPlayers: 2,
        maxPlayers: 2,
        defaultPlayerCount: 2,
        version: GAME_VERSION,
        hasScores: true,
        tags: [TitleTag.Abstract],
        beta: true,
        visibility: GameVisibility.Alpha
    },
    configurator: new AlienCityConfigurator(),
    preferences: AlienCityPreferenceDefinition
}
